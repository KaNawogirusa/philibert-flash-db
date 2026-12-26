# Registra una tarea programada en Windows para actualizar todos los martes a las 13:00 (hora local)
$TaskName = "PhilibertFlashSalesWeekly"
$UpdateScript = Join-Path $PSScriptRoot "update.ps1"

$Action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$UpdateScript`""
$Trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Tuesday -At 1:00PM
$Settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries

Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Settings $Settings -Description "Recopila las Flash Sales semanales de Philibert todos los martes." -Force
Write-Host "Tarea '$TaskName' registrada: se ejecutará todos los martes a las 13:00." -ForegroundColor Green
