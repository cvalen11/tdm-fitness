$csv = @"
name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
Apple,custom,123456,ml,100,small apple,52,0.3,0.1,14
Banana,custom,789012,g,100,medium banana,89,1.1,0.3,23
"Invalid - Missing Name",custom,345678,g,100,,52,0.3,0.1,14
Invalid - Negative Calories,custom,901234,g,100,small apple,-52,0.3,0.1,14
Invalid - Invalid Unit,custom,567890,kg,100,small apple,52,0.3,0.1,14
Invalid - Negative Protein,custom,012345,g,100,small apple,52,-0.3,0.1,14
Invalid - Non-numeric,custom,234567,g,100,small apple,not-a-number,0.3,0.1,11
Orange,open_food_facts,111222,ml,100,medium orange,47,0.9,0.1,11
"@

$body = @{
    csv = $csv
} | ConvertTo-Json

try {
    $response = Invoke-RestMethod -Uri "http://localhost:4000/api/import/food/preview" -Method Post -Body $body -ContentType "application/json"

    Write-Host "Preview Response:"
    $response | ConvertTo-Json -Depth 10

    # Verify the results
    Write-Host "`n--- Verification ---"
    Write-Host "✓ Total rows: $($response.totalRows)"
    Write-Host "✓ Valid rows: $($response.validRows)"
    Write-Host "✓ Invalid rows: $($response.invalidRows)"
    Write-Host "✓ Duplicate rows: $($response.duplicateRows)"

    # Check valid rows
    Write-Host "`n--- Valid Rows ---"
    $validRows = $response.results | Where-Object { $_.valid }
    $validRows | ForEach-Object {
        Write-Host "Row $($_.row): $($_.data)"
    }

    # Check invalid rows
    Write-Host "`n--- Invalid Rows ---"
    $invalidRows = $response.results | Where-Object { -not $_.valid }
    $invalidRows | ForEach-Object {
        Write-Host "Row $($_.row): $($_.error)"
    }

    # Verify counts
    $expectedValid = 4
    $expectedInvalid = 4

    Write-Host "`n--- Expected ---"
    Write-Host "Valid rows: $expectedValid"
    Write-Host "Invalid rows: $expectedInvalid"

    if ($response.validRows -eq $expectedValid -and $response.invalidRows -eq $expectedInvalid) {
        Write-Host "`n✅ Preview test PASSED - Valid and invalid rows correctly represented"
        exit 0
    } else {
        Write-Host "`n❌ Preview test FAILED - Row counts do not match expected"
        exit 1
    }
} catch {
    Write-Host "Error: $_"
    exit 1
}