<#
S0.13 - Test de restauration PostgreSQL (Windows)
Restaure le dernier dump dans une base temporaire *_test, compare les comptages
de tables critiques avec la base source, puis supprime la base temporaire.

Variables:
  DATABASE_URL (source)
  RESTORE_DATABASE_NAME (defaut: <source>_restore_test)  DOIT finir par _test
#>
[CmdletBinding()]
param(
  [string]$DatabaseUrl = $env:DATABASE_URL,
  [string]$BackupDir = $(if ($env:BACKUP_DIR) { $env:BACKUP_DIR } else { Join-Path $PSScriptRoot '..\backups' }),
  [string]$RestoreDbName = $(if ($env:RESTORE_DATABASE_NAME) { $env:RESTORE_DATABASE_NAME } else { '' })
)

$ErrorActionPreference = 'Stop'

function Get-PgBin([string]$name) {
  $cmd = Get-Command $name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  foreach ($c in @(
    "C:\Program Files\PostgreSQL\16\bin\$name.exe",
    "C:\Program Files\PostgreSQL\15\bin\$name.exe",
    "C:\Program Files\PostgreSQL\14\bin\$name.exe"
  )) { if (Test-Path $c) { return $c } }
  throw "Binaire PostgreSQL introuvable: $name."
}

if (-not $DatabaseUrl) { throw "DATABASE_URL requis." }
$uri = [Uri]$DatabaseUrl
$sourceDb = $uri.AbsolutePath.Trim('/')
$userInfo = $uri.UserInfo.Split(':',2)
$pgUser = if ($userInfo.Length -gt 0 -and $userInfo[0]) { [Uri]::UnescapeDataString($userInfo[0]) } else { $env:PGUSER }
$pgPass = if ($userInfo.Length -gt 1) { [Uri]::UnescapeDataString($userInfo[1]) } else { $env:PGPASSWORD }
$pgHost = if ($uri.Host) { $uri.Host } else { 'localhost' }
$pgPort = if ($uri.Port -gt 0) { $uri.Port } else { 5432 }

if (-not $RestoreDbName) { $RestoreDbName = "${sourceDb}_restore_test" }
if (-not $RestoreDbName.EndsWith('_test')) { throw "Refus: la base de restauration '$RestoreDbName' doit se terminer par _test." }
if ($RestoreDbName -eq $sourceDb) { throw "Refus: la base de restauration ne peut pas être la base source." }

$psql = Get-PgBin 'psql'
$pgRestore = Get-PgBin 'pg_restore'
$createdb = Get-PgBin 'createdb'
$dropdb = Get-PgBin 'dropdb'

$dump = Get-ChildItem -Path $BackupDir -Filter "${sourceDb}-*.dump" -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $dump) { throw "Aucun dump trouvé dans $BackupDir pour $sourceDb." }

$env:PGPASSWORD = $pgPass
try {
  & $dropdb -h $pgHost -p $pgPort -U $pgUser --if-exists $RestoreDbName | Out-Null
  & $createdb -h $pgHost -p $pgPort -U $pgUser $RestoreDbName
  if ($LASTEXITCODE -ne 0) { throw "createdb a échoué." }

  & $pgRestore -h $pgHost -p $pgPort -U $pgUser -d $RestoreDbName --no-owner --no-privileges $dump.FullName
  if ($LASTEXITCODE -ne 0) { throw "pg_restore a échoué (code $LASTEXITCODE)." }

  $tables = @('tenants','users','clients','produits','commandes','commande_lignes','paiements','audit_logs')
  $results = @()
  foreach ($t in $tables) {
    $sql = "SELECT COUNT(*) FROM $t;"
    $src = (& $psql -h $pgHost -p $pgPort -U $pgUser -d $sourceDb -t -A -c $sql 2>$null)
    $rst = (& $psql -h $pgHost -p $pgPort -U $pgUser -d $RestoreDbName -t -A -c $sql 2>$null)
    $srcN = if ("$src".Trim() -match '^\d+$') { [int64]("$src".Trim()) } else { $null }
    $rstN = if ("$rst".Trim() -match '^\d+$') { [int64]("$rst".Trim()) } else { $null }
    $results += [pscustomobject]@{ table=$t; source=$srcN; restored=$rstN; match=($srcN -eq $rstN) }
  }

  $ok = -not ($results | Where-Object { -not $_.match })
  $results | Format-Table -AutoSize
  if (-not $ok) { throw "Échec: des comptages diffèrent entre source et restauration." }

  [pscustomobject]@{
    status='ok'
    dump=$dump.FullName
    sourceDb=$sourceDb
    restoreDb=$RestoreDbName
    verifiedTables=($tables -join ',')
  } | Format-List
} finally {
  & $dropdb -h $pgHost -p $pgPort -U $pgUser --if-exists $RestoreDbName 2>$null | Out-Null
  Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}
