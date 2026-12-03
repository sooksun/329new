# Structure.md — โครงสร้างโปรเจกต์และฐานข้อมูล

## 1. โครงสร้างโฟลเดอร์ (`D:\laragon\www\329new`)
```text
329new/
├── docs/                           # เอกสารโครงการและสเปกระบบ
│   ├── PRD.md                      # Product Requirements Document
│   ├── Claude.md                   # คู่มือสำหรับ AI Assistant
│   ├── Agents.md                   # บทบาท AI Agents
│   ├── Structure.md                # โครงสร้างโฟลเดอร์และฐานข้อมูล (ไฟล์นี้)
│   ├── Tasks.md                    # รายการภารกิจ 45 งาน & Dev Backlog
│   └── Plan.md                     # แผนการพัฒนาทีละระยะ
├── prisma/
│   ├── schema.prisma               # โครงสร้างฐานข้อมูล (SQLite / MySQL)
│   └── seed.ts                     # ข้อมูลตั้งต้น 4 คณะ 45 ภารกิจ
├── public/
│   └── uploads/                    # โฟลเดอร์เก็บไฟล์รูปภาพและเอกสารยืนยันผล
├── src/
│   ├── app/
│   │   ├── globals.css             # Tailwind CSS styles
│   │   ├── layout.tsx              # Root Layout (ฟอนต์ภาษาไทย Sarabun/Prompt)
│   │   ├── page.tsx                # หน้าหลัก (สลับมุมมอง Dashboard / Kanban)
│   │   └── api/
│   │       ├── tasks/
│   │       │   ├── route.ts        # GET รายการงานทั้งหมด + Summary, POST สร้างงาน
│   │       │   └── [id]/route.ts   # GET/PATCH/DELETE อัปเดตสถานะ/คะแนนงานย่อย
│   │       ├── upload/
│   │       │   └── route.ts        # POST อัปโหลดรูปภาพ/เอกสารยืนยันผล
│   │       └── evidence/
│   │           └── [id]/route.ts   # DELETE ลบไฟล์หลักฐาน
│   ├── components/
│   │   ├── DashboardSummary.tsx    # แดชบอร์ดสรุปคะแนน 4 คณะและภาพรวมโครงการ
│   │   ├── KanbanBoard.tsx         # คัมบังบอร์ด 5 คอลัมน์ (ลากวาง + เลื่อนอัตโนมัติ)
│   │   ├── TaskDetailModal.tsx     # หน้าต่างบันทึกคะแนนรายจุดและแนบหลักฐาน
│   │   └── AddTaskModal.tsx        # หน้าต่างเพิ่มภารกิจใหม่พร้อมขั้นตอนย่อย
│   └── lib/
│       ├── prisma.ts               # Prisma Client Singleton
│       └── scoring.ts              # ฟังก์ชันคำนวณคะแนนร้อยละและสถานะอัตโนมัติ
├── .env                            # DATABASE_URL
├── .env.example                    # ตัวอย่างการตั้งค่า SQLite / MySQL
├── package.json
└── tsconfig.json
```

## 2. โครงสร้างฐานข้อมูล (Database Schema)

### 2.1 `Committee` (คณะทำงานหลัก 4 คณะ)
| ฟิลด์ | ประเภท | คำอธิบาย |
|---|---|---|
| `id` | String (PK) | รหัสคณะ (เช่น `C1`, `C2`, `C3`, `C4`) |
| `name` | String | ชื่อคณะทำงาน |
| `weight` | Float | ค่าน้ำหนักต่อโครงการรวม (`20`, `40`, `25`, `15`) |
| `color` | String | รหัสสีประจำคณะสำหรับ Dashboard |

### 2.2 `Task` (ภารกิจหลัก 45 ภารกิจ)
| ฟิลด์ | ประเภท | คำอธิบาย |
|---|---|---|
| `id` | String (PK) | รหัสภารกิจ (เช่น `P0-01`, `P1-18`) |
| `committeeId` | String (FK) | เชื่อมโยงกับ `Committee.id` |
| `title` | String | ชื่อภารกิจ |
| `department` | String | ฝ่ายรับผิดชอบตามคำสั่งโรงเรียนบ้านพญาไพร |
| `weightInCommittee` | Float | น้ำหนักคะแนนภายในคณะ (รวมแต่ละคณะ = 100%) |
| `dueDate` | DateTime | วันที่ต้องเสร็จช้าที่สุด |
| `status` | String | `NOT_STARTED` / `IN_PROGRESS` / `COMPLETED` / `VERIFIED` / `CANCELLED` |
| `progress` | Float | คะแนนร้อยละปัจจุบันของภารกิจ (0 – 100) |

### 2.3 `Subtask` (ขั้นตอนย่อย / หน่วยนับคะแนน)
| ฟิลด์ | ประเภท | คำอธิบาย |
|---|---|---|
| `id` | String (PK) | CUID |
| `taskId` | String (FK) | เชื่อมโยงกับ `Task.id` |
| `title` | String | ชื่อขั้นตอน (เช่น "สร้างห้องน้ำสำรอง 5 จุด") |
| `weight` | Float | ค่าน้ำหนักในภารกิจ (รวมแต่ละภารกิจ = 100%) |
| `isUnitBased` | Boolean | `true` = นับเป็นจำนวนหน่วย, `false` = ติ๊กถูกเสร็จ/ไม่เสร็จ |
| `targetUnits` | Int | เป้าหมายจำนวนหน่วย (ค่าเริ่มต้น = 1) |
| `completedUnits` | Int | จำนวนหน่วยที่ทำเสร็จแล้ว |
| `unitLabel` | String | หน่วยนับ (เช่น "จุด", "สนาม", "วัน", "หมู่บ้าน") |

### 2.4 `Evidence` (หลักฐานยืนยันผลการทำงาน)
| ฟิลด์ | ประเภท | คำอธิบาย |
|---|---|---|
| `id` | String (PK) | CUID |
| `taskId` | String (FK) | เชื่อมโยงกับ `Task.id` |
| `fileName` | String | ชื่อไฟล์ต้นฉบับ |
| `fileUrl` | String | พาธไฟล์ใน `/uploads/...` |
| `fileType` | String | MIME type (`image/jpeg`, `application/pdf`, ฯลฯ) |
| `note` | String? | บันทึกเพิ่มเติมจากหน้างาน |
| `uploadedBy` | String | ชื่อผู้รายงาน (เช่น ทีมเยาวชน/กรรมการ) |
| `createdAt` | DateTime | วันเวลาที่อัปโหลด |

## 3. API Endpoints
- `GET /api/tasks` — ดึงข้อมูลคณะทำงานทั้งหมด ภารกิจ งานย่อย หลักฐาน พร้อมคำนวณสรุป Dashboard
- `POST /api/tasks` — เพิ่มภารกิจใหม่พร้อมงานย่อย
- `GET /api/tasks/[id]` — ดึงรายละเอียดภารกิจรายชิ้น
- `PATCH /api/tasks/[id]` — อัปเดตสถานะ (ลากวาง Kanban) หรืออัปเดต `completedUnits` ของงานย่อย (คำนวณ % และเลื่อนสถานะอัตโนมัติ)
- `DELETE /api/tasks/[id]` — ลบภารกิจ
- `POST /api/upload` — รับ `multipart/form-data` บันทึกไฟล์ลง `public/uploads/` และสร้างแถวในตาราง `Evidence`
- `DELETE /api/evidence/[id]` — ลบไฟล์หลักฐานออกจากฐานข้อมูลและดิสก์
