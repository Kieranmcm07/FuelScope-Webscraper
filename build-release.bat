@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0frontend" || exit /b 1
set "CI=true"
set "MISSING="
call "..\scripts\android-tools.bat"
if errorlevel 1 goto failed
set "SDK=%ANDROID_HOME%\build-tools\35.0.0"
if not exist "%SDK%\lib\apksigner.jar" goto failed
if not exist "%SDK%\aapt.exe" goto failed
set "CLASSES=%CD%\android\app\build\release-tools"
javac -encoding UTF-8 -d "%CLASSES%" "..\scripts\SignRelease.java" "android\app\src\main\java\uk\fuelscope\app\Release.java"
if errorlevel 1 goto failed
set "TOOL=uk.fuelscope.app.SignRelease"
if /i "%~1"=="--create-key" (
  java -cp "%CLASSES%" %TOOL% create
  if errorlevel 1 goto failed
  goto done
)
if /i "%~1"=="--verify" (
  java -cp "%CLASSES%" %TOOL% verify
  if errorlevel 1 goto failed
  goto done
)
java -cp "%CLASSES%" %TOOL% check
if errorlevel 1 goto failed
if /i "%~1"=="--check" goto done
if /i "%~1"=="--retry-sign" (
  java -cp "%CLASSES%" %TOOL% retry true
  if errorlevel 1 goto failed
  goto done
)
set "UPDATES=false"
if /i "%~1"=="--with-updates" (
  java -cp "%CLASSES%" %TOOL% approve
  if errorlevel 1 goto failed
  set "UPDATES=true"
) else if not "%~1"=="" (
  echo Usage: build-release.bat [--check ^| --create-key ^| --with-updates ^| --retry-sign ^| --verify]
  goto failed
) else (
  echo Manual-only build. For a production update channel use --with-updates.
)
if not exist "node_modules\.bin\cap.cmd" (
  echo Install the locked frontend dependencies with npm ci first.
  goto failed
)
call npm.cmd run build:android
if errorlevel 1 goto failed
call npm.cmd run sync:android
if errorlevel 1 goto failed
pushd android || goto failed
call gradlew.bat --no-daemon -PfuelScopeUpdates=%UPDATES% :app:assembleRelease
set "RESULT=%ERRORLEVEL%"
popd
if not "%RESULT%"=="0" goto failed
java -cp "%CLASSES%" %TOOL% sign %UPDATES%
if errorlevel 1 goto failed
:done
popd
exit /b 0
:failed
echo Release stopped. See docs\ANDROID.md. Never distribute an unsigned or old output.
popd
exit /b 1
