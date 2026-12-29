@echo off
setlocal
cd /d "%~dp0"
title Local JobAgent

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js 20+ is required. Download the LTS installer from https://nodejs.org/
  pause
  exit /b 1
)

for /f "tokens=1 delims=." %%v in ('node -p "process.versions.node"') do set NODE_MAJOR=%%v
if %NODE_MAJOR% LSS 20 (
  echo [ERROR] Node.js 20+ is required. Current version:
  node -v
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies with npm ci...
  call npm ci
  if errorlevel 1 (
    echo [ERROR] Dependency installation failed.
    pause
    exit /b 1
  )
)

echo.
echo Starting Local JobAgent...
echo Open http://127.0.0.1:4456 in your browser (press Ctrl+C to stop).
echo.
node scripts/cli.mjs %*
if errorlevel 1 pause
