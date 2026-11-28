@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || goto :failed

node -e "const [major, minor] = process.versions.node.split('.').map(Number); process.exit(major > 22 || (major === 22 && minor >= 13) ? 0 : 1)" 2>nul
if errorlevel 1 (
    echo 请安装 Node.js 22.13.0 或更高版本后再启动。
    goto :failed
)

if not exist "node_modules\.bin\vite.cmd" (
    echo 正在安装项目依赖，请稍候……
    call npm.cmd ci || goto :failed
)

echo 正在打开训练页面。使用期间请保持此窗口打开，按 Ctrl+C 可停止服务。
call npm.cmd run dev -- --open
if errorlevel 1 goto :failed
exit /b 0

:failed
echo 启动失败，请查看上方提示。按任意键退出。
pause >nul
exit /b 1
