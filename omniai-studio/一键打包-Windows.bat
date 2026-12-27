@echo off
chcp 65001 >nul
echo ===================================================
echo   OmniAI Studio - Windows 安装包 (.exe) 一键构建
echo ===================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 18+ LTS：https://nodejs.org/
  pause
  exit /b 1
)

echo [1/2] 正在安装项目依赖（首次可能需要 1-3 分钟）...
call npm install
if %errorlevel% neq 0 (
  echo [错误] 依赖安装失败，请检查网络或配置 npm 镜像源。
  pause
  exit /b 1
)

echo [2/2] 正在构建 Windows 安装程序 (.exe) 与绿色版...
call npm run dist:win
if %errorlevel% neq 0 (
  echo [错误] 打包失败，请查看上方报错信息。
  pause
  exit /b 1
)

echo.
echo [完成] 安装包已生成在 release 目录中！
explorer release
pause
