@echo off
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 20 or later is required. Install it from https://nodejs.org/ and reopen this window.
  pause
  exit /b 1
)
node "%~dp0install.mjs"
set "RESULT=%ERRORLEVEL%"
echo.
pause
exit /b %RESULT%
