#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# สคริปต์ติดตั้งและอัปเดตจาก GitHub บนเซิร์ฟเวอร์ cnppai.com
# Repo: https://github.com/sooksun/329new.git
# Path: /DATA/AppData/www/329new
# วิธีใช้:
#   ./server-deploy-from-git.sh pm2      (โหมด Node.js + PM2)
#   ./server-deploy-from-git.sh docker   (โหมด Docker Compose)
# ============================================================

REPO_URL="https://github.com/sooksun/329new.git"
BRANCH="main"
APP_DIR="/DATA/AppData/www/329new"
MODE="${1:-pm2}"

echo "============================================================"
echo " Deploy 329new from GitHub -> $APP_DIR (mode: $MODE)"
echo "============================================================"

mkdir -p "$(dirname "$APP_DIR")"

if [ ! -d "$APP_DIR/.git" ]; then
  echo "[1/4] Cloning repository from $REPO_URL ..."
  git clone -b "$BRANCH" "$REPO_URL" "$APP_DIR"
else
  echo "[1/4] Pulling latest code from $REPO_URL ($BRANCH) ..."
  cd "$APP_DIR"
  git fetch origin "$BRANCH"
  git reset --hard "origin/$BRANCH"
fi

cd "$APP_DIR"
mkdir -p "$APP_DIR/public/uploads"
chmod +x deploy/install-server.sh deploy/server-deploy-from-git.sh

# ตรวจสอบไฟล์ .env
if [ ! -f "$APP_DIR/.env" ]; then
  echo "[2/4] ยังไม่มีไฟล์ .env -> สร้างจาก .env.production.example"
  cp .env.production.example .env
  echo ""
  echo ">>> กรุณาแก้ไขไฟล์ $APP_DIR/.env เพื่อใส่ DATABASE_URL ของ MySQL จริงก่อน:"
  echo "    nano $APP_DIR/.env"
  echo ">>> จากนั้นรันคำสั่งนี้อีกครั้ง:"
  echo "    cd $APP_DIR && ./deploy/server-deploy-from-git.sh $MODE"
  exit 0
fi

echo "[2/4] พบไฟล์ .env พร้อมใช้งานแล้ว"
echo "[3/4] เริ่มติดตั้งและ Build ระบบ (โหมด: $MODE)..."
./deploy/install-server.sh "$MODE"

echo "[4/4] เสร็จสมบูรณ์! ตรวจสอบบริการได้ที่ http://127.0.0.1:3290"
