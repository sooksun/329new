#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/DATA/AppData/www/329new"
cd "$APP_DIR"

echo "============================================================"
echo " ติดตั้งระบบติดตามโครงการกีฬา 329 พญาไพรเกมส์ 2027"
echo " Server: cnppai.com | Path: $APP_DIR"
echo "============================================================"

# 1. ตรวจสอบไฟล์ .env
if [ ! -f ".env" ]; then
  echo "[!] ไม่พบไฟล์ .env -> คัดลอกจาก .env.production.example"
  cp .env.production.example .env
  echo "[!] กรุณาแก้ไขไฟล์ $APP_DIR/.env เพื่อใส่ DATABASE_URL ของ MySQL ให้ถูกต้องก่อนรันสคริปต์นี้อีกครั้ง"
  exit 1
fi

# 2. สร้างโฟลเดอร์เก็บไฟล์หลักฐาน
mkdir -p "$APP_DIR/public/uploads"

# 3. เลือกโหมดติดตั้ง (docker หรือ pm2)
MODE="${1:-pm2}"

if [ "$MODE" = "docker" ]; then
  echo "[1/3] กำลัง Build และรัน Docker Compose..."
  docker compose up -d --build

  echo "[2/3] กำลังซิงก์โครงสร้างฐานข้อมูล MySQL (prisma db push)..."
  docker compose exec -T app npx prisma db push

  echo "[3/3] ตรวจสอบสถานะ Container..."
  docker compose ps
  echo "ติดตั้งแบบ Docker สำเร็จ! เข้าใช้งานได้ที่พอร์ตที่ตั้งค่าไว้ (ค่าเริ่มต้น 3000)"
  exit 0
fi

# โหมด Node.js + PM2
if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] ไม่พบ Node.js บนเซิร์ฟเวอร์ (แนะนำ Node.js 20+ หรือใช้โหมด ./deploy/install-server.sh docker)"
  exit 1
fi

echo "[1/5] ติดตั้ง npm packages..."
npm ci

echo "[2/5] สร้าง Prisma Client และซิงก์ฐานข้อมูล MySQL..."
npx prisma generate
npx prisma db push

echo "[3/5] นำเข้าข้อมูลตั้งต้น (4 คณะ 56 บุคลากร 45 ภารกิจ - ปลอดภัยไม่ทับความคืบหน้าเดิม)..."
npm run db:seed

echo "[4/5] Build Production Next.js..."
npm run build

echo "[5/5] รัน/รีโหลดบริการด้วย PM2..."
if command -v pm2 >/dev/null 2>&1; then
  if pm2 describe sports-329new >/dev/null 2>&1; then
    pm2 reload ecosystem.config.cjs --update-env
  else
    pm2 start ecosystem.config.cjs
  fi
  pm2 save
  pm2 status sports-329new
else
  echo "[!] ไม่พบ PM2 บนเซิร์ฟเวอร์ แนะนำติดตั้งด้วย: npm install -g pm2"
  echo "    จากนั้นรัน: pm2 start ecosystem.config.cjs && pm2 save"
fi

echo "============================================================"
echo " ติดตั้งเสร็จสมบูรณ์! (http://127.0.0.1:3000)"
echo "============================================================"
