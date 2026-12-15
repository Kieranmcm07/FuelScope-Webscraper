@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0frontend" || exit /b 1
set "CI=true"
set "MISSING="
echo FuelScope - local development APK only
echo No device installation, publication or server update.
call "..\scripts\android-tools.bat"
if errorlevel 1 goto failed
if /i "%~1"=="--check" (
  echo Toolchain checks passed. No build requested.
  popd
  exit /b 0
)
echo Building may download locked npm packages, Gradle and Android libraries.
echo Android will create a local debug key on first build.
choice /c YN /n /m "Build the debug APK on this PC? [Y/N] "
if errorlevel 2 goto cancelled
if not exist node_modules\.bin\cap.cmd (
  call npm.cmd ci --no-audit --no-fund
  if errorlevel 1 goto failed
)
echo [1/3] Building bundled FuelScope assets...
call npm.cmd run build:android
if errorlevel 1 goto failed
echo [2/3] Synchronising Android plugins and local assets...
call npm.cmd run sync:android
if errorlevel 1 goto failed
echo [3/3] Building debug APK...
pushd android || goto failed
call gradlew.bat --no-daemon assembleDebug
set "RESULT=%ERRORLEVEL%"
popd
if not "%RESULT%"=="0" goto failed
if not exist "android\app\build\outputs\apk\debug\app-debug.apk" goto failed
echo APK built successfully.
echo "%CD%\android\app\build\outputs\apk\debug\app-debug.apk"
popd
pause
exit /b 0
:failed
echo Build stopped. See docs\ANDROID.md. Do not use an old APK as this build.
popd
if /i not "%~1"=="--check" pause
exit /b 1
:cancelled
echo Cancelled.
popd
exit /b 1
