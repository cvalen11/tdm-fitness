<#
    ralph-supervisor.ps1

    Fully autonomous task supervisor for TDM Fitness.
    Reads TASKS.md, finds the first incomplete task, launches a FRESH
    non-interactive Claude Code session (via Claude Code -> Ollama) scoped to
    that one task, waits for it to exit on its own, verifies TASKS.md was
    actually updated, then repeats until PROJECT_COMPLETE.

    Requirements:
      - Ollama running locally (http://localhost:11434) with a pulled or
        cloud model that supports tool calling. Check with `ollama list`.
      - Claude Code CLI installed and on PATH (`claude --version`).
      - PowerShell 7+ recommended (Process.Kill($true) needs it for the
        timeout path; on Windows PowerShell 5.1 remove the `$true` arg).

    Usage:
      .\ralph-supervisor.ps1 -OllamaModel "qwen3-coder:cloud"

    IMPORTANT: -OllamaModel must be a real Ollama model tag (run `ollama list`,
    or use a documented :cloud tag such as qwen3-coder:cloud or
    glm-4.7-flash:cloud). "claude" is the agent Ollama launches, not a model
    you can select - that distinction is what caused the model-picker prompt.
#>

param(
    [string]$RepoPath = "C:\Users\chrsv\Documents\Github\tdm-fitnessClaudeCode\tdm-fitness",
    [Parameter(Mandatory = $true)]
    [string]$OllamaModel,
    [int]$MaxRetriesPerTask = 3,
    [int]$TaskTimeoutMinutes = 30,
    # Raise this if you see "exceeded the N output token maximum" errors in
    # the logs. Custom/local Ollama model tags aren't in Claude Code's
    # built-in model table, so it can't infer a sane default on its own.
    [int]$MaxOutputTokens = 100000,
    # Should match (or be <=) the context length you've set for this model
    # in Ollama's settings (docs recommend 64k+ for repo-sized tasks).
    [int]$MaxContextTokens = 100000
)

$ErrorActionPreference = "Stop"
Set-Location $RepoPath

$tasksFile = Join-Path $RepoPath "TASKS.md"
$logDir    = Join-Path $RepoPath "supervisor-logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

# --- Point Claude Code at Ollama directly (same env vars `ollama launch claude`
#     sets internally). This removes the interactive wrapper entirely, which is
#     what was causing the model-selection prompt. ---
$env:ANTHROPIC_AUTH_TOKEN          = "ollama"
$env:ANTHROPIC_API_KEY             = ""
$env:ANTHROPIC_BASE_URL            = "http://localhost:11434"
$env:CLAUDE_CODE_MAX_OUTPUT_TOKENS = "$MaxOutputTokens"
$env:CLAUDE_CODE_MAX_CONTEXT_TOKENS = "$MaxContextTokens"
# "$OllamaModel" isn't in Claude Code's built-in model table, so without this
# it guesses at token-window enforcement (that's the
# "auto-compact will keep this session within 200k tokens" stderr warning) --
# tell it to trust the two limits above instead of guessing.
$env:CLAUDE_CODE_DISABLE_UNKNOWN_MODEL_WINDOW_ENFORCEMENT = "1"

# =========================================================================
# TASKS.md parsing (section-scoped, not a naive [ ] search across the file)
# =========================================================================

function Get-TaskSections {
    param([string]$Content)
    $pattern = '(?ms)^##\s+((?:AUDIT|NUT)-\d+)\s+.*?(?=^##\s+(?:AUDIT|NUT)-\d+|\z)'
    return [regex]::Matches($Content, $pattern)
}

function Get-TaskStatus {
    param([string]$Block)
    if ($Block -match '(?m)^\*\*STATUS:\*\*\s*`\[x\]`')   { return 'complete' }
    if ($Block -match '(?m)^\*\*STATUS:\*\*\s*`\[\s?\]`')  { return 'incomplete' }
    return 'unknown'
}

function Find-NextIncompleteTask {
    $content  = Get-Content -Path $tasksFile -Raw -Encoding UTF8
    $sections = Get-TaskSections -Content $content
    foreach ($section in $sections) {
        $block = $section.Value
        if ((Get-TaskStatus -Block $block) -eq 'incomplete') {
            if ($block -match '(?m)^##\s+((?:AUDIT|NUT)-\d+)\s*[--]?\s*(.*?)\s*$') {
                return [PSCustomObject]@{
                    Id    = $Matches[1]
                    Title = $Matches[2]
                    Block = $block
                }
            }
        }
    }
    return $null
}

function Test-TaskComplete {
    param([string]$TaskId)
    $content  = Get-Content -Path $tasksFile -Raw -Encoding UTF8
    $sections = Get-TaskSections -Content $content
    foreach ($section in $sections) {
        if ($section.Value -match "^##\s+$([regex]::Escape($TaskId))\b") {
            return (Get-TaskStatus -Block $section.Value) -eq 'complete'
        }
    }
    return $false
}

# =========================================================================
# Prompt construction
# =========================================================================

function Build-TaskInstruction {
    param([string]$TaskId)
    # Short -p argument. Full detail is delivered via stdin below, so this
    # never has to survive Windows/PowerShell argument-quoting for a
    # multi-paragraph string.
    return "Complete task $TaskId. The full task rules and requirements are provided on stdin. Read them and follow them exactly, including the required final output line."
}

function Build-TaskContext {
    param([string]$TaskId, [string]$TaskBlock)
    @"
You are responsible ONLY for completing $TaskId during this session.

Do not begin the next task.
Do not perform a broad project audit.
Do not spend this session planning future tasks.
Do not ask the user for routine approval or clarification (none is available).
Do not dump file contents into your response.
Do not provide long explanations or repeatedly summarize the project.

The section for $TaskId from TASKS.md is reproduced below for reference:

---
$TaskBlock
---

Steps:
1. Read TASKS.md yourself and confirm you are looking at the current, correct section for $TaskId.
2. Inspect only the implementation relevant to $TaskId.
3. Implement the task completely.
4. Run the required verification / tests.
5. Fix any failures and re-verify.
6. Only after the task genuinely passes, change ONLY this task's STATUS line from `[ ]` to `[x]` in TASKS.md. Do not modify the STATUS or checkbox of any other task.
7. Re-read TASKS.md and confirm it now actually shows `[x]` for $TaskId before you finish.

Your final message must contain nothing else - no summary, no file dumps - except exactly one of:
TASK_COMPLETE: $TaskId
TASK_FAILED: $TaskId - <one line reason>
"@
}

# =========================================================================
# Claude Code invocation (direct, non-interactive, with a hard timeout)
# =========================================================================

function ConvertTo-EscapedArgument {
    # Standard Win32/CommandLineToArgvW-compatible quoting, so this works
    # whether ProcessStartInfo.ArgumentList is available or not, and on
    # both Windows PowerShell 5.1 and PowerShell 7.
    param([string]$Arg)
    if ($Arg -eq "") { return '""' }
    if ($Arg -notmatch '[\s"]') { return $Arg }

    $sb = New-Object System.Text.StringBuilder
    [void]$sb.Append('"')
    $i = 0
    while ($i -lt $Arg.Length) {
        $numBackslashes = 0
        while ($i -lt $Arg.Length -and $Arg[$i] -eq '\') { $numBackslashes++; $i++ }
        if ($i -eq $Arg.Length) {
            [void]$sb.Append('\' * ($numBackslashes * 2))
            break
        }
        elseif ($Arg[$i] -eq '"') {
            [void]$sb.Append('\' * ($numBackslashes * 2 + 1))
            [void]$sb.Append('"')
            $i++
        }
        else {
            [void]$sb.Append('\' * $numBackslashes)
            [void]$sb.Append($Arg[$i])
            $i++
        }
    }
    [void]$sb.Append('"')
    return $sb.ToString()
}

function Invoke-ClaudeTask {
    param(
        [string]$Instruction,
        [string]$Context,
        [string]$LogFile
    )

    $argTokens = @(
        "-p", $Instruction,
        "--permission-mode", "bypassPermissions",
        "--model", $OllamaModel,
        "--output-format", "text"
    )
    $quoted = $argTokens | ForEach-Object { ConvertTo-EscapedArgument $_ }

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName  = "claude"
    $psi.Arguments = ($quoted -join ' ')
    $psi.RedirectStandardInput  = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError  = $true
    $psi.UseShellExecute        = $false
    $psi.WorkingDirectory        = $RepoPath

    $proc = [System.Diagnostics.Process]::Start($psi)

    # Write context immediately so it lands well within Claude Code's
    # short stdin-arrival window, then close stdin so Claude Code stops
    # waiting on it.
    $proc.StandardInput.Write($Context)
    $proc.StandardInput.Close()

    $stdoutTask = $proc.StandardOutput.ReadToEndAsync()
    $stderrTask = $proc.StandardError.ReadToEndAsync()

    $completed = $proc.WaitForExit($TaskTimeoutMinutes * 60 * 1000)

    if (-not $completed) {
        try { $proc.Kill($true) } catch {}
        return [PSCustomObject]@{ ExitCode = -1; TimedOut = $true; Output = "" }
    }

    $stdout = $stdoutTask.Result
    $stderr = $stderrTask.Result
    $combined = "$stdout`n----- STDERR -----`n$stderr"
    Set-Content -Path $LogFile -Value $combined -Encoding UTF8

    return [PSCustomObject]@{
        ExitCode = $proc.ExitCode
        TimedOut = $false
        Output   = $stdout
    }
}

# =========================================================================
# Main loop
# =========================================================================

$iteration = 0
while ($true) {
    $iteration++
    $task = Find-NextIncompleteTask

    if (-not $task) {
        Write-Host "PROJECT_COMPLETE" -ForegroundColor Green
        break
    }

    Write-Host "=== [$iteration] $($task.Id) - $($task.Title) ===" -ForegroundColor Cyan

    $attempt = 0
    $success = $false

    while (-not $success -and $attempt -lt $MaxRetriesPerTask) {
        $attempt++
        $logFile     = Join-Path $logDir "$($task.Id)_attempt$attempt.log"
        $instruction = Build-TaskInstruction -TaskId $task.Id
        $context     = Build-TaskContext -TaskId $task.Id -TaskBlock $task.Block

        $startTime = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
        Write-Host "  Attempt $attempt/$MaxRetriesPerTask - launching fresh Claude Code session... [$startTime]"
        $result = Invoke-ClaudeTask -Instruction $instruction -Context $context -LogFile $logFile

        if ($result.TimedOut) {
            Write-Host "  Timed out after $TaskTimeoutMinutes minutes." -ForegroundColor Yellow
            continue
        }

        if ($result.ExitCode -ne 0) {
            Write-Host "  Exited with code $($result.ExitCode). See $logFile" -ForegroundColor Yellow
            continue
        }

        if (Test-TaskComplete -TaskId $task.Id) {
            Write-Host "  $($task.Id) confirmed [x] in TASKS.md." -ForegroundColor Green
            $success = $true
        }
        else {
            Write-Host "  Session exited cleanly but $($task.Id) is still [ ]. Retrying." -ForegroundColor Yellow
        }
    }

    if (-not $success) {
        Write-Host "HALTED: $($task.Id) failed after $MaxRetriesPerTask attempts." -ForegroundColor Red
        Write-Host "Review logs in: $logDir"
        break
    }
}