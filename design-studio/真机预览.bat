@echo off
chcp 65001 >nul
setlocal
title Zhizihua Design Preview
cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 goto nonode

if exist "minglun-mobile\dist\index.html" goto run

:build
echo [1/2] Building the app for the first time...
pushd minglun-mobile
call npm run build
popd
if not exist "minglun-mobile\dist\index.html" goto buildfail

:run
echo [2/2] Starting local server, the browser will open automatically.
echo.
node design-studio\serve.mjs --open
echo.
echo Server stopped.
pause
exit /b 0

:nonode
echo [x] Node.js not found on PATH. Install it from https://nodejs.org/ then run this again.
pause
exit /b 1

:buildfail
echo [x] Build failed. Open a terminal in minglun-mobile, run "npm install", then try again.
pause
exit /b 1
