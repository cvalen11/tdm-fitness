<#
.SYNOPSIS
  Build TDM Fitness on this PC and redeploy it to the home server.

.DESCRIPTION
  1. Builds the app image locally (the server's Celeron is slow at this).
  2. Backs up the live Postgres database on the server (~/tdm-backups,
     newest 10 kept).
  3. Tags the image currently running on the server as
     tdm-fitness-app:previous, so -Rollback can restore it.
  4. Copies the new image and docker-compose.yml to the server.
  5. Recreates only the app container, plus the Caddy HTTPS container
     if its config changed (Postgres keeps running; data
     lives in the tdm-fitness_pgdata volume and is never touched).
  6. Waits for the container's health check and prints the logs if it fails.

  Needs: Docker Desktop running here, and SSH key access to the server as
  a user in the docker group. The stack's env file (POSTGRES_*, GEMINI_API_KEY) lives at
  ~/tdm-deploy/stack.env on the server and is never sent from this PC.

.EXAMPLE
  .\deploy.ps1                 # build + deploy
  .\deploy.ps1 -SkipBackup     # skip the database backup
  .\deploy.ps1 -Rollback       # put the previous image back
#>
param(
    [switch]$SkipBackup,
    [switch]$Rollback,
    [string]$Server = "immichuser@192.168.1.88"
)

# Not "Stop": Windows PowerShell 5.1 turns any stderr output from native
# tools (docker/ssh print progress there) into a terminating error. Every
# native call below checks $LASTEXITCODE instead.
$ErrorActionPreference = "Continue"
$Image = "tdm-fitness-app"
$Project = "tdm-fitness"
$RemoteDir = "tdm-deploy"   # relative to the server user's home

function Write-Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }

# Run a bash script on the server via stdin (avoids PowerShell/ssh quoting
# problems). Throws if the remote script exits non-zero.
function Invoke-Remote([string]$Script) {
    # PowerShell appends CRLF when piping to a native program; ending on a
    # comment line keeps that stray CR harmless.
    $Script = "set -e`n" + ($Script -replace "`r", "") + "`n# end"
    # Send UTF-8 without a BOM. Windows PowerShell still adds one when the
    # console's input encoding is UTF-8, so the server strips it too: with a
    # BOM, bash skips the "set -e" line and carries on after a failed step.
    $prev = $OutputEncoding
    $OutputEncoding = New-Object System.Text.UTF8Encoding $false
    try { $Script | ssh -o BatchMode=yes $Server "LC_ALL=C sed '1s/^\xEF\xBB\xBF//' | bash -s" }
    finally { $OutputEncoding = $prev }
    if ($LASTEXITCODE -ne 0) { throw "Remote step failed (exit $LASTEXITCODE)." }
}

$WaitForHealthy = @"
cd ~/$RemoteDir
docker compose -p $Project --env-file stack.env up -d --no-build --no-deps app https
echo 'Waiting for the app to report healthy (first boot runs migrations)...'
for i in `$(seq 1 40); do
  s=`$(docker inspect -f '{{.State.Health.Status}}' $Project-app 2>/dev/null || echo missing)
  if [ "`$s" = healthy ]; then echo 'App is healthy.'; exit 0; fi
  if [ "`$s" = unhealthy ]; then break; fi
  sleep 5
done
echo "App did not become healthy (status: `$s). Last log lines:"
docker logs --tail 40 $Project-app
exit 1
"@

Write-Step "Checking SSH access to $Server"
ssh -o BatchMode=yes -o ConnectTimeout=5 $Server "docker info --format ok" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Can't reach Docker on $Server over SSH." }

if ($Rollback) {
    Write-Step "Rolling back to the previous image"
    Invoke-Remote @"
docker image inspect ${Image}:previous >/dev/null 2>&1 || { echo 'No ${Image}:previous image on the server.'; exit 1; }
docker tag ${Image}:previous ${Image}:latest
$WaitForHealthy
"@
    Write-Host "`nRolled back. Note: database migrations are NOT undone - restore a backup from ~/tdm-backups if needed." -ForegroundColor Yellow
    exit 0
}

Push-Location $PSScriptRoot
try {
    $dirty = git status --porcelain
    $ahead = git rev-list --count "@{u}..HEAD" 2>$null
    if ($dirty -or ($ahead -and $ahead -ne "0")) {
        Write-Host "Warning: you have uncommitted or unpushed changes. Portainer's 'Pull and redeploy' builds from GitHub, so it would revert to the pushed code." -ForegroundColor Yellow
    }

    Write-Step "Building $Image locally"
    docker build -f backend/Dockerfile -t "${Image}:latest" .
    if ($LASTEXITCODE -ne 0) { throw "docker build failed." }

    if (-not $SkipBackup) {
        Write-Step "Backing up the database on the server"
        Invoke-Remote @'
mkdir -p ~/tdm-backups
f=~/tdm-backups/tdm-$(date +%F-%H%M%S).dump
docker exec tdm-fitness-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$f"
echo "Saved $f ($(du -h "$f" | cut -f1))"
ls -1t ~/tdm-backups/tdm-*.dump | tail -n +11 | xargs -r rm --
'@
    }

    Write-Step "Copying the image to the server"
    $tar = Join-Path $env:TEMP "$Image.tar"
    docker save -o $tar "${Image}:latest"
    if ($LASTEXITCODE -ne 0) { throw "docker save failed." }
    try {
        scp -q -o BatchMode=yes $tar "docker-compose.yml" "${Server}:$RemoteDir/"
        if ($LASTEXITCODE -ne 0) { throw "scp failed." }
    } finally {
        Remove-Item $tar -ErrorAction SilentlyContinue
    }

    Write-Step "Loading the image and restarting the app"
    Invoke-Remote @"
docker image inspect ${Image}:latest >/dev/null 2>&1 && docker tag ${Image}:latest ${Image}:previous
docker load -i ~/$RemoteDir/$Image.tar
rm -f ~/$RemoteDir/$Image.tar
$WaitForHealthy
"@

    Write-Step "Checking http://$($Server.Split('@')[-1]):4000/api/health"
    $health = Invoke-RestMethod "http://$($Server.Split('@')[-1]):4000/api/health" -TimeoutSec 10 -ErrorAction Stop
    Write-Host "Health: $($health.status)" -ForegroundColor Green
    Write-Host "`nDeployed. Undo with: .\deploy.ps1 -Rollback" -ForegroundColor Green
}
finally {
    Pop-Location
}
