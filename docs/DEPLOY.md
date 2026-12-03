# คู่มือการติดตั้งระบบขึ้นเซิร์ฟเวอร์ `cnppai.com` (ผ่าน GitHub)

- **GitHub Repository:** `https://github.com/sooksun/329new.git`
- **Server:** `cnppai.com`
- **Path:** `/DATA/AppData/www/329new`

---

## ขั้นที่ 1: เตรียมฐานข้อมูล MySQL บนเซิร์ฟเวอร์ `cnppai.com`
สร้างฐานข้อมูล `329new` ใน MySQL บนเซิร์ฟเวอร์:
```sql
CREATE DATABASE IF NOT EXISTS `329new`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

---

## ขั้นที่ 2: รันคำสั่ง Clone & เตรียม `.env` บนเซิร์ฟเวอร์ (ทำครั้งแรก)
SSH เข้าไปที่ `cnppai.com` แล้วรันคำสั่งนี้:
```bash
mkdir -p /DATA/AppData/www
git clone https://github.com/sooksun/329new.git /DATA/AppData/www/329new
cd /DATA/AppData/www/329new
cp .env.production.example .env
nano .env
```
แก้ไข `DATABASE_URL` ให้ตรงกับ MySQL ของเซิร์ฟเวอร์:
```env
DATABASE_URL="mysql://root:รหัสผ่านMySQLจริง@127.0.0.1:3306/329new"
NODE_ENV="production"
PORT=3000
TZ="Asia/Bangkok"
```
*(หากใช้ Docker Compose และ MySQL อยู่บน Host ให้เปลี่ยน `127.0.0.1` เป็น `host.docker.internal`)*

---

## ขั้นที่ 3: สั่งรันสคริปต์ติดตั้งบนเซิร์ฟเวอร์ (เลือก 1 โหมด)

### โหมด A: Node.js + PM2
```bash
cd /DATA/AppData/www/329new
chmod +x deploy/*.sh
./deploy/server-deploy-from-git.sh pm2
```

### โหมด B: Docker Compose (CasaOS / `/DATA/AppData`)
```bash
cd /DATA/AppData/www/329new
chmod +x deploy/*.sh
./deploy/server-deploy-from-git.sh docker
```
*(หากติดตั้งครั้งแรกแบบ Docker และยังไม่ได้ seed ข้อมูล ให้รันเพิ่ม: `docker compose exec app npx tsx prisma/seed.ts`)*

---

## ขั้นที่ 4: ตั้งค่า Reverse Proxy ให้โดเมน `cnppai.com`
- **Nginx Proxy Manager / Cloudflare Tunnel**: ชี้มาที่ `http://127.0.0.1:3000`
- **Nginx โดยตรง**: ใช้ไฟล์ [nginx-329new.conf](file:///D:/laragon/www/329new/deploy/nginx-329new.conf) แล้วรัน `nginx -t && systemctl reload nginx`

---

## การอัปเดตครั้งถัดไป (Pull จาก GitHub & Redeploy)
เมื่อมีโค้ดใหม่บน GitHub ให้รันคำสั่งเดียวบนเซิร์ฟเวอร์:
```bash
cd /DATA/AppData/www/329new && ./deploy/server-deploy-from-git.sh pm2
# หรือสำหรับ Docker:
cd /DATA/AppData/www/329new && ./deploy/server-deploy-from-git.sh docker
```
*(ไฟล์ `.env` และรูปภาพหลักฐานใน `/DATA/AppData/www/329new/public/uploads` จะไม่ถูกทับ)*

---

## คำสั่งดูแลระบบและทดสอบบนเซิร์ฟเวอร์ (`cnppai.com`)

### โหมด PM2
```bash
pm2 status sports-329new          # ดูสถานะการทำงาน
pm2 logs sports-329new --lines 50 # ดู Log ล่าสุด
pm2 restart sports-329new         # รีสตาร์ตระบบ
pm2 stop sports-329new            # หยุดระบบ
```

### โหมด Docker Compose
```bash
cd /DATA/AppData/www/329new
docker compose ps                 # ดูสถานะ Container
docker compose logs -f --tail=50  # ดู Log แบบเรียลไทม์
docker compose restart app        # รีสตาร์ตระบบ
docker compose down               # หยุดและปิด Container
```

### ทดสอบ API และฐานข้อมูล MySQL
```bash
curl -s http://127.0.0.1:3000/api/tasks | head -c 300
echo ""
```
