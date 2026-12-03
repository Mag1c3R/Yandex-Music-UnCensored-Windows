[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][ValidateSet('Patch','Restore','Status','Diagnose','PrepareCopy','CopyStatus','GetCopyExecutable')][string]$Action,
  [string]$AsarPath,
  [string]$ExePath,
  [string]$PayloadDir,
  [string]$CopyDir,
  [switch]$ConsentModifiedSignature
)
$ErrorActionPreference='Stop'
if (-not ('Ymuc.AsarPatcher' -as [type])) {
    Add-Type -AssemblyName System.Web.Extensions
    $webExtension=[System.Web.Script.Serialization.JavaScriptSerializer].Assembly.Location
    Add-Type -Path (Join-Path $PSScriptRoot 'AsarPatcher.cs') -ReferencedAssemblies @('System.dll','System.Core.dll',$webExtension)
}
$asarFull=if ($AsarPath) {[IO.Path]::GetFullPath($AsarPath)}else{$null}
$exeFull=if ($ExePath) {[IO.Path]::GetFullPath($ExePath)}else{$null}
$payloadFull=if ($PayloadDir) {[IO.Path]::GetFullPath($PayloadDir)}else{$null}
$copyFull=if ($CopyDir) {[IO.Path]::GetFullPath($CopyDir)}else{$null}
switch ($Action) {
  'Patch'   { [Ymuc.AsarPatcher]::Patch($asarFull,$exeFull,$payloadFull) }
  'Restore' { [Ymuc.AsarPatcher]::Restore($asarFull) }
  'Status'  { [Ymuc.AsarPatcher]::Status($asarFull,$exeFull) }
  'Diagnose' { [Ymuc.AsarPatcher]::Diagnose($asarFull,$exeFull) }
  'PrepareCopy' { [Ymuc.AsarPatcher]::PrepareCopy($asarFull,$exeFull,$payloadFull,$copyFull,$ConsentModifiedSignature.IsPresent) }
  'CopyStatus' { [Ymuc.AsarPatcher]::CopyStatus($copyFull) }
  'GetCopyExecutable' { [Ymuc.AsarPatcher]::GetCopyExecutable($copyFull) }
}
