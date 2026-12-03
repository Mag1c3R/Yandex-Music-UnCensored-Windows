# End-to-end check on a real Windows machine (GitHub Actions windows-latest):
# installs the official Yandex Music (latest version from the WinGet manifest, hash
# verified), enables the mod from the EXACT payload embedded in the built setup,
# starts the app, checks the panel over DevTools, tests update and restore.
# Windows PowerShell 5.1 (.NET Framework 4.8) is required to load the setup assembly.
param([Parameter(Mandatory=$true)][string]$Setup, [string]$Out = 'e2e')
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
New-Item -ItemType Directory -Force $Out | Out-Null
$Out = (Resolve-Path $Out).Path
$results = New-Object System.Collections.ArrayList
function Check($ok, $name, $detail = '') {
  [void]$results.Add([pscustomobject]@{ ok = [bool]$ok; name = $name; detail = "$detail" })
  Write-Host ($(if ($ok) { 'PASS ' } else { 'FAIL ' }) + $name + $(if ($detail) { ' - ' + $detail } else { '' }))
}
function Shot($file) {
  try {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    $g = [System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
    $bmp.Save((Join-Path $Out $file), [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $bmp.Dispose()
  } catch { Write-Host "screenshot failed: $_" }
}
function Sha($p) { (Get-FileHash -Algorithm SHA256 -LiteralPath $p).Hash.ToLower() }

function Get-YandexInstaller($ver, $h) {
  $raw = $h.Clone(); $raw.Accept = 'application/vnd.github.raw'
  $yaml = $null
  for ($i = 0; $i -lt 5 -and -not $yaml; $i++) {
    try { $yaml = (Invoke-WebRequest "https://api.github.com/repos/microsoft/winget-pkgs/contents/manifests/y/Yandex/Music/$ver/Yandex.Music.installer.yaml" -UseBasicParsing -Headers $raw).Content }
    catch { Write-Host "manifest retry ${i}: $_"; Start-Sleep (10 * ($i + 1)) }
  }
  if ($yaml -is [byte[]]) { $yaml = [Text.Encoding]::UTF8.GetString($yaml) }
  $url = ([regex]::Matches($yaml, 'InstallerUrl:\s*(\S+)') | ForEach-Object { $_.Groups[1].Value } | Where-Object { $_ -match 'x64' } | Select-Object -First 1)
  if (-not $url) { $url = [regex]::Match($yaml, 'InstallerUrl:\s*(\S+)').Groups[1].Value }
  $blocks = $yaml -split '(?m)^\s*-\s*Architecture:'
  $block = $blocks | Where-Object { $_ -match [regex]::Escape($url) } | Select-Object -First 1
  $sha = [regex]::Match($(if ($block) { $block } else { $yaml }), 'InstallerSha256:\s*([0-9A-Fa-f]{64})').Groups[1].Value.ToLower()
  Write-Host "Yandex Music $ver : $url"
  $inst = Join-Path $env:RUNNER_TEMP "yandex-music-setup-$ver.exe"
  Invoke-WebRequest $url -OutFile $inst -UseBasicParsing
  Check ((Sha $inst) -eq $sha) "официальный установщик Яндекс Музыки $ver, SHA-256 из WinGet" $sha
  return $inst
}
function Stop-Music { Get-Process | Where-Object { $_.Path -like '*YandexMusic*' -or $_.ProcessName -like '*Яндекс*' } | Stop-Process -Force -ErrorAction SilentlyContinue }

try {
  # 1. Official Yandex Music from the WinGet manifest.
  $h = @{ 'User-Agent' = 'ymuc-ci' }; if ($env:GH_TOKEN) { $h.Authorization = "Bearer $env:GH_TOKEN" }
  $dirs = Invoke-RestMethod 'https://api.github.com/repos/microsoft/winget-pkgs/contents/manifests/y/Yandex/Music' -Headers $h
  $versions = @($dirs | Where-Object { $_.type -eq 'dir' -and $_.name -match '^\d+(\.\d+)+$' } | ForEach-Object { $_.name } | Sort-Object { [version]$_ })
  $ver = $versions[-1]; $prevVer = $versions[-2]
  $inst = Get-YandexInstaller $ver $h
  $vendor = Start-Process $inst -ArgumentList '/S' -PassThru; $vendor.WaitForExit(600000) | Out-Null
  Start-Sleep 5
  Stop-Music
  $asar = Get-ChildItem "$env:LOCALAPPDATA\Programs", "$env:ProgramFiles" -Recurse -Filter app.asar -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match 'Yandex|Яндекс' } | Select-Object -First 1 -ExpandProperty FullName
  Check ([bool]$asar) 'Яндекс Музыка установлена' $asar
  $app = Split-Path (Split-Path $asar)
  $exe = Get-ChildItem $app -Filter *.exe | Where-Object { $_.Name -notmatch 'Uninstall|Update|elevate' } | Sort-Object Length -Descending | Select-Object -First 1 -ExpandProperty FullName
  Check ([bool]$exe) 'исполняемый файл найден' (Split-Path $exe -Leaf)
  $origAsar = Sha $asar; $origExe = Sha $exe

  # 2. The setup assembly and its embedded payload (exactly what users get).
  $asm = [Reflection.Assembly]::LoadFile((Resolve-Path $Setup).Path)
  $P = $asm.GetType('Ymuc.AsarPatcher', $true)
  $work = Join-Path $env:RUNNER_TEMP 'ymuc-payload'; Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
  $s = $asm.GetManifestResourceStream('Ymuc.EmbeddedPayload.zip'); $zip = Join-Path $env:RUNNER_TEMP 'payload.zip'
  $f = [IO.File]::Create($zip); $s.CopyTo($f); $f.Close(); $s.Close()
  Expand-Archive $zip $work
  $payload = Join-Path $work 'payload'
  $verJson = Get-Content (Join-Path $payload 'ymuc-version.json') -Raw | ConvertFrom-Json
  Check ($verJson.version -eq (Get-Content VERSION -Raw).Trim()) 'версия мода в установщике' $verJson.version
  $st = $P::ToggleStatus($asar, $exe)
  Check ($st -eq 'ready' -or $st -eq 'ready-protected') 'установщик видит чистую Яндекс Музыку' "$st / $($P::ToggleDiagnose($asar, $exe))"

  # The setup window itself (what users see), on the clean app.
  $ui = Start-Process (Resolve-Path $Setup).Path -PassThru; Start-Sleep 8; Shot 'setup-ready.png'
  Check (-not $ui.HasExited) 'окно установщика открывается'
  Stop-Process -Id $ui.Id -Force -ErrorAction SilentlyContinue; Start-Sleep 2

  # 3. Enable and start.
  $r = $P::Enable($asar, $exe, $payload, $true)
  Check ($r -eq 'enabled' -and $P::TogglePayloadMatches($asar, $exe, $payload)) 'мод включён, файлы мода проверены' $r
  $proc = Start-Process $exe -ArgumentList '--remote-debugging-port=9222' -WorkingDirectory $app -PassThru
  Start-Sleep 30
  Check (-not $proc.HasExited) 'Яндекс Музыка с модом запустилась и работает' $(if ($proc.HasExited) { "exit $($proc.ExitCode)" } else { "pid $($proc.Id)" })
  Shot 'desktop-after-start.png'
  $log = Get-ChildItem $env:APPDATA, $env:LOCALAPPDATA -Recurse -Filter loader.log -ErrorAction SilentlyContinue | Where-Object { $_.DirectoryName -like '*ymuc*' } | Select-Object -First 1
  $logText = if ($log) { Get-Content $log.FullName -Raw } else { '' }
  if ($log) { Copy-Item $log.FullName (Join-Path $Out 'loader.log') }
  Check ($logText -match 'mount-ready') 'журнал мода: mount-ready' (($logText -split "`n" | Select-Object -Last 8) -join ' | ')
  node tools/e2e/cdp.mjs 9222 $Out
  Check ($LASTEXITCODE -eq 0) 'DevTools: панель мода, шестерёнка, окно настроек' "exit $LASTEXITCODE"
  Shot 'desktop-panel.png'

  # 4. Update from another enabled payload (same path as the in-app updater).
  Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue; Get-Process | Where-Object { $_.Path -eq $exe } | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep 4
  $older = Join-Path $env:RUNNER_TEMP 'ymuc-older'; Remove-Item $older -Recurse -Force -ErrorAction SilentlyContinue
  Copy-Item $payload $older -Recurse; Set-Content (Join-Path $older 'ymuc-version.json') '{"version":"0.0.1"}' -NoNewline
  Check ($P::Disable($asar, $exe) -match '^ready') 'отключение перед проверкой обновления'
  Check ($P::Enable($asar, $exe, $older, $true) -eq 'enabled') 'включена «старая» версия мода'
  Check ($P::ToggleUpdateAvailable($asar, $exe, $payload)) 'установщик предлагает «Обновить мод»'
  Check ($P::Update($asar, $exe, $payload, $true) -eq 'enabled' -and $P::TogglePayloadMatches($asar, $exe, $payload)) 'обновление мода прошло'

  # 5. Restore the originals.
  $d = $P::Disable($asar, $exe)
  Check ($d -match '^ready' -and (Sha $asar) -eq $origAsar -and (Sha $exe) -eq $origExe) 'отключение вернуло оригинальные файлы байт в байт' $d

  # 6. Launcher: Yandex Music updates itself over the mod (a real, different vendor build is
  #    installed by its own NSIS installer), then the «Яндекс Музыка UnCensored» shortcut runs.
  $L = $asm.GetType('YmucSetup.LauncherInstall', $true)
  $NS = [Reflection.BindingFlags]'NonPublic,Static'
  $L.GetMethod('Install', $NS).Invoke($null, @($true))
  $launcherExe = $L.GetProperty('LauncherExe', $NS).GetValue($null)
  $startLnk = $L.GetProperty('StartMenuShortcut', $NS).GetValue($null)
  $deskLnk = $L.GetProperty('DesktopShortcut', $NS).GetValue($null)
  Check ((Test-Path $launcherExe) -and (Sha $launcherExe) -eq (Sha (Resolve-Path $Setup).Path)) 'запускатель скопирован в %LOCALAPPDATA%\YMUC' $launcherExe
  Check ((Test-Path $startLnk) -and (Test-Path $deskLnk)) 'ярлыки «Яндекс Музыка UnCensored»: меню Пуск и рабочий стол'
  $lnk = (New-Object -ComObject Shell.Application).Namespace((Split-Path $startLnk)).ParseName((Split-Path $startLnk -Leaf)).GetLink
  Check ($lnk.Path -eq $launcherExe -and $lnk.Arguments -eq '--launch') 'ярлык ведёт на запускатель' "$($lnk.Path) $($lnk.Arguments) / $(Split-Path $startLnk -Leaf)"
  Check ($P::Enable($asar, $exe, $payload, $true) -eq 'enabled') 'мод снова включён перед обновлением приложения'
  $prevInst = Get-YandexInstaller $prevVer $h
  # Keep the mod's rollback files: some updaters replace only the changed files and leave them,
  # which is the case AdoptVendorUpdate exists for. They are put back after the vendor install.
  $side = Join-Path $env:RUNNER_TEMP 'ymuc-sidecars'; Remove-Item $side -Recurse -Force -ErrorAction SilentlyContinue; New-Item -ItemType Directory $side | Out-Null
  Get-ChildItem $app, (Split-Path $asar) -File | Where-Object { $_.Name -like '*.ymuc-toggle.*' } | ForEach-Object { Copy-Item $_.FullName (Join-Path $side ((Split-Path $_.DirectoryName -Leaf) + '__' + $_.Name)) }
  $vendor = Start-Process $prevInst -ArgumentList '/S' -PassThru; $vendor.WaitForExit(600000) | Out-Null
  Start-Sleep 8; Stop-Music; Start-Sleep 3
  $exe = Get-ChildItem $app -Filter *.exe | Where-Object { $_.Name -notmatch 'Uninstall|Update|elevate' } | Sort-Object Length -Descending | Select-Object -First 1 -ExpandProperty FullName
  $after = $P::ToggleStatus($asar, $exe); $why = $P::ToggleDiagnose($asar, $exe)
  Write-Host "vendor install left: $after / $why"
  if ($after -like 'ready*') {
    Get-ChildItem $side -File | ForEach-Object { $parts = $_.Name -split '__', 2; $dir = if ($parts[0] -eq 'resources') { Split-Path $asar } else { $app }; Copy-Item $_.FullName (Join-Path $dir $parts[1]) }
    $after = $P::ToggleStatus($asar, $exe); $why = $P::ToggleDiagnose($asar, $exe)
  }
  Check ($why -like 'TOGGLE_LIVE_CHANGED*') 'новая версия приложения со старыми резервными копиями: «Яндекс Музыка обновилась»' "$after / $why"
  Check ((Sha $asar) -ne $origAsar -or (Sha $exe) -ne $origExe) "поверх мода установлена другая сборка Яндекс Музыки ($prevVer)" "$after / $why"
  $ui = Start-Process (Resolve-Path $Setup).Path -PassThru; Start-Sleep 8; Shot 'setup-after-app-update.png'
  Stop-Process -Id $ui.Id -Force -ErrorAction SilentlyContinue; Start-Sleep 2
  $lp = Start-Process $launcherExe -ArgumentList '--launch', '--', '--remote-debugging-port=9222' -PassThru
  $exited = $lp.WaitForExit(240000)
  if (-not $exited) { Shot 'launcher-stuck.png'; Stop-Process -Id $lp.Id -Force -ErrorAction SilentlyContinue }
  Check $exited 'запускатель отработал без вопросов и закрылся' $(if ($exited) { "exit $($lp.ExitCode)" } else { 'timeout' })
  Check ($P::ToggleStatus($asar, $exe) -eq 'enabled' -and $P::TogglePayloadMatches($asar, $exe, $payload)) 'после обновления приложения мод включён снова' "$($P::ToggleStatus($asar, $exe)) / $($P::ToggleDiagnose($asar, $exe))"
  $stale = Join-Path (Split-Path $launcherExe) 'stale'
  $kept = @(Get-ChildItem $stale -Recurse -File -ErrorAction SilentlyContinue).Count
  Write-Host "archived stale rollback files: $kept"
  if ($why -like 'TOGGLE_LIVE_CHANGED*') { Check ($kept -ge 2) 'резервные копии прошлой версии перенесены в архив, не удалены' "$kept" }
  Start-Sleep 30
  Check ([bool](Get-Process | Where-Object { $_.Path -eq $exe })) 'запускатель открыл Яндекс Музыку'
  node tools/e2e/cdp.mjs 9222 $Out launcher
  Check ($LASTEXITCODE -eq 0) 'DevTools после запуска ярлыком: панель мода работает' "exit $LASTEXITCODE"
  Shot 'desktop-launcher.png'
  Stop-Music; Start-Sleep 4
  $d = $P::Disable($asar, $exe)
  $L.GetMethod('Uninstall', $NS).Invoke($null, @())
  Check ($d -match '^ready' -and -not (Test-Path $startLnk) -and -not (Test-Path $deskLnk)) 'отключение мода убирает ярлыки запускателя' $d
} catch {
  $inner = $_.Exception; $chain = ''; while ($inner) { $chain += "`n  -> " + $inner.GetType().FullName + ': ' + $inner.Message; if ($inner.StackTrace) { $chain += "`n" + $inner.StackTrace }; $inner = $inner.InnerException }
  Check $false 'сценарий без исключений' (($_ | Out-String) + $chain)
  Shot 'desktop-error.png'
}
$results | ConvertTo-Json | Set-Content (Join-Path $Out 'results.json') -Encoding UTF8
$failed = @($results | Where-Object { -not $_.ok }).Count
Write-Host "$($results.Count - $failed)/$($results.Count) passed"
if ($failed) { exit 1 }
