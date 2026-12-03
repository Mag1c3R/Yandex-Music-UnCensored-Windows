# Windows test: powershell.exe -NoProfile -File .\tests\patcher-test.ps1
# Requires Node.js only for independent fixture construction and validation.
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
$patcher=Join-Path $PSScriptRoot '..\patcher\Patcher.ps1'
$fixture=Join-Path $PSScriptRoot 'patcher-fixture.cjs'
$root=Join-Path ([IO.Path]::GetTempPath()) ('ymuc-patcher-test-'+[Guid]::NewGuid().ToString('N'))
function Assert($truth,$message) { if (!$truth) { throw $message } }
function ExpectFailure($work,$message) {$failed=$false;try { & $work | Out-Null } catch { $failed=$true };Assert $failed $message }
try {
  New-Item -ItemType Directory -Path $root | Out-Null
  $resources=Join-Path $root resources;New-Item -ItemType Directory $resources | Out-Null
  $exe=Join-Path $root 'MockElectron.exe';$asar=Join-Path $resources app.asar
  $payload=Join-Path $root payload;New-Item -ItemType Directory -Path $payload | Out-Null
  [IO.File]::WriteAllText((Join-Path $payload 'loader.cjs'),'module.exports.install=function(){}')
  New-Item -ItemType Directory -Path (Join-Path $payload nested) | Out-Null
  [IO.File]::WriteAllText((Join-Path $payload 'nested\data.txt'),'example')
  foreach($type in @('commonjs','module')){
    & node $fixture fixture $asar $type $exe 'false' 'false';Assert ($LASTEXITCODE -eq 0) 'fixture error'
    $hash=(Get-FileHash -LiteralPath $asar).Hash
    Assert ((& $patcher -Action Status -AsarPath $asar -ExePath $exe) -eq 'original') 'original status'
    Assert ((& $patcher -Action Patch -AsarPath $asar -ExePath $exe -PayloadDir $payload) -eq 'patched') 'patch status'
    & node $fixture check ($asar+'.ymuc.original') $asar $payload;Assert ($LASTEXITCODE -eq 0) 'independent archive verification failed'
    Assert ((& $patcher -Action Status -AsarPath $asar -ExePath $exe) -eq 'patched') 'patched status'
    ExpectFailure { & $patcher -Action Patch -AsarPath $asar -PayloadDir $payload -ExePath $exe } 'double patch must refuse'
    Assert ((& $patcher -Action Restore -AsarPath $asar -ExePath $exe) -eq 'original') 'restore status'
    Assert ((Get-FileHash -LiteralPath $asar).Hash -eq $hash) 'restore differs'
    Assert (!(Test-Path -LiteralPath ($asar+'.ymuc.original'))) 'backup persists after restore'
  }
  & node $fixture fixture $asar commonjs $exe 'true' 'false';Assert ($LASTEXITCODE -eq 0) 'fixture error'
  $hash=(Get-FileHash -LiteralPath $asar).Hash
  Assert ((& $patcher -Action Status -AsarPath $asar -ExePath $exe) -eq 'protected') 'enabled fuse status'
  ExpectFailure { & $patcher -Action Patch -AsarPath $asar -PayloadDir $payload -ExePath $exe } 'enabled integrity fuse must refuse'
  Assert ((Get-FileHash -LiteralPath $asar).Hash -eq $hash) 'protected archive changed'
  & node $fixture fixture $asar commonjs $exe 'false' 'true';Assert ($LASTEXITCODE -eq 0) 'fixture error'
  Assert ((& $patcher -Action Status -AsarPath $asar -ExePath $exe) -eq 'protected') 'integrity resource status'
  ExpectFailure { & $patcher -Action Patch -AsarPath $asar -PayloadDir $payload -ExePath $exe } 'embedded resource must refuse'
  & node $fixture fixture $asar commonjs $exe 'false' 'false';Assert ($LASTEXITCODE -eq 0) 'fixture error'
  Assert ((& $patcher -Action Patch -AsarPath $asar -ExePath $exe -PayloadDir $payload) -eq 'patched') 'patch status'
  [IO.File]::AppendAllText($asar,'foreign-update')
  $hash=(Get-FileHash -LiteralPath $asar).Hash
  Assert ((& $patcher -Action Status -AsarPath $asar -ExePath $exe) -eq 'modified') 'foreign update status'
  ExpectFailure { & $patcher -Action Restore -AsarPath $asar -ExePath $exe } 'modified archive restore must refuse'
  Assert ((Get-FileHash -LiteralPath $asar).Hash -eq $hash) 'modified archive overwritten'
  Write-Host 'All patcher tests passed.'
} finally { Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue }
