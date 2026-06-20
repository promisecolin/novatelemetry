param(
    [switch]$Force
)

$maxRetries = 5
$retryDelay = 30

function Invoke-Install {
    $null = Remove-Item -LiteralPath "node_modules" -Recurse -Force -ErrorAction SilentlyContinue
    $null = Remove-Item -LiteralPath "pnpm-lock.yaml" -Force -ErrorAction SilentlyContinue
    $null = Remove-Item -LiteralPath "package-lock.json" -Force -ErrorAction SilentlyContinue
    
    Write-Host "Installing dependencies (attempt $attempt/$maxRetries)..."
    
    if (Get-Command pnpm -ErrorAction SilentlyContinue) {
        pnpm install --no-optional 2>&1
    } elseif (Get-Command npm -ErrorAction SilentlyContinue) {
        npm install --legacy-peer-deps 2>&1
    } else {
        Write-Host "ERROR: Neither pnpm nor npm found. Install Node.js first."
        exit 1
    }
}

for ($attempt = 1; $attempt -le $maxRetries; $attempt++) {
    $output = Invoke-Install
    
    if ($LASTEXITCODE -eq 0) {
        if (Test-Path "node_modules") {
            Write-Host "Installation successful!"
            exit 0
        }
    }
    
    if ($attempt -lt $maxRetries) {
        Write-Host "Installation failed. Retrying in ${retryDelay}s... (attempt $attempt/$maxRetries)"
        Start-Sleep -Seconds $retryDelay
    }
}

Write-Host "ERROR: Installation failed after $maxRetries attempts."
Write-Host "Try manually:"
Write-Host "  1. pnpm install --no-optional"
Write-Host "  2. npm install --legacy-peer-deps"
exit 1
