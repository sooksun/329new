<#
.SYNOPSIS
  สคริปต์อัปโหลดและติดตั้งโปรเจกต์ 329new จากเครื่อง Windows ขึ้นเซิร์ฟเวอร์ cnppai.com
.EXAMPLE
  .\deploy\deploy-to-cnppai.ps1 -SshUser root
  .\deploy\deploy-to-cnppai.ps1 -SshUser root -SshPort 22 -Mode docker
#>

param(
  [string]$ServerHost = "cnppai.com",
  [string]$SshUser = "root",
  [int]$SshPort = 22,
  [string]$RemoteDir = "/DATA/AppData/www/329new",
  [ValidateSet("pm2", "docker", "upload-only")]
  [string]$Mode = "pm2"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ArchivePath = Join-Path $env:TEMP "329new-deploy.tar.gz"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " Deploy 329new -> $SshUser@$ServerHost`:$RemoteDir ($Mode)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

# 1. แพ็กไฟล์โปรเจกต์ (ไม่รวม node_modules, .next, .env และไฟล์ชั่วคราว)
Write-Host "[1/4] กำลังแพ็กไฟล์โปรเจกต์..." -ForegroundColor Yellow
if (Test-Path $ArchivePath) { Remove-Item $ArchivePath -Force }

Push-Location $ProjectRoot
try {
  tar -czf $ArchivePath `
    --exclude="node_modules" `
    --exclude=".next" `
    --exclude=".git" `
    --exclude=".env" `
    --exclude="prisma/dev.db" `
    --exclude="prisma/dev.db-journal" `
    --exclude="public/uploads/*" `
    --exclude="docs/*.zip" `
    --exclude="docs/*.docx" `
    .
} finally {
  Pop-Location
}

$SizeMB = [Math]::Round((Get-Item $ArchivePath).Length / 1MB, 2)
Write-Host "      แพ็กไฟล์สำเร็จ: $ArchivePath ($SizeMB MB)" -ForegroundColor Green

# 2. สร้างโฟลเดอร์ปลายทางบนเซิร์ฟเวอร์
Write-Host "[2/4] เตรียมโฟลเดอร์ $RemoteDir บนเซิร์ฟเวอร์..." -ForegroundColor Yellow
ssh -p $SshPort "$SshUser@$ServerHost" "mkdir -p '$RemoteDir/public/uploads'"

# 3. อัปโหลดไฟล์ขึ้นเซิร์ฟเวอร์ด้วย SCP
Write-Host "[3/4] กำลังอัปโหลดไฟล์ไปยัง $ServerHost..." -ForegroundColor Yellow
scp -P $SshPort $ArchivePath "$SshUser@$ServerHost`:/tmp/329new-deploy.tar.gz"

# 4. แตกไฟล์และรันสคริปต์ติดตั้งบนเซิร์ฟเวอร์
Write-Host "[4/4] แตกไฟล์บนเซิร์ฟเวอร์..." -ForegroundColor Yellow
$RemoteCmd = @"
set -e
tar -xzf /tmp/329new-deploy.tar.gz -C '$RemoteDir'
rm -f /tmp/329new-deploy.tar.gz
chmod +x '$RemoteDir/deploy/install-server.sh'
sed -i 's/\r$//' '$RemoteDir/deploy/install-server.sh'
"@

if ($Mode -ne "upload-only") {
  $RemoteCmd += "`ncd '$RemoteDir' && ./deploy/install-server.sh $Mode"
}

ssh -p $SshPort "$SshUser@$ServerHost" $RemoteCmd

Remove-Item $ArchivePath -Force -ErrorAction SilentlyContinue
Write-Host "เสร็จสิ้นการ Deploy ไปยัง $ServerHost:$RemoteDir" -ForegroundColor Green
