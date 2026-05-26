@echo off
REM Funme Image Studio v2 - 双击一键启动前后端
REM 绕过 PowerShell 执行策略,调用 start.ps1
powershell -ExecutionPolicy Bypass -NoProfile -File "%~dp0start.ps1"
pause
