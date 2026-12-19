<#
S0.13 - Enregistre la tâche planifiée Windows pour la sauvegarde quotidienne.
Exécuter en PowerShell (Administrateur recommandé).
#>
[CmdletBinding()]
param(
  [string]$TaskName = 'Chams-Backup-Postgres',
  [string]$Time = '02:00',
  [string]$RepoPath = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
)

$ErrorActionPreference = 'Stop'
$script = Join-Path $RepoPath 'scripts\backup.ps1'
if (-not (Test-Path $script)) { throw "Script introuvable: $script" }

$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$script`""
$trigger = New-ScheduledTaskTrigger -Daily -At $Time
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType S4U -RunLevel LeastPrivilege
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Write-Host "Tâche planifiée '$TaskName' enregistrée (quotidienne $Time) -> $script"
