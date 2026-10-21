@echo off
setlocal
cd /d "%~dp0"
if not exist "%~dp0node_modules\expo\bin\cli" (
  echo Dependencies are missing. Install Node.js 24 LTS, then run npm ci in this folder.
  pause
  exit /b 1
)
set "ELSEWHERE_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%ELSEWHERE_NODE%" set "ELSEWHERE_NODE=node"
set "EXPO_NO_TELEMETRY=1"
set "ELSEWHERE_CACHE=%~dp0.expo-local-state"
if exist "%~dp0..\..\work\package-cache\" set "ELSEWHERE_CACHE=%~dp0..\..\work\expo-state"
set "__UNSAFE_EXPO_HOME_DIRECTORY=%ELSEWHERE_CACHE%"
set "TEMP=%ELSEWHERE_CACHE%\temp"
if exist "%~dp0..\..\work\package-cache\" set "TEMP=%~dp0..\..\work\build-temp"
if not exist "%TEMP%" mkdir "%TEMP%"
set "TMP=%TEMP%"
"%ELSEWHERE_NODE%" "%~dp0node_modules\expo\bin\cli" start %*
if errorlevel 1 pause
