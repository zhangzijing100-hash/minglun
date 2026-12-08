@echo off
chcp 65001 >nul
setlocal
title 栀子花 · 真机预览
cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 (
  echo [x] 没找到 Node.js。先装一个：https://nodejs.org/
  pause
  exit /b 1
)

if not exist "minglun-mobile\dist\index.html" (
  echo [1/2] 第一次用，先构建 App，大概十几秒...
  pushd minglun-mobile
  call npm run build
  popd
  if not exist "minglun-mobile\dist\index.html" (
    echo.
    echo [x] 构建失败。先在 minglun-mobile 里跑一次 npm install 再试。
    pause
    exit /b 1
  )
)

echo [2/2] 启动本地服务器，浏览器会自动打开真机预览...
echo.
node design-studio\serve.mjs --open
echo.
echo 服务器已结束。
pause
