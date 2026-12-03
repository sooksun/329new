# Agents.md — แนวทางการแบ่งบทบาท AI Agents ในการพัฒนาโปรเจกต์

เอกสารนี้ใช้สำหรับจัดการการทำงานร่วมกันระหว่าง AI Agent หลายบทบาท (หรือการสลับโหมดทำงานใน Claude Code / Cursor / Multi-Agent Pipeline) สำหรับโปรเจกต์ `329new`

## 1. Architect & Spec Agent
**ขอบเขตหน้าที่:**
- ดูแลความสอดคล้องของ `PRD.md`, `Structure.md`, และ `prisma/schema.prisma`
- ตรวจสอบสูตรคำนวณค่าน้ำหนัก 3 ระดับ (Subtask → Task → Committee → Project)
- ทบทวนสัญญา API (API Contracts) ระหว่าง Frontend และ Backend

**ข้อห้าม:** ไม่แก้ไข CSS/UI โดยตรง ให้เน้นที่ Type definitions และ Schema

## 2. Database & Backend Agent
**ขอบเขตหน้าที่:**
- จัดการ `prisma/schema.prisma`, `prisma/seed.ts` (ข้อมูล 4 คณะ 45 ภารกิจครบถ้วน)
- พัฒนา `src/lib/scoring.ts` (Weighted Milestone Engine & Auto-Status Logic)
- พัฒนา Next.js API Route Handlers:
  - `GET/POST /api/tasks`
  - `GET/PATCH/DELETE /api/tasks/[id]`
  - `POST /api/upload` และ `DELETE /api/evidence/[id]` (จัดเก็บไฟล์ใน `public/uploads` พร้อมตรวจสอบขนาดและนามสกุลไฟล์)

**เกณฑ์ส่งมอบ (Definition of Done):**
- คำนวณคะแนนถูกต้อง 100% ทั้งกรณี Checklist และ Unit-based
- รองรับทั้ง SQLite และ MySQL โดยเปลี่ยนแค่ `provider` และ `DATABASE_URL`

## 3. Frontend & Kanban UI Agent
**ขอบเขตหน้าที่:**
- พัฒนาหน้า Dashboard (`DashboardSummary.tsx`) แสดงความคืบหน้า 4 คณะ + ภาพรวม
- พัฒนา Kanban Board (`KanbanBoard.tsx`) 5 คอลัมน์ รองรับ Drag & Drop และการกรองตามคณะทำงาน
- พัฒนา Task Detail Modal (`TaskDetailModal.tsx`) สำหรับ:
  - ติ๊ก Checkbox หรือกดปุ่ม `+` / `-` เพิ่มจำนวนจุดที่เสร็จ (เช่น 3/5 จุด)
  - อัปโหลดรูปภาพ/เอกสารยืนยันผลและแสดงพรีวิวทันที
  - แสดงประวัติการอัปเดตล่าสุด

**เกณฑ์ส่งมอบ (Definition of Done):**
- ใช้งานบนมือถือได้ดี (ทีมเยาวชนกดอัปเดตและถ่ายรูปแนบจากหน้างานได้สะดวก)
- อัปเดต UI ทันทีหลังปรับคะแนนหรือลากวางการ์ด

## 4. QA & Verification Agent
**ขอบเขตหน้าที่:**
- ทดสอบ Edge Cases:
  - อัปเดตงานย่อยจาก 0% → 40% (สถานะต้องเลื่อนเป็น `กำลังดำเนินการ` อัตโนมัติ)
  - อัปเดตงานย่อยครบ 100% (สถานะต้องเลื่อนเป็น `ดำเนินการเสร็จสิ้น` อัตโนมัติ)
  - ลากการ์ดไป `ยืนยันเสร็จสิ้นแล้ว` และ `ยกเลิกกิจกรรม`
  - เมื่อยกเลิก 1 กิจกรรม คะแนนรวมของคณะต้องปรับฐานตัวหารให้ครบ 100% ได้
  - อัปโหลดไฟล์รูปภาพและ PDF แล้วเปิดดูได้จริง
- ตรวจสอบ TypeScript (`npx tsc --noEmit`) และ Build (`npm run build`) ให้ผ่านโดยไม่มี Error
