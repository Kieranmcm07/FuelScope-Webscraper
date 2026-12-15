@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0frontend" || exit /b 1
set "CI=true"
set "MISSING="
echo FuelScope - local development APK only
echo No device installation, publication or server update.
if exist "..\.tools\node-v22.23.5-win-x64\node.exe" set "PATH=%CD%\..\.tools\node-v22.23.5-win-x64;%PATH%"
node -e "process.exit(Number(process.versions.node.split('.')[0])<22?1:0)" >nul 2>&1
if errorlevel 1 (
  echo Missing Node 22 or newer. Install the free Node.js LTS.
  set "MISSING=1"
)
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo npm.cmd missing. Install Node.js with npm.
  set "MISSING=1"
)
set "JDK21="
if defined JAVA_HOME call :checkJdk "%JAVA_HOME%"
for %%P in ("%ProgramFiles%\Eclipse Adoptium" "%LOCALAPPDATA%\Programs\Eclipse Adoptium" "%ProgramFiles%\Java" "%ProgramFiles%\Microsoft" "%ProgramFiles%\Amazon Corretto" "%USERPROFILE%\.jdks" "%USERPROFILE%\.gradle\jdks") do (
  if not defined JDK21 for /d %%J in ("%%~P\*21*") do if not defined JDK21 call :checkJdk "%%~fJ"
)
if not defined JDK21 call :checkJdk "%ProgramFiles%\Android\Android Studio\jbr"
if not defined JDK21 for /f "delims=" %%J in ('where javac.exe 2^>nul') do if not defined JDK21 call :checkJdk "%%~dpJ.."
if defined JDK21 (
  set "JAVA_HOME=%JDK21%"
  set "PATH=%JDK21%\bin;%PATH%"
  echo Selected JDK 21: "%JDK21%"
) else (
  echo No compatible Java compiler found. Install a free JDK 21 or point JAVA_HOME at it.
  set "MISSING=1"
)
if not defined ANDROID_HOME set "ANDROID_HOME=%ANDROID_SDK_ROOT%"
if not defined ANDROID_HOME set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
if not exist "%ANDROID_HOME%\platforms\android-36\android.jar" (
  echo Missing Android SDK Platform 36. Select it in Android Studio SDK Manager.
  set "MISSING=1"
)
if not exist "%ANDROID_HOME%\build-tools\35.0.0\aapt2.exe" (
  echo Missing Android SDK Build-Tools 35.0.0. Enable Show Package Details in SDK Tools.
  set "MISSING=1"
)
if not exist "android\gradle\wrapper\gradle-wrapper.jar" (
  echo Gradle wrapper missing. Restore the complete reviewed Android checkout.
  set "MISSING=1"
)
if defined MISSING goto failed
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

:checkJdk
if not exist "%~f1\bin\java.exe" exit /b 0
if not exist "%~f1\bin\javac.exe" exit /b 0
"%~f1\bin\javac.exe" -version 2>&1 | findstr /r /b /c:"javac 21\." /c:"javac 21$" >nul
if not errorlevel 1 set "JDK21=%~f1"
exit /b 0
