# Updates Philibert Flash Sales data (run manually or via Windows Task Scheduler every Tuesday)
$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ScrapeScript = Join-Path $PSScriptRoot 'scrape.php'

$phpCmd = Get-Command php -ErrorAction SilentlyContinue
if (-not $phpCmd -and (Test-Path 'C:\xampp\php\php.exe')) {
    $phpExe = 'C:\xampp\php\php.exe'
} elseif ($phpCmd) {
    $phpExe = $phpCmd.Source
} else {
    throw 'No se encontró php.exe. Asegúrate de tener PHP instalado (ej. C:\xampp\php\php.exe).'
}

Write-Host "Ejecutando scraper de Philibert Flash Sales..." -ForegroundColor Cyan
& $phpExe $ScrapeScript
if ($LASTEXITCODE -ne 0) {
    throw "El scraper falló con código $LASTEXITCODE"
}
Write-Host "Actualización completada." -ForegroundColor Green
