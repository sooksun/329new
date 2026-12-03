# Claude.md — คู่มือและข้อกำหนดสำหรับ AI Assistant

## 1. บริบทโปรเจกต์
โปรเจกต์ `329new` คือเว็บแอปพลิเคชัน **ระบบติดตามโครงการกีฬา 329 ชาวจีนยูนนาน พญาไพรเกมส์ 2027** พัฒนาด้วย Next.js (App Router) + React + TypeScript + Tailwind CSS + Prisma ORM (SQLite / MySQL)

## 2. กฎการพัฒนา (Coding Standards)
- ใช้ TypeScript แบบ Strict และหลีกเลี่ยง `any`
- ฟังก์ชันคำนวณคะแนนและ Auto-Status ทั้งหมดต้องรวมศูนย์ไว้ที่ `src/lib/scoring.ts` เพื่อให้ Backend API และ Frontend ใช้สูตรเดียวกัน 100%
- การอัปเดต Subtask ต้อง Clamp ค่า `completedUnits` ให้อยู่ในช่วง `[0, targetUnits]` เสมอ
- ห้ามให้ Auto-Status ไปเปลี่ยนทับภารกิจที่อยู่ในสถานะ `VERIFIED` หรือ `CANCELLED`
- ภารกิจที่อยู่ในสถานะ `CANCELLED` ต้องถูกตัดออกจากตัวหารเมื่อคำนวณคะแนนระดับคณะ (`calculateCommitteeProgress`)
- UI ต้องรองรับการใช้งานบนมือถือ (Responsive) เพื่อให้ทีมเยาวชนกดอัปเดตจุดที่เสร็จและแนบรูปถ่ายจากหน้างานได้ง่าย

## 3. คำสั่งสำคัญ (Commands)
```bash
npm install               # ติดตั้ง dependencies
npx prisma db push        # สร้าง/อัปเดตตารางฐานข้อมูล
npm run db:seed           # นำเข้าข้อมูลตั้งต้น 4 คณะ 45 ภารกิจ
npm run dev               # รันเซิร์ฟเวอร์พัฒนา (http://localhost:3000)
npx tsc --noEmit          # ตรวจสอบ TypeScript
npm run build             # ทดสอบ Production Build
```

## 4. การสลับฐานข้อมูล SQLite ↔ MySQL (Laragon)
- ค่าเริ่มต้นใช้ SQLite (`DATABASE_URL="file:./dev.db"`)
- หากต้องการใช้ MySQL บน Laragon ให้สร้างฐานข้อมูลชื่อ `sports329` แล้วเปลี่ยน `provider = "mysql"` ใน `prisma/schema.prisma` และแก้ `DATABASE_URL="mysql://root:@localhost:3306/sports329"` ใน `.env` จากนั้นรัน `npx prisma db push && npm run db:seed`

## 5. Reference Docs
อ่านไฟล์ต่อไปนี้ก่อนเริ่มแก้ไขโค้ดเสมอ:
- `docs/PRD.md` — ความต้องการระบบและสูตรคำนวณ
- `docs/Structure.md` — โครงสร้างโฟลเดอร์และ Database Schema
- `docs/Tasks.md` — รายการภารกิจทั้ง 45 งานและ Backlog การพัฒนา
- `docs/Plan.md` — แผนการพัฒนาทีละเฟส
