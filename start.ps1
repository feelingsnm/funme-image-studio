#Requires -Version 5.1
<#
  Funme Image Studio v2 · 一键启动前后端
  --------------------------------------------------
  后端:FastAPI (uvicorn)  -> http://localhost:8001
  前端:Next.js  (dev)     -> http://localhost:3001

  用法:
    双击  start.cmd        (推荐,自动绕过执行策略)
    或    .\start.ps1      (在 PowerShell 里运行)

  两个服务各自开一个新窗口运行,关掉对应窗口即停止该服务。
#>

$ErrorActionPreference = "Stop"
$root     = $PSScriptRoot
$backend  = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"
$py       = Join-Path $backend ".venv\Scripts\python.exe"
$nodeMods = Join-Path $frontend "node_modules"

Write-Host ""
Write-Host "==================================================" -ForegroundColor DarkYellow
Write-Host "  Funme Image Studio v2 - starting..." -ForegroundColor Yellow
Write-Host "==================================================" -ForegroundColor DarkYellow

# --- 校验后端虚拟环境 ---
if (-not (Test-Path $py)) {
    Write-Host "[X] backend venv not found: $py" -ForegroundColor Red
    Write-Host "    先在 backend/ 建虚拟环境并装依赖:" -ForegroundColor Red
    Write-Host "      cd backend" -ForegroundColor Gray
    Write-Host "      python -m venv .venv" -ForegroundColor Gray
    Write-Host "      .\.venv\Scripts\python.exe -m pip install -r requirements.txt" -ForegroundColor Gray
    exit 1
}

# --- 校验后端 .env ---
if (-not (Test-Path (Join-Path $backend ".env"))) {
    Write-Host "[!] backend/.env 不存在,出图会因缺 OPENAI_API_KEY 失败。" -ForegroundColor Yellow
    Write-Host "    可从 backend/.env.example 复制一份并填 key。" -ForegroundColor Yellow
}

# --- 校验前端依赖(没装就装) ---
if (-not (Test-Path $nodeMods)) {
    Write-Host "[!] 前端依赖未安装,正在 npm install ..." -ForegroundColor Yellow
    Push-Location $frontend
    npm install
    Pop-Location
}

# --- 起后端(新窗口) ---
Write-Host "[1/2] 启动后端 FastAPI (uvicorn) :8001 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit", "-Command",
    "Set-Location '$backend'; & '$py' -m uvicorn app.main:app --reload --port 8001"
)

# --- 起前端(新窗口) ---
Write-Host "[2/2] 启动前端 Next.js (dev) :3001 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit", "-Command",
    "Set-Location '$frontend'; npm run dev"
)

Start-Sleep -Seconds 2
Write-Host ""
Write-Host "==================================================" -ForegroundColor Green
Write-Host "  前端(在浏览器打开这个):  http://localhost:3001" -ForegroundColor Green
Write-Host "  后端 API:                  http://localhost:8001" -ForegroundColor DarkGreen
Write-Host "  健康检查:                  http://localhost:8001/health" -ForegroundColor DarkGreen
Write-Host "==================================================" -ForegroundColor Green
Write-Host "  前端首次编译要等十几秒,稍候刷新即可。" -ForegroundColor Gray
Write-Host "  两个服务在各自的新窗口运行,关窗口即停。" -ForegroundColor Gray
Write-Host ""
