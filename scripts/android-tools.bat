@rem Shared build environment. Called from frontend inside launcher setlocal.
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
if defined MISSING exit /b 1
exit /b 0
:checkJdk
if not exist "%~f1\bin\java.exe" exit /b 0
if not exist "%~f1\bin\javac.exe" exit /b 0
"%~f1\bin\javac.exe" -version 2>&1 | findstr /r /b /c:"javac 21\." /c:"javac 21$" >nul
if not errorlevel 1 set "JDK21=%~f1"
exit /b 0
