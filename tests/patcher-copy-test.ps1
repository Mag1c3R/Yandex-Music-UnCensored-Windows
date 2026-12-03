# Windows synthetic test: powershell.exe -NoProfile -File .\tests\patcher-copy-test.ps1
# Requires Node.js for independent fixture construction and validation only.
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
$patcher=Join-Path $PSScriptRoot '..\patcher\Patcher.ps1'
$fixture=Join-Path $PSScriptRoot 'patcher-fixture.cjs'
$root=Join-Path ([IO.Path]::GetTempPath()) ('ymuc-copy-test-'+[Guid]::NewGuid().ToString('N'))
function Assert($truth,$message) { if (!$truth) { throw $message } }
function ExpectFailure($work,$message) {$failed=$false;try { & $work | Out-Null } catch { $failed=$true };Assert $failed $message }
try {
  $source=Join-Path $root original; $resources=Join-Path $source resources
  New-Item -ItemType Directory -Path $resources -Force | Out-Null
  $exe=Join-Path $source 'YandexMusic.exe';$asar=Join-Path $resources app.asar
  $payload=Join-Path $root payload;New-Item -ItemType Directory -Path $payload | Out-Null
  [IO.File]::WriteAllText((Join-Path $payload 'loader.cjs'),'module.exports.install=function(options){if(!options.copyMode)throw Error("not copy mode")}')
  # Simulate files that must not be copied to the standalone client.
  New-Item -ItemType Directory -Path (Join-Path $source profile) | Out-Null
  [IO.File]::WriteAllText((Join-Path $source 'profile\secret.txt'),'do not copy')
  [IO.File]::WriteAllText((Join-Path $source 'Update.exe'),'do not copy')
  [IO.File]::WriteAllText((Join-Path $resources 'app-update.yml'),'do not copy')
  [IO.File]::WriteAllText((Join-Path $source 'ffmpeg.dll'),'runtime')
  & node $fixture fixture $asar commonjs $exe 'true' 'true';Assert ($LASTEXITCODE -eq 0) 'fixture error'
  $sourceAsar=(Get-FileHash -LiteralPath $asar).Hash;$sourceExe=(Get-FileHash -LiteralPath $exe).Hash
  Assert ((& $patcher -Action Diagnose -AsarPath $asar -ExePath $exe) -match '^COPY_INTEGRITY_READY:') 'protected resource readiness'
  Assert ((& $patcher -Action Status -AsarPath $asar -ExePath $exe) -eq 'protected') 'direct edit remains refused'
  $copy=Join-Path $root copy
  ExpectFailure { & $patcher -Action PrepareCopy -AsarPath $asar -ExePath $exe -PayloadDir $payload -CopyDir $copy } 'consent required'
  Assert (!(Test-Path -LiteralPath $copy)) 'copy created without consent'
  ExpectFailure { & $patcher -Action PrepareCopy -AsarPath $asar -ExePath $exe -PayloadDir $payload -CopyDir (Join-Path $source child) -ConsentModifiedSignature } 'copy inside source refused'
  $copiedExe=& $patcher -Action PrepareCopy -AsarPath $asar -ExePath $exe -PayloadDir $payload -CopyDir $copy -ConsentModifiedSignature
  $copiedAsar=Join-Path $copy 'resources\app.asar'
  Assert ((& $patcher -Action CopyStatus -CopyDir $copy) -eq 'prepared') 'copy ready'
  Assert ((& $patcher -Action GetCopyExecutable -CopyDir $copy) -eq $copiedExe) 'exe path'
  Assert ((Get-FileHash -LiteralPath $asar).Hash -eq $sourceAsar) 'original archive changed'
  Assert ((Get-FileHash -LiteralPath $exe).Hash -eq $sourceExe) 'original executable changed'
  Assert (!(Test-Path -LiteralPath (Join-Path $copy 'profile\secret.txt'))) 'copied original profile'
  Assert (!(Test-Path -LiteralPath (Join-Path $copy 'Update.exe'))) 'copied updater'
  Assert (!(Test-Path -LiteralPath (Join-Path $copy 'resources\app-update.yml'))) 'copied updater config'
  Assert (Test-Path -LiteralPath (Join-Path $copy 'ffmpeg.dll')) 'runtime file missing'
  & node $fixture check $asar $copiedAsar $payload;Assert ($LASTEXITCODE -eq 0) 'independent ASAR verification failed'
  & node $fixture check-copy-exe $asar $exe $copiedAsar $copiedExe;Assert ($LASTEXITCODE -eq 0) 'only exact resource hash can differ'
  ExpectFailure { & $patcher -Action PrepareCopy -AsarPath $asar -ExePath $exe -PayloadDir $payload -CopyDir $copy -ConsentModifiedSignature } 'existing copy must not overwrite'
  [IO.File]::AppendAllText((Join-Path $copy 'ffmpeg.dll'),'changed')
  Assert ((& $patcher -Action CopyStatus -CopyDir $copy) -eq 'modified') 'foreign runtime DLL modification not detected'
  [IO.File]::WriteAllText((Join-Path $copy 'ffmpeg.dll'),'runtime')
  Assert ((& $patcher -Action CopyStatus -CopyDir $copy) -eq 'prepared') 'restored runtime hash'
  [IO.File]::AppendAllText($copiedAsar,'changed')
  Assert ((& $patcher -Action CopyStatus -CopyDir $copy) -eq 'modified') 'foreign modification not detected'
  ExpectFailure { & $patcher -Action GetCopyExecutable -CopyDir $copy } 'modified copy launch disabled'
  & node $fixture fixture $asar commonjs $exe 'true' 'true' wrong;Assert ($LASTEXITCODE -eq 0) 'fixture error'
  $hash=(Get-FileHash -LiteralPath $asar).Hash
  Assert ((& $patcher -Action Diagnose -AsarPath $asar -ExePath $exe) -match '^RESOURCE_MISMATCH:') 'mismatched hash diagnostic'
  ExpectFailure { & $patcher -Action PrepareCopy -AsarPath $asar -ExePath $exe -PayloadDir $payload -CopyDir (Join-Path $root invalidcopy) -ConsentModifiedSignature } 'mismatched source refused'
  Assert ((Get-FileHash -LiteralPath $asar).Hash -eq $hash) 'mismatched archive changed'
  Write-Host 'All copy-patcher tests passed.'
} finally { Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue }
