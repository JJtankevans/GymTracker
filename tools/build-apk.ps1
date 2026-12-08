# Roda os testes do :shared, compila o APK de teste e copia para ..\APK com a versão no nome. Log em build\build-apk.log.
$ErrorActionPreference = 'Continue'
Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not (Test-Path build)) { New-Item -ItemType Directory build | Out-Null }
$log = "build\build-apk.log"
if (Test-Path $log) { Remove-Item $log }
.\gradlew.bat :shared:testDebugUnitTest :app:assembleDebug --console=plain *> $log
$ok = $LASTEXITCODE
if ($ok -eq 0) {
  $versao = (Select-String -Path app\build.gradle.kts -Pattern 'versionName\s*=\s*"([^"]+)"').Matches[0].Groups[1].Value
  if (-not (Test-Path ..\APK)) { New-Item -ItemType Directory ..\APK | Out-Null }
  Copy-Item app\build\outputs\apk\debug\app-debug.apk "..\APK\GymTracker-$versao-debug.apk" -Force
  "APK: ..\APK\GymTracker-$versao-debug.apk" | Add-Content $log
}
"FIM exit=$ok" | Add-Content $log
