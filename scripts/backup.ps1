<#
S0.13 - Sauvegarde PostgreSQL (Windows)
- dump au format custom (-Fc), horodaté
- rotation: conserve les 30 derniers dumps
Variables:
  PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE (ou DATABASE_URL)
  BACKUP_DIR (defaut: <repo>\backups)
  BACKUP_RETENTION_DAYS (defaut: 30)
#>
[CmdletBinding()]
param(
  [string]$DatabaseUrl = $env:DATABASE_URL,
  [string]$BackupDir = $(if ($env:BACKUP_DIR) { $env:BACKUP_DIR } else { Join-Path $PSScriptRoot '..\backups' }),
  [int]$RetentionDays = $(if ($env:BACKUP_RETENTION_DAYS) { [int]$env:BACKUP_RETENTION_DAYS } else { 30 })
)

$ErrorActionPreference = 'Stop'

function Get-PgBin([string]$name) {
  $cmd = Get-Command $name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    "C:\Program Files\PostgreSQL\16\bin\$name.exe",
    "C:\Program Files\PostgreSQL\15\bin\$name.exe",
    "C:\Program Files\PostgreSQL\14\bin\$name.exe"
  )
  foreach ($c in $candidates) { if (Test-Path $c) { return $c } }
  throw "Binaire PostgreSQL introuvable: $name. Ajoutez-le au PATH ou installez PostgreSQL."
}

if (-not $DatabaseUrl) { throw "DATABASE_URL (ou -DatabaseUrl) est requis." }

$uri = [Uri]$DatabaseUrl
$dbName = $uri.AbsolutePath.Trim('/')
if (-not $dbName) { throw "Nom de base introuvable dans DATABASE_URL." }

# Parse user:password
$userInfo = $uri.UserInfo.Split(':', 2)
$pgUser = if ($userInfo.Length -gt 0 -and $userInfo[0]) { [Uri]::UnescapeDataString($userInfo[0]) } else { $env:PGUSER }
$pgPass = if ($userInfo.Length -gt 1) { [Uri]::UnescapeDataString($userInfo[1]) } else { $env:PGPASSWORD }
$pgHost = if ($uri.Host) { $uri.Host } else { 'localhost' }
$pgPort = if ($uri.Port -gt 0) { $uri.Port } else { 5432 }

$pgDump = Get-PgBin 'pg_dump'
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$file = Join-Path $BackupDir ("${dbName}-${stamp}.dump")
$tmp = "$file.tmp"

$env:PGPASSWORD = $pgPass
try {
  & $pgDump -h $pgHost -p $pgPort -U $pgUser -d $dbName -Fc -Z 6 -f $tmp
  if ($LASTEXITCODE -ne 0) { throw "pg_dump a échoué (code $LASTEXITCODE)." }
  Move-Item -Force $tmp $file
} finally {
  Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
  if (Test-Path $tmp) { Remove-Item -Force $tmp -ErrorAction SilentlyContinue }
}

# Rotation
$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "${dbName}-*.dump" -File |
  Where-Object { $_.LastWriteTime -lt $cutoff } |
  Remove-Item -Force

$info = Get-Item $file
[pscustomobject]@{
  status = 'ok'
  file = $info.FullName
  sizeBytes = $info.Length
  database = $dbName
  timestamp = $stamp
  retentionDays = $RetentionDays
} | Format-List
