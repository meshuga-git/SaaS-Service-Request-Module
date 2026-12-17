@echo off
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 20 or later is required.
  pause
  exit /b 1
)
node --test "%~dp0tests\kit.test.mjs"
set "RESULT=%ERRORLEVEL%"
pause
exit /b %RESULT%
