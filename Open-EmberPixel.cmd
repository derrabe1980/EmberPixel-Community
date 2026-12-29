@echo off
setlocal
set "EMBERPIXEL_DIR=%~dp0"
powershell.exe -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference = 'Stop'; try { $dir = $env:EMBERPIXEL_DIR; $apps = @(Get-ChildItem -LiteralPath $dir -Filter 'EmberPixel-*.html' -File); if ($apps.Count -eq 0) { $apps = @(Get-Item -LiteralPath (Join-Path $dir 'index.html')) }; if ($apps.Count -ne 1) { throw 'Keep only one EmberPixel HTML file beside this launcher.' }; $choice = 'HKCU:\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice'; $id = (Get-ItemProperty -LiteralPath $choice -Name ProgId).ProgId; if (-not $id) { throw 'No default HTTPS browser is registered.' }; $key = Get-Item -LiteralPath ('Registry::HKEY_CLASSES_ROOT\' + $id + '\shell\open\command'); $command = [Environment]::ExpandEnvironmentVariables([string]$key.GetValue('')); $match = [regex]::Match($command, '^\s*(?:\x22([^\x22]+)\x22|(.+?\.exe)(?:\s|$))', 'IgnoreCase'); if (-not $match.Success) { throw 'The default browser command could not be resolved.' }; $browser = if ($match.Groups[1].Success) { $match.Groups[1].Value } else { $match.Groups[2].Value }; if (-not (Test-Path -LiteralPath $browser -PathType Leaf)) { throw 'The default browser executable was not found.' }; $uri = ([Uri]::new($apps[0].FullName)).AbsoluteUri; Start-Process -FilePath $browser -ArgumentList $uri } catch { [Console]::Error.WriteLine($_.Exception.Message); [Console]::Error.WriteLine('Check Windows Settings > Apps > Default apps, then try again. You can also open the HTML manually in your preferred browser.'); exit 1 }"
if errorlevel 1 (
  pause
  exit /b 1
)
exit /b 0
