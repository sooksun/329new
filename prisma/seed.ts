import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function hashSeedPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

const DEFAULT_TEAM_PASSWORD = process.env.DEFAULT_TEAM_PASSWORD || "3292027";
const ADMIN_IDS = new Set(["T01", "T02", "T04", "T05"]);
const HEAD_IDS = new Set([
  "T03", // ประธานฝ่ายพิธีการและประชาสัมพันธ์
  "T06", // ประธานฝ่ายบันทึกภาพและวิดีโอ
  "T07", // ประธานฝ่ายการเงิน
  "T08", // ประธานฝ่ายทะเบียนและสถิติ
  "T09", // ประธานฝ่ายสถานที่
  "T18", // ประธานฝ่ายปฏิคม
  "T19", // ประธานฝ่ายรางวัลและเกียรติบัตร
  "T24", // ประธานฝ่ายปฐมพยาบาล
  "T30", // หัวหน้าชุดรักษาความปลอดภัย (อปพร.)
]);

const PERSON_DEFAULT_DEPARTMENTS: Record<string, string> = {
  T01: "1. ฝ่ายอำนวยการ",
  T02: "1. ฝ่ายอำนวยการ",
  T03: "4. ฝ่ายพิธีการและประชาสัมพันธ์",
  T04: "2. ฝ่ายเลขานุการฯ / ฝ่ายดำเนินงาน",
  T05: "5. ฝ่ายจัดทำสูจิบัตร / 2. ฝ่ายเลขานุการฯ",
  T06: "12. ฝ่ายบันทึกภาพและวิดีโอ",
  T07: "9. ฝ่ายการเงิน",
  T08: "11. ฝ่ายทะเบียน สถิติ สรุปและรายงานผล",
  T09: "3. ฝ่ายสถานที่",
  T10: "4. ฝ่ายพิธีการและประชาสัมพันธ์",
  T11: "3. ฝ่ายสถานที่",
  T12: "3. ฝ่ายสถานที่ / 5. ฝ่ายสูจิบัตร",
  T13: "9. ฝ่ายการเงิน",
  T14: "4. ฝ่ายพิธีการและประชาสัมพันธ์",
  T15: "9. ฝ่ายการเงิน",
  T16: "8. ฝ่ายปฏิคม",
  T17: "6. ฝ่ายจัดทำเกียรติบัตรและของรางวัล",
  T18: "8. ฝ่ายปฏิคม",
  T19: "6. ฝ่ายจัดทำเกียรติบัตรและของรางวัล",
  T20: "12. ฝ่ายบันทึกภาพและวิดีโอ",
  T21: "3. ฝ่ายสถานที่",
  T22: "6. ฝ่ายจัดทำเกียรติบัตรและของรางวัล",
  T23: "3. ฝ่ายสถานที่ / 5. ฝ่ายสูจิบัตร",
  T24: "7. ฝ่ายปฐมพยาบาล",
  T25: "11. ฝ่ายทะเบียน สถิติ สรุปและรายงานผล",
  T26: "7. ฝ่ายปฐมพยาบาล",
  T27: "8. ฝ่ายปฏิคม",
  T28: "11. ฝ่ายทะเบียนฯ / 2. ฝ่ายเลขานุการฯ",
  T29: "7. ฝ่ายปฐมพยาบาล",
  T30: "10. ฝ่ายรักษาความปลอดภัย",
  V27: "4. ฝ่ายประชาสัมพันธ์",
  V28: "7. ฝ่ายปฐมพยาบาล",
  V29: "8. ฝ่ายปฏิคม",
};

interface SeedSubtask {
  title: string;
  weight: number;
  isUnitBased: boolean;
  targetUnits: number;
  unitLabel: string;
}

interface SeedTask {
  id: string;
  committeeId: string;
  title: string;
  department: string;
  weightInCommittee: number;
  dueDate: Date;
  subtasks: SeedSubtask[];
}

const committees = [
  { id: "C1", name: "คณะอำนวยการและการเงิน", weight: 20, color: "#1d4ed8" },
  { id: "C2", name: "คณะกีฬา สถานที่ และความปลอดภัย", weight: 40, color: "#0f766e" },
  { id: "C3", name: "คณะพิธีการ สวัสดิการ และประชาสัมพันธ์", weight: 25, color: "#b45309" },
  { id: "C4", name: "คณะเอกสารและติดตามงาน", weight: 15, color: "#7e22ce" },
];

const tasks: SeedTask[] = [
  // ============================================================
  // คณะที่ 1: คณะอำนวยการและการเงิน (8 ภารกิจ = 100%)
  // ============================================================
  {
    id: "P0-01",
    committeeId: "C1",
    title: "กำหนดขอบเขตการจัดงาน",
    department: "1. ฝ่ายอำนวยการ",
    weightInCommittee: 10,
    dueDate: new Date("2026-12-15"),
    subtasks: [
      { title: "กำหนดชื่อ วัตถุประสงค์ วันเวลา และสถานที่", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "งาน" },
      { title: "กำหนดจำนวนหมู่บ้าน/ทีม และรูปแบบงาน", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "งาน" },
      { title: "จัดทำ Concept Note และขออนุมัติ", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ฉบับ" },
    ],
  },
  {
    id: "P0-02",
    committeeId: "C1",
    title: "จัดโครงสร้างคณะกรรมการ",
    department: "1. ฝ่ายอำนวยการ",
    weightInCommittee: 10,
    dueDate: new Date("2026-12-15"),
    subtasks: [
      { title: "กำหนดคณะอำนวยการหลัก", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "จัดตั้ง 4 กลุ่มงานหลัก (กลุ่มละ 15%)", weight: 60, isUnitBased: true, targetUnits: 4, unitLabel: "กลุ่มงาน" },
      { title: "แต่งตั้งหัวหน้ากลุ่มงานครบ 4 คน", weight: 20, isUnitBased: true, targetUnits: 4, unitLabel: "คน" },
    ],
  },
  {
    id: "P0-03",
    committeeId: "C1",
    title: "กำหนดบทบาทหน้าที่แต่ละฝ่าย",
    department: "1. ฝ่ายอำนวยการ / 2. ฝ่ายดำเนินงาน",
    weightInCommittee: 10,
    dueDate: new Date("2026-12-22"),
    subtasks: [
      { title: "ระบุหัวหน้า ทีมงาน และขอบเขตภารกิจ", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ระบุงานส่งมอบ เดดไลน์ และช่องทางรายงาน", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "แบ่งงานส่วนกลางกับชุมชนและบันทึกเข้า MIS", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
  {
    id: "P0-04",
    committeeId: "C1",
    title: "จัดทำงบประมาณรวมทั้งโครงการ",
    department: "9. ฝ่ายการเงิน",
    weightInCommittee: 15,
    dueDate: new Date("2027-01-10"),
    subtasks: [
      { title: "ประมาณการรายจ่ายครบ 7 หมวด (หมวดละ 10%)", weight: 70, isUnitBased: true, targetUnits: 7, unitLabel: "หมวด" },
      { title: "ตั้งงบประมาณสำรองฉุกเฉิน 10–15%", weight: 15, isUnitBased: false, targetUnits: 1, unitLabel: "รายการ" },
      { title: "เปรียบเทียบยอดงบที่หาได้เพื่อตัดสินใจ", weight: 15, isUnitBased: false, targetUnits: 1, unitLabel: "ฉบับ" },
    ],
  },
  {
    id: "P0-05",
    committeeId: "C1",
    title: "กำหนดแหล่งงบประมาณ",
    department: "9. ฝ่ายการเงิน",
    weightInCommittee: 15,
    dueDate: new Date("2027-01-10"),
    subtasks: [
      { title: "สำรวจแหล่งทุน 3 กลุ่ม (ชุมชน/อปท./เอกชน แหล่งละ 15%)", weight: 45, isUnitBased: true, targetUnits: 3, unitLabel: "แหล่งทุน" },
      { title: "ออกแบบระบบบริจาค ทะเบียนรับเงิน และใบเสร็จ", weight: 35, isUnitBased: false, targetUnits: 1, unitLabel: "ระบบ" },
      { title: "สรุปยอดคาดการณ์งบประมาณรับ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ฉบับ" },
    ],
  },
  {
    id: "P0-10",
    committeeId: "C1",
    title: "ประชุมเตรียมการและประสานชุมชนเจ้าภาพ",
    department: "1. ฝ่ายอำนวยการ",
    weightInCommittee: 10,
    dueDate: new Date("2026-12-20"),
    subtasks: [
      { title: "เตรียมวาระการประชุมและเชิญ 4 หมู่บ้านเจ้าภาพ", weight: 20, isUnitBased: true, targetUnits: 4, unitLabel: "หมู่บ้าน" },
      { title: "ประชุมขอใช้สถานที่และชี้แจงชุมชน/โรงเรียน", weight: 50, isUnitBased: false, targetUnits: 1, unitLabel: "ครั้ง" },
      { title: "บันทึกมติที่ประชุมและแจ้งทุกฝ่าย", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ฉบับ" },
    ],
  },
  {
    id: "P1-17",
    committeeId: "C1",
    title: "ระดมทุนและจำหน่ายเสื้อที่ระลึก",
    department: "9. ฝ่ายการเงิน",
    weightInCommittee: 20,
    dueDate: new Date("2027-03-15"),
    subtasks: [
      { title: "วางแผน ออกแบบ และสั่งผลิตเสื้อที่ระลึก", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ล็อต" },
      { title: "จัดทำระบบขายเสื้อ รับบริจาคออนไลน์ และทีมรับบริจาค", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ระบบ" },
      { title: "เยี่ยมสวัสดีปีใหม่และขอรับการสนับสนุนใน/ต่างประเทศ", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
      { title: "สรุปยอดรายได้และบันทึกเข้าทะเบียนการเงิน", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ฉบับ" },
    ],
  },
  {
    id: "P3-02",
    committeeId: "C1",
    title: "ปิดงบประมาณโครงการ",
    department: "9. ฝ่ายการเงิน",
    weightInCommittee: 10,
    dueDate: new Date("2027-04-30"),
    subtasks: [
      { title: "รวบรวมรายรับ-รายจ่ายและตรวจสอบใบเสร็จ", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "เทียบแผนกับใช้จริง ตรวจงบเกิน และสรุปคงเหลือ", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ฉบับ" },
      { title: "จัดทำรายงานการเงินเสนอคณะกรรมการ", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ฉบับ" },
    ],
  },

  // ============================================================
  // คณะที่ 2: คณะกีฬา สถานที่ และความปลอดภัย (16 ภารกิจ = 100%)
  // ============================================================
  {
    id: "P0-06",
    committeeId: "C2",
    title: "ตรวจสอบพื้นที่จัดการแข่งขัน",
    department: "3. ฝ่ายสถานที่",
    weightInCommittee: 6,
    dueDate: new Date("2026-12-28"),
    subtasks: [
      { title: "สำรวจสนามแข่งขันครบ 4 กลุ่มสนาม (กลุ่มละ 10%)", weight: 40, isUnitBased: true, targetUnits: 4, unitLabel: "กลุ่มสนาม" },
      { title: "ตรวจพื้นสนาม ความปลอดภัย จุดเสี่ยง และถ่ายภาพ", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "สำรวจอาคารที่พัก ห้องน้ำ และระบบน้ำสำรอง", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
  {
    id: "P0-07",
    committeeId: "C2",
    title: "กำหนดผังพื้นที่จัดงาน",
    department: "3. ฝ่ายสถานที่",
    weightInCommittee: 6,
    dueDate: new Date("2027-01-20"),
    subtasks: [
      { title: "กำหนดจุดสำคัญ 9 จุด (พิธีเปิด ลงทะเบียน ที่พัก อาหาร ห้องน้ำ จอดรถ ฯลฯ จุดละ 8%)", weight: 72, isUnitBased: true, targetUnits: 9, unitLabel: "จุด" },
      { title: "จัดทำแผนผังพื้นที่ภาพรวมฉบับสมบูรณ์", weight: 28, isUnitBased: false, targetUnits: 1, unitLabel: "ผัง" },
    ],
  },
  {
    id: "P0-08",
    committeeId: "C2",
    title: "จัดทำแผนความปลอดภัย",
    department: "10. ฝ่ายรักษาความปลอดภัย",
    weightInCommittee: 5,
    dueDate: new Date("2027-02-15"),
    subtasks: [
      { title: "ประเมินความเสี่ยง 4 ด้าน (ด้านละ 10%)", weight: 40, isUnitBased: true, targetUnits: 4, unitLabel: "ด้าน" },
      { title: "กำหนดจุดควบคุมความปลอดภัยและจุดคัดกรอง", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "แผน" },
      { title: "ประสานตำรวจ อปพร. ผู้นำชุมชน และจัดทีมเวรยาม", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
  {
    id: "P0-09",
    committeeId: "C2",
    title: "จัดระบบปฐมพยาบาล",
    department: "7. ฝ่ายปฐมพยาบาล",
    weightInCommittee: 5,
    dueDate: new Date("2027-02-28"),
    subtasks: [
      { title: "ประสาน รพ.สต. และจัดทีมแพทย์/พยาบาลอาสา", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ทีม" },
      { title: "เตรียมชุดปฐมพยาบาลและรถฉุกเฉิน", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "กำหนดจุดปฐมพยาบาล เบอร์ฉุกเฉิน และแนวทางส่งต่อ", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "แผน" },
    ],
  },
  {
    id: "P1-01",
    committeeId: "C2",
    title: "กำหนดประเภทกีฬา",
    department: "2. ฝ่ายดำเนินงาน",
    weightInCommittee: 4,
    dueDate: new Date("2027-01-10"),
    subtasks: [
      { title: "สำรวจและกำหนดครบ 4 รุ่น (เยาวชน/ประชาชน/อาวุโส/พื้นบ้าน)", weight: 50, isUnitBased: true, targetUnits: 4, unitLabel: "รุ่น" },
      { title: "กำหนดจำนวนทีมแต่ละประเภทกีฬา", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ตาราง" },
      { title: "ตรวจความพร้อมสนามรองรับครบ 10 ชนิดกีฬา (กีฬาละ 3%)", weight: 30, isUnitBased: true, targetUnits: 10, unitLabel: "ชนิดกีฬา" },
    ],
  },
  {
    id: "P1-02",
    committeeId: "C2",
    title: "จัดทำระเบียบการแข่งขัน",
    department: "5. ฝ่ายสูจิบัตร / 2. ฝ่ายดำเนินงาน",
    weightInCommittee: 5,
    dueDate: new Date("2027-01-20"),
    subtasks: [
      { title: "กำหนดคุณสมบัติผู้เล่น จำนวนผู้เล่น และรูปแบบการแข่ง", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "หมวด" },
      { title: "กำหนดกติกา เกณฑ์แพ้ชนะ การประท้วง และบทลงโทษ", weight: 50, isUnitBased: false, targetUnits: 1, unitLabel: "หมวด" },
      { title: "เผยแพร่ระเบียบการให้ทุกทีมทราบ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ครั้ง" },
    ],
  },
  {
    id: "P1-03",
    committeeId: "C2",
    title: "ระบบลงทะเบียนทีมและนักกีฬา",
    department: "11. ฝ่ายทะเบียนและสถิติ",
    weightInCommittee: 7,
    dueDate: new Date("2027-02-28"),
    subtasks: [
      { title: "จัดทำแบบฟอร์มลงทะเบียนทีมและนักกีฬา", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ตรวจรายชื่อซ้ำ คุณสมบัติ และออกรหัสทีม", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
      { title: "จัดทำทะเบียนสรุปจำนวนและนำเข้า MIS", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ระบบ" },
    ],
  },
  {
    id: "P1-04",
    committeeId: "C2",
    title: "จัดตารางการแข่งขัน",
    department: "11. ฝ่ายทะเบียนและสถิติ",
    weightInCommittee: 7,
    dueDate: new Date("2027-03-15"),
    subtasks: [
      { title: "ประชุมผู้จัดการทีมและจับสลากแบ่งสาย", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ครั้ง" },
      { title: "จัดตารางแข่งรอบแรก รอบรองฯ และรอบชิงฯ", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ตรวจสอบเวลาไม่ชนและไม่แข่งซ้อน", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
      { title: "ประกาศตารางการแข่งขันให้ทุกทีม", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ครั้ง" },
    ],
  },
  {
    id: "P1-05",
    committeeId: "C2",
    title: "จัดหากรรมการตัดสิน",
    department: "13–22. กรรมการ 10 ชนิดกีฬา",
    weightInCommittee: 6,
    dueDate: new Date("2027-02-15"),
    subtasks: [
      { title: "ระบุจำนวนและประสานกรรมการครบ 10 ชนิดกีฬา (กีฬาละ 4%)", weight: 40, isUnitBased: true, targetUnits: 10, unitLabel: "ชนิดกีฬา" },
      { title: "กำหนดค่าตอบแทน ชี้แจงกติกา และจัดตารางเวร", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "เตรียมอุปกรณ์ตัดสินและจุดพักกรรมการ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
  {
    id: "P1-18",
    committeeId: "C2",
    title: "จัดที่พัก ห้องน้ำสำรอง และเส้นทางรองรับนักกีฬา",
    department: "3. ฝ่ายสถานที่",
    weightInCommittee: 10,
    dueDate: new Date("2027-02-28"),
    subtasks: [
      { title: "สำรวจจำนวนห้องน้ำเดิมและความต้องการที่พัก (4,000 คน)", weight: 10, isUnitBased: false, targetUnits: 1, unitLabel: "รายงาน" },
      { title: "คำนวณงบประมาณ ออกแบบ และกำหนดจุดก่อสร้าง", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "แบบแปลน" },
      { title: "ดำเนินการก่อสร้าง/ประกอบห้องน้ำสำรอง (จุดละ 10%)", weight: 50, isUnitBased: true, targetUnits: 5, unitLabel: "จุด" },
      { title: "ขนย้าย ติดตั้ง และตรวจความพร้อมใช้งาน (จุดละ 4%)", weight: 20, isUnitBased: true, targetUnits: 5, unitLabel: "จุด" },
    ],
  },
  {
    id: "P1-20",
    committeeId: "C2",
    title: "ประสานสัญญาณโทรศัพท์และปรับปรุงเส้นทาง",
    department: "3. ฝ่ายสถานที่ / 10. ฝ่าย รปภ.",
    weightInCommittee: 5,
    dueDate: new Date("2027-02-20"),
    subtasks: [
      { title: "ทำหนังสือประสาน AIS/True และทดสอบสัญญาณ", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "งาน" },
      { title: "สำรวจเคลียร์เส้นทางและทำหนังสือถึง อบต.เทอดไทย", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ฉบับ" },
      { title: "ติดตามการปรับปรุงถนนให้แล้วเสร็จตามกำหนด", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "เส้นทาง" },
    ],
  },
  {
    id: "P2-01",
    committeeId: "C2",
    title: "เตรียมเต็นท์ โต๊ะ เก้าอี้",
    department: "3. ฝ่ายสถานที่",
    weightInCommittee: 7,
    dueDate: new Date("2027-03-24"),
    subtasks: [
      { title: "สำรวจจำนวนและจัดทำผังจุดตั้งเต็นท์", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ผัง" },
      { title: "ประสานยืม/เช่าและตรวจสภาพอุปกรณ์", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ติดตั้งเต็นท์ โต๊ะ เก้าอี้ครบทุกจุด (จุดละ 3.5%)", weight: 35, isUnitBased: true, targetUnits: 10, unitLabel: "จุด" },
      { title: "จัดเตรียมทีมรื้อถอนหลังจบงาน", weight: 15, isUnitBased: false, targetUnits: 1, unitLabel: "ทีม" },
    ],
  },
  {
    id: "P2-02",
    committeeId: "C2",
    title: "ระบบไฟฟ้าและเครื่องเสียง",
    department: "3. ฝ่ายสถานที่",
    weightInCommittee: 7,
    dueDate: new Date("2027-03-24"),
    subtasks: [
      { title: "สำรวจจุดใช้ไฟ เตรียมสายไฟ และตรวจความปลอดภัย", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ติดตั้งเครื่องเสียงและเครื่องสำรองไฟ", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ทดสอบไมค์ ลำโพง และจัดเจ้าหน้าที่ดูแล", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
    ],
  },
  {
    id: "P2-06",
    committeeId: "C2",
    title: "จัดหาอุปกรณ์กีฬาครบ 10 ชนิดกีฬา",
    department: "2. ฝ่ายดำเนินงาน / 3. ฝ่ายสถานที่",
    weightInCommittee: 7,
    dueDate: new Date("2027-03-10"),
    subtasks: [
      { title: "สำรวจและตรวจสภาพอุปกรณ์เดิม", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "บัญชี" },
      { title: "จัดซื้อส่วนที่ขาด ลงทะเบียน และวางระบบยืม-คืน", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "เตรียมป้ายเปลี่ยนตัว/สกอร์บอร์ดครบ 10 กีฬา (กีฬาละ 3%)", weight: 30, isUnitBased: true, targetUnits: 10, unitLabel: "ชนิดกีฬา" },
      { title: "ตรวจเช็กความพร้อมทุกสนามก่อนแข่ง", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
    ],
  },
  {
    id: "P2-12",
    committeeId: "C2",
    title: "ควบคุมการแข่งขันตลอด 7 วัน",
    department: "13–22. กรรมการ 10 ชนิดกีฬา",
    weightInCommittee: 8,
    dueDate: new Date("2027-04-02"),
    subtasks: [
      { title: "เปิดสนาม เช็กทีม และเช็กกรรมการรายวัน (วันละ 5%)", weight: 35, isUnitBased: true, targetUnits: 7, unitLabel: "วัน" },
      { title: "บันทึกและรายงานผลการแข่งขันเข้าส่วนกลาง (วันละ 5%)", weight: 35, isUnitBased: true, targetUnits: 7, unitLabel: "วัน" },
      { title: "แก้ปัญหาตาราง สรุปทีมเข้ารอบ และส่งผลฝ่ายพิธีการ", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
  {
    id: "P2-14",
    committeeId: "C2",
    title: "ควบคุมความปลอดภัยวันงาน",
    department: "10. ฝ่ายรักษาความปลอดภัย",
    weightInCommittee: 5,
    dueDate: new Date("2027-04-02"),
    subtasks: [
      { title: "จัดเวรจราจร เวรสนาม และตรวจจุดเสี่ยง", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ดูแลเด็ก ผู้สูงอายุ และประสานเหตุฉุกเฉินตลอด 7 วัน", weight: 40, isUnitBased: true, targetUnits: 7, unitLabel: "วัน" },
      { title: "รายงานเหตุผิดปกติและปิดสรุปผลความปลอดภัย", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ฉบับ" },
    ],
  },
  {
    id: "P2-15",
    committeeId: "C2",
    title: "จัดตั้งกองอำนวยการ แท่นพิธี คบเพลิง ธง และบอร์ดรายงานผล",
    department: "3. ฝ่ายสถานที่",
    weightInCommittee: 6,
    dueDate: new Date("2027-03-26"),
    subtasks: [
      { title: "จัดกองอำนวยการ เต็นท์รับแขก แท่นพิธี โต๊ะประชาสัมพันธ์ และโต๊ะถ้วยรางวัล", weight: 25, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "จัดตั้งเต็นท์ที่พักนักกีฬาแต่ละโรงเรียนและทำสนามกีฬาทุกประเภท", weight: 25, isUnitBased: true, targetUnits: 10, unitLabel: "สนาม" },
      { title: "จัดที่ตั้งธงชาติ ธงกีฬา ธงประจำโรงเรียน และป้ายงานกีฬา", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "จัดเตรียมกระถางคบเพลิง ที่จุดคบเพลิง และบอร์ดแสดงผลการแข่งขันทุกประเภท", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "จัดเก็บอุปกรณ์และสถานที่ให้เรียบร้อยหลังเสร็จสิ้นการแข่งขัน", weight: 10, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
    ],
  },

  // ============================================================
  // คณะที่ 3: คณะพิธีการ สวัสดิการ และประชาสัมพันธ์ (12 ภารกิจ = 100%)
  // ============================================================
  {
    id: "P1-06",
    committeeId: "C3",
    title: "ออกแบบพิธีเปิด พญาไพรเกมส์ 2027",
    department: "4. ฝ่ายพิธีการฯ / 5. ฝ่ายสูจิบัตร",
    weightInCommittee: 10,
    dueDate: new Date("2027-02-28"),
    subtasks: [
      { title: "กำหนดประธานและจัดทำลำดับพิธีเปิด", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "เตรียมคำกล่าว ขบวนพาเหรด ธง ป้ายทีม และเพลง", weight: 50, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ซักซ้อมพิธีเปิด", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ครั้ง" },
    ],
  },
  {
    id: "P1-07",
    committeeId: "C3",
    title: "ออกแบบพิธีปิดและมอบรางวัล",
    department: "4. ฝ่ายพิธีการฯ / 6. ฝ่ายรางวัลฯ",
    weightInCommittee: 8,
    dueDate: new Date("2027-02-28"),
    subtasks: [
      { title: "กำหนดลำดับพิธีปิดและรายชื่อผู้มอบรางวัล", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "เตรียมรายชื่อ ถ้วย เหรียญ จุดถ่ายภาพ และเพลง", weight: 50, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "จัดทีมดูแลและสรุปผลก่อนเริ่มพิธีปิด", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ทีม" },
    ],
  },
  {
    id: "P1-08",
    committeeId: "C3",
    title: "การแสดงวัฒนธรรม",
    department: "4. ฝ่ายพิธีการฯ",
    weightInCommittee: 8,
    dueDate: new Date("2027-03-10"),
    subtasks: [
      { title: "กำหนดชุดการแสดงและประสานทีมผู้แสดง", weight: 25, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "จัดลำดับ เตรียมชุด อุปกรณ์ และเพลงประกอบ", weight: 35, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ซ้อมการแสดงและจัดเตรียมพื้นที่รอ", weight: 25, isUnitBased: false, targetUnits: 1, unitLabel: "ครั้ง" },
      { title: "บันทึกภาพหลักฐานการเตรียมความพร้อม", weight: 15, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
  {
    id: "P1-09",
    committeeId: "C3",
    title: "วางแผนอาหาร",
    department: "8. ฝ่ายปฏิคม",
    weightInCommittee: 10,
    dueDate: new Date("2027-02-28"),
    subtasks: [
      { title: "ประมาณการยอดคนแยกกลุ่มและจำนวนมื้อ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ตาราง" },
      { title: "กำหนดเมนู 7 วัน ข้อจำกัดอาหาร และรายการวัตถุดิบ", weight: 40, isUnitBased: true, targetUnits: 7, unitLabel: "วัน" },
      { title: "ประสานแม่ครัว จุดรับอาหาร คูปอง และผู้รับผิดชอบ", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
  {
    id: "P1-10",
    committeeId: "C3",
    title: "จัดเตรียมน้ำดื่ม",
    department: "8. ฝ่ายปฏิคม",
    weightInCommittee: 6,
    dueDate: new Date("2027-03-20"),
    subtasks: [
      { title: "ประมาณการจำนวนขวด/ถังและกำหนดจุดบริการ", weight: 25, isUnitBased: false, targetUnits: 1, unitLabel: "แผน" },
      { title: "จัดแก้ว น้ำแข็ง ทีมเติมน้ำ และถังขยะประจำจุด", weight: 45, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "สำรองน้ำฉุกเฉินและตรวจความสะอาด", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
    ],
  },
  {
    id: "P1-11",
    committeeId: "C3",
    title: "จัดทำแผนประชาสัมพันธ์",
    department: "4. ฝ่ายพิธีการฯ",
    weightInCommittee: 8,
    dueDate: new Date("2027-01-31"),
    subtasks: [
      { title: "กำหนดช่องทาง จัดทำโพสต์ และหนังสือเชิญ", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ผลิตและติดตั้งป้ายไวนิลตามจุดเป้าหมาย (จุดละ 3%)", weight: 30, isUnitBased: true, targetUnits: 10, unitLabel: "จุด" },
      { title: "ประชาสัมพันธ์ผ่านเพจ ไลน์ ผู้นำชุมชน และชุมชนใหม่", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
    ],
  },
  {
    id: "P1-12",
    committeeId: "C3",
    title: "ระบบสื่อสารภายในคณะทำงาน",
    department: "4. ฝ่ายพิธีการฯ / 2. ฝ่ายเลขานุการฯ",
    weightInCommittee: 6,
    dueDate: new Date("2026-12-15"),
    subtasks: [
      { title: "สร้างกลุ่มสื่อสารหลักและกลุ่มหัวหน้าฝ่าย", weight: 25, isUnitBased: false, targetUnits: 1, unitLabel: "กลุ่ม" },
      { title: "กำหนดรูปแบบรายงาน ผู้รวบรวม และเวลาอัปเดต", weight: 35, isUnitBased: false, targetUnits: 1, unitLabel: "แนวทาง" },
      { title: "เชื่อมระบบ MIS และช่องทางสรุปประเด็นเร่งด่วน", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ระบบ" },
    ],
  },
  {
    id: "P1-19",
    committeeId: "C3",
    title: "ถ่ายทอดสดและรายงานผลออนไลน์",
    department: "12. ฝ่ายบันทึกภาพฯ",
    weightInCommittee: 8,
    dueDate: new Date("2027-03-20"),
    subtasks: [
      { title: "วางแผนไลฟ์รายสนามและนัดสำคัญ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "แผน" },
      { title: "จัดหาทีม อุปกรณ์ อินเทอร์เน็ต และเตรียมเพจ Facebook กีฬา 329", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ทดสอบระบบถ่ายทอดสดก่อนวันงาน", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
      { title: "ถ่ายทอดสดและรายงานผลออนไลน์ครบ 7 วัน", weight: 30, isUnitBased: true, targetUnits: 7, unitLabel: "วัน" },
    ],
  },
  {
    id: "P2-04",
    committeeId: "C3",
    title: "จัดจุดลงทะเบียน",
    department: "11. ฝ่ายทะเบียนฯ / 8. ฝ่ายปฏิคม",
    weightInCommittee: 6,
    dueDate: new Date("2027-03-26"),
    subtasks: [
      { title: "กำหนดจุดและจัดโต๊ะแยกช่องหมู่บ้าน", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "จุด" },
      { title: "เตรียมรายชื่อ ป้าย บัตรทีม QR Code และสมุดสำรอง", weight: 45, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "จัดทีมเจ้าหน้าที่พร้อมประจำจุดลงทะเบียน", weight: 25, isUnitBased: false, targetUnits: 1, unitLabel: "ทีม" },
    ],
  },
  {
    id: "P2-07",
    committeeId: "C3",
    title: "จัดเตรียมรางวัล",
    department: "6. ฝ่ายรางวัลฯ",
    weightInCommittee: 10,
    dueDate: new Date("2027-03-10"),
    subtasks: [
      { title: "กำหนดประเภทและจัดซื้อถ้วย/เหรียญรางวัล", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "จัดทำและตรวจทานรายชื่อเกียรติบัตร", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "จัดเรียงตามลำดับ จัดคนดูแลโต๊ะ และถ่ายภาพหลักฐาน", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
  {
    id: "P2-11",
    committeeId: "C3",
    title: "ควบคุมพิธีเปิด",
    department: "4. ฝ่ายพิธีการฯ / 12. ฝ่ายบันทึกภาพฯ",
    weightInCommittee: 10,
    dueDate: new Date("2027-03-29"),
    subtasks: [
      { title: "ตรวจเวที เครื่องเสียง ขบวนพาเหรด และแขกผู้มีเกียรติ", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
      { title: "ตรวจคำกล่าวและซักซ้อมคิวพิธีกร", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ดำเนินพิธีเปิดตามกำหนดการและบันทึกภาพ/วิดีโอ", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "งาน" },
    ],
  },
  {
    id: "P2-13",
    committeeId: "C3",
    title: "ดูแลอาหารและน้ำดื่มวันงาน",
    department: "8. ฝ่ายปฏิคม",
    weightInCommittee: 10,
    dueDate: new Date("2027-04-02"),
    subtasks: [
      { title: "ตรวจอาหาร แจกตามรอบ และเติมน้ำตลอด 7 วัน (วันละ 10%)", weight: 70, isUnitBased: true, targetUnits: 7, unitLabel: "วัน" },
      { title: "ตรวจความสะอาด แก้ปัญหาอาหารไม่พอ และเก็บขยะ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
      { title: "สรุปยอดอาหารและน้ำดื่มที่ใช้จริง", weight: 10, isUnitBased: false, targetUnits: 1, unitLabel: "ฉบับ" },
    ],
  },
  {
    id: "P2-16",
    committeeId: "C3",
    title: "จัดทำแบบรายงานผล รับรายชื่อ และออกเกียรติบัตรนักกีฬา",
    department: "6. ฝ่ายจัดทำเกียรติบัตรและของรางวัล / 11. ฝ่ายทะเบียนและสถิติ",
    weightInCommittee: 8,
    dueDate: new Date("2027-04-02"),
    subtasks: [
      { title: "จัดทำแบบรายงานผลการแข่งขันแต่ละประเภทและเอกสารที่ฝ่ายต่างๆ ขอความร่วมมือ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "รับรายชื่อนักกีฬาทุกประเภทและรวบรวมผลการแข่งขันครบ 10 ชนิดกีฬา", weight: 30, isUnitBased: true, targetUnits: 10, unitLabel: "ชนิดกีฬา" },
      { title: "จัดทำเกียรติบัตรและเตรียมถ้วย/เหรียญรางวัลให้พร้อมตามสูจิบัตร", weight: 35, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "ประสานฝ่ายพิธีการในการลำดับพิธีและเชิญรางวัลมอบแก่นักกีฬา", weight: 15, isUnitBased: false, targetUnits: 1, unitLabel: "งาน" },
    ],
  },

  // ============================================================
  // คณะที่ 4: คณะเอกสารและติดตามงาน (9 ภารกิจ = 100%)
  // ============================================================
  {
    id: "P1-13",
    committeeId: "C4",
    title: "จัดทำ Timeline หลัก",
    department: "2. ฝ่ายเลขานุการฯ",
    weightInCommittee: 10,
    dueDate: new Date("2026-12-22"),
    subtasks: [
      { title: "กำหนด Milestone 5 ช่วงก่อนงาน (45/30/15/7/1 วัน ช่วงละ 10%)", weight: 50, isUnitBased: true, targetUnits: 5, unitLabel: "ช่วง" },
      { title: "กำหนด Timeline ช่วงวันงานและหลังจบงาน", weight: 25, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "นำเข้าแผนงานสู่ระบบ Gantt / ตารางติดตาม", weight: 25, isUnitBased: false, targetUnits: 1, unitLabel: "ระบบ" },
    ],
  },
  {
    id: "P1-14",
    committeeId: "C4",
    title: "ติดตามงานล่าช้า",
    department: "2. ฝ่ายเลขานุการฯ",
    weightInCommittee: 15,
    dueDate: new Date("2027-03-26"),
    subtasks: [
      { title: "ตรวจงานเลยกำหนด ไร้ผู้รับผิดชอบ ไร้หลักฐาน หรืองบไม่อนุมัติ", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
      { title: "แจ้งเตือนหัวหน้าฝ่ายและสรุปสถานะทุก 3 วัน", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "รอบ" },
      { title: "เสนอประเด็นงานล่าช้าต่อที่ประชุมคณะอำนวยการ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ครั้ง" },
    ],
  },
  {
    id: "P1-15",
    committeeId: "C4",
    title: "วิเคราะห์ความเสี่ยงหลัก",
    department: "2. ฝ่ายเลขานุการฯ",
    weightInCommittee: 10,
    dueDate: new Date("2027-01-15"),
    subtasks: [
      { title: "วิเคราะห์ความเสี่ยงครบ 10 ด้าน (ฝนตก คนเกิน ไฟดับ ตารางช้า ขัดแย้ง รถติด ฯลฯ ด้านละ 10%)", weight: 100, isUnitBased: true, targetUnits: 10, unitLabel: "ด้าน" },
    ],
  },
  {
    id: "P1-16",
    committeeId: "C4",
    title: "แผนสำรองเหตุฉุกเฉิน",
    department: "2. ฝ่ายเลขานุการฯ",
    weightInCommittee: 10,
    dueDate: new Date("2027-02-15"),
    subtasks: [
      { title: "จัดทำแผนสำรอง 6 กรณีหลัก (ฝนตก สนามพัง ไฟดับ บาดเจ็บ อาหารไม่พอ เปลี่ยนประธาน กรณีละ 14%)", weight: 84, isUnitBased: true, targetUnits: 6, unitLabel: "กรณี" },
      { title: "จัดทำแผนสำรองกรณีตารางการแข่งขันล่าช้า", weight: 16, isUnitBased: false, targetUnits: 1, unitLabel: "กรณี" },
    ],
  },
  {
    id: "P2-09",
    committeeId: "C4",
    title: "บันทึกข้อมูลในระบบ MIS",
    department: "2. ฝ่ายเลขานุการฯ / 11. ฝ่ายสถิติฯ",
    weightInCommittee: 15,
    dueDate: new Date("2026-12-31"),
    subtasks: [
      { title: "สร้าง Project, Plan 12 หมวด, Task และ Subtask", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ระบบ" },
      { title: "ระบุผู้รับผิดชอบ เดดไลน์ งบประมาณ และแนบเอกสาร", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "เปิดใช้งาน Dashboard สำหรับผู้บริหาร", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "หน้าจอ" },
    ],
  },
  {
    id: "P2-10",
    committeeId: "C4",
    title: "เปิดศูนย์ประสานงานกลาง",
    department: "2. ฝ่ายเลขานุการฯ / 3. ฝ่ายสถานที่",
    weightInCommittee: 10,
    dueDate: new Date("2027-03-26"),
    subtasks: [
      { title: "ตั้งโต๊ะ ติดป้าย และจัดเจ้าหน้าที่ประจำศูนย์", weight: 35, isUnitBased: false, targetUnits: 1, unitLabel: "จุด" },
      { title: "เตรียมรายชื่อประสานงาน เอกสาร วิทยุ และกลุ่มไลน์", weight: 40, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "เปิดจอ Dashboard ติดตามความคืบหน้างานแบบเรียลไทม์", weight: 25, isUnitBased: false, targetUnits: 1, unitLabel: "หน้าจอ" },
    ],
  },
  {
    id: "P3-01",
    committeeId: "C4",
    title: "จัดทำรายงานผลกีฬา",
    department: "11. ฝ่ายสถิติและรายงานผล",
    weightInCommittee: 10,
    dueDate: new Date("2027-04-09"),
    subtasks: [
      { title: "รวบรวมและตรวจความถูกต้องครบ 10 ชนิดกีฬา (กีฬาละ 5%)", weight: 50, isUnitBased: true, targetUnits: 10, unitLabel: "ชนิดกีฬา" },
      { title: "สรุปทีมชนะเลิศ รองชนะเลิศ และตารางเหรียญรางวัล", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ตาราง" },
      { title: "อัปโหลดและประกาศผลการแข่งขันอย่างเป็นทางการ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "ครั้ง" },
    ],
  },
  {
    id: "P3-03",
    committeeId: "C4",
    title: "จัดทำรายงานสรุปโครงการ",
    department: "2. ฝ่ายเลขานุการฯ / 11. ฝ่ายสถิติฯ",
    weightInCommittee: 10,
    dueDate: new Date("2027-05-15"),
    subtasks: [
      { title: "รวบรวมภาพ เอกสาร และรายงานจากทุกฝ่าย", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "สรุปปัญหา อุปสรรค และข้อเสนอแนะ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "หมวด" },
      { title: "จัดทำ PowerPoint + PDF ฉบับสมบูรณ์และจัดเก็บคลังความรู้", weight: 50, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
  {
    id: "P1-21",
    committeeId: "C4",
    title: "จัดทำสูจิบัตร คำกล่าวเปิด-ปิด และประวัตินักกีฬา",
    department: "5. ฝ่ายจัดทำสูจิบัตรการแข่งขัน",
    weightInCommittee: 10,
    dueDate: new Date("2027-03-15"),
    subtasks: [
      { title: "จัดเตรียมและดำเนินการจัดทำสูจิบัตรการแข่งขันครบ 10 ประเภทกีฬา", weight: 40, isUnitBased: true, targetUnits: 10, unitLabel: "ชนิดกีฬา" },
      { title: "จัดเตรียมคำกล่าวรายงานและคำกล่าวเปิด–ปิดการแข่งขัน", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
      { title: "จัดเตรียมประวัตินักกีฬาอาวุโส และนักกีฬาวิ่งคบเพลิง", weight: 30, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
  {
    id: "P3-04",
    committeeId: "C4",
    title: "ประชุม After Action Review (AAR)",
    department: "1. ฝ่ายอำนวยการ / 2. ฝ่ายเลขานุการฯ",
    weightInCommittee: 10,
    dueDate: new Date("2027-04-25"),
    subtasks: [
      { title: "เชิญหัวหน้าฝ่ายทุกคณะประชุมสรุปบทเรียน", weight: 15, isUnitBased: false, targetUnits: 1, unitLabel: "ครั้ง" },
      { title: "วิเคราะห์ครบ 5 มิติ (ดี/ปรับปรุง/ระบบ/งบ/ความเสี่ยง มิติละ 10%)", weight: 50, isUnitBased: true, targetUnits: 5, unitLabel: "มิติ" },
      { title: "บันทึกข้อเสนอแนะและสร้าง Template สำหรับปีถัดไป", weight: 35, isUnitBased: false, targetUnits: 1, unitLabel: "ชุด" },
    ],
  },
];

interface SeedPerson {
  id: string;
  fullName: string;
  position: string;
}

const people: SeedPerson[] = [
  { id: "T01", fullName: "นายสุขสันต์ สอนนวล", position: "ผู้อำนวยการโรงเรียนบ้านพญาไพร" },
  { id: "T02", fullName: "นางสาวปรียนันท์ ทิพากร", position: "รองผู้อำนวยการโรงเรียนบ้านพญาไพร" },
  { id: "T03", fullName: "นายขวัญชัย โกแสนตอ", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T04", fullName: "นายเลอพงษ์ ปัญญาดี", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T05", fullName: "นายเอกพงศ์ ใจต๊ะ", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T06", fullName: "นายชานนท์ จันต๊ะคาด", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T07", fullName: "นายฉัตรดนัย ใยญาติ", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T08", fullName: "นางสาวภัณฑิรา เมืองปัญโญ", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T09", fullName: "นายชาญณรงค์ โลดแจ้ง", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T10", fullName: "ว่าที่ ร.ต.หญิงวิจิตรา เย็นจิตต์", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T11", fullName: "นายสุรศักดิ์ เนตรทิพย์", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T12", fullName: "นายจารุกิตติ์ ยิ่งสมบูรณ์ชัย", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T13", fullName: "นางสาวกัญญาวีร์ เวียงมูล", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T14", fullName: "นายปฏิภาณ สมฟองทอง", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T15", fullName: "นายณัฐพล เหม็งทะเหล็ก", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T16", fullName: "นางสาวฐิตาภรณ์ สายอิ่นแก้ว", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T17", fullName: "นายกรกฎ โรจนนิล", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T18", fullName: "นางสาวศิรินกรณ์ สุยะ", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T19", fullName: "นางสาวสุจินดา ใจกล้า", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T20", fullName: "นายพุฒิชัย ไฝเครือ", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T21", fullName: "นายภาณุพงค์ ยาจันทร์", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T22", fullName: "นางสาวอัฐชาฎา หัสกิจ", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T23", fullName: "นายอภิรักษ์ เทพอุดม", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T24", fullName: "นางสาวปรียานุช ปวนเปี้ย", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T25", fullName: "นางสาวชมลพรรณ อิ่นคำ", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T26", fullName: "นางสาวแสงดาว อภิโชควัชร", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T27", fullName: "นางสาวรัชนีฉาย เชอหมื่อ", position: "ครูโรงเรียนบ้านพญาไพร" },
  { id: "T28", fullName: "นางสาวจารุวรรณ กันทะ", position: "เจ้าหน้าที่ธุรการ" },
  { id: "T29", fullName: "เจ้าหน้าที่ รพ.สต.บ้านพญาไพร", position: "โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านพญาไพร" },
  { id: "T30", fullName: "ชุดรักษาความปลอดภัย (อปพร.) หมู่บ้านพญาไพร", position: "ชุดรักษาความปลอดภัยหมู่บ้านพญาไพร" },
  // คณะกรรมการฝ่ายเยาวชน / หมู่บ้าน (กีฬา 10 ชนิด, ฝ่ายเอกสาร, ที่พัก)
  { id: "V01", fullName: "ชัยวัฒน์", position: "คณะกรรมการหมู่บ้าน/เยาวชน (บาสเกตบอล)" },
  { id: "V02", fullName: "คมสันต์", position: "คณะกรรมการหมู่บ้าน/เยาวชน (บาสเกตบอล)" },
  { id: "V03", fullName: "ยุชิง", position: "คณะกรรมการหมู่บ้าน/เยาวชน (บาสเกตบอล)" },
  { id: "V04", fullName: "สมพล", position: "คณะกรรมการหมู่บ้าน/เยาวชน (วอลเลย์บอล)" },
  { id: "V05", fullName: "เดชา", position: "คณะกรรมการหมู่บ้าน/เยาวชน (วอลเลย์บอล)" },
  { id: "V06", fullName: "เฉลิมรักษ์", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ฟุตบอล)" },
  { id: "V07", fullName: "สุชัย", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ฟุตบอล)" },
  { id: "V08", fullName: "อาแบล", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ฟุตบอล)" },
  { id: "V09", fullName: "อาฉ่าง", position: "คณะกรรมการหมู่บ้าน/เยาวชน (เปตอง)" },
  { id: "V10", fullName: "สมบัติ", position: "คณะกรรมการหมู่บ้าน/เยาวชน (เปตอง/แบดมินตัน)" },
  { id: "V11", fullName: "ชัยกูร", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ตะกร้อ)" },
  { id: "V12", fullName: "สมศักดิ์", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ตะกร้อ)" },
  { id: "V13", fullName: "สุรชัย", position: "คณะกรรมการหมู่บ้าน/เยาวชน (มินิมาราธอน)" },
  { id: "V14", fullName: "สรวีรย์", position: "คณะกรรมการหมู่บ้าน/เยาวชน (หมากรุกจีน)" },
  { id: "V15", fullName: "บุชัย", position: "คณะกรรมการหมู่บ้าน/เยาวชน (หมากรุกจีน)" },
  { id: "V16", fullName: "อาฉุ", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ลูกข่าง)" },
  { id: "V17", fullName: "ธวัชชัย", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ฝ่ายเอกสาร)" },
  { id: "V18", fullName: "ปิยะ", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ฝ่ายเอกสาร)" },
  { id: "V19", fullName: "錢亞富", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ฝ่ายเอกสาร)" },
  { id: "V20", fullName: "ปฐม แซ่หวง", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ที่พัก)" },
  { id: "V21", fullName: "จะแล แซ่ฝู", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ที่พัก)" },
  { id: "V22", fullName: "สุรชัย แซ่ฝู", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ที่พัก)" },
  { id: "V23", fullName: "สุรพล แซ่ลี้", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ที่พัก)" },
  { id: "V24", fullName: "อีซาละ", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ที่พัก)" },
  { id: "V25", fullName: "ธนภัทร อายิ", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ที่พัก)" },
  { id: "V26", fullName: "นพพล ทับดิษฐ", position: "คณะกรรมการหมู่บ้าน/เยาวชน (ที่พัก)" },
  { id: "V27", fullName: "ชุมชน โรงเรียนจีน หล่งฝง", position: "เครือข่ายชุมชน/โรงเรียนจีน หล่งฝง (ฝ่ายประชาสัมพันธ์)" },
  { id: "V28", fullName: "อาซามะ", position: "กรรมการและเลขานุการ (ฝ่ายปฐมพยาบาล)" },
  { id: "V29", fullName: "ฝ่ายอาหารของหมู่บ้าน (ชุมชน)", position: "ทีมอาหารและปฏิคมของหมู่บ้าน (ฝ่ายปฏิคม)" },
];

interface DeptRoster {
  heads: { personId: string; roleTitle: string }[];
  teachers: { personId: string; roleTitle: string }[];
}

// ผูกรายชื่อตามคำสั่งโรงเรียนบ้านพญาไพร (ฝ่ายที่ 1 - 22)
const DEPARTMENT_ROSTERS: Record<number, DeptRoster> = {
  1: {
    heads: [{ personId: "T01", roleTitle: "ประธานกรรมการอำนวยการ" }],
    teachers: [
      { personId: "T02", roleTitle: "รองประธานกรรมการ" },
      { personId: "T03", roleTitle: "กรรมการ" },
      { personId: "T04", roleTitle: "กรรมการ" },
      { personId: "T05", roleTitle: "กรรมการและเลขานุการ" },
    ],
  },
  2: {
    heads: [{ personId: "T01", roleTitle: "ประธานกรรมการดำเนินงาน" }],
    teachers: [
      { personId: "T02", roleTitle: "รองประธานกรรมการ" },
      { personId: "T06", roleTitle: "กรรมการ" },
      { personId: "T07", roleTitle: "กรรมการ" },
      { personId: "T03", roleTitle: "กรรมการ" },
      { personId: "T08", roleTitle: "กรรมการ" },
      { personId: "T09", roleTitle: "กรรมการ" },
      { personId: "T10", roleTitle: "กรรมการ" },
      { personId: "T11", roleTitle: "กรรมการ" },
      { personId: "T12", roleTitle: "กรรมการ" },
      { personId: "T13", roleTitle: "กรรมการ" },
      { personId: "T14", roleTitle: "กรรมการ" },
      { personId: "T15", roleTitle: "กรรมการ" },
      { personId: "T16", roleTitle: "กรรมการ" },
      { personId: "T17", roleTitle: "กรรมการ" },
      { personId: "T18", roleTitle: "กรรมการ" },
      { personId: "T19", roleTitle: "กรรมการ" },
      { personId: "T20", roleTitle: "กรรมการ" },
      { personId: "T21", roleTitle: "กรรมการ" },
      { personId: "T22", roleTitle: "กรรมการ" },
      { personId: "T23", roleTitle: "กรรมการ" },
      { personId: "T24", roleTitle: "กรรมการ" },
      { personId: "T25", roleTitle: "กรรมการ" },
      { personId: "T26", roleTitle: "กรรมการ" },
      { personId: "T27", roleTitle: "กรรมการ" },
      { personId: "T05", roleTitle: "กรรมการและเลขานุการ" },
      { personId: "T04", roleTitle: "กรรมการและผู้ช่วยเลขานุการ" },
      { personId: "T28", roleTitle: "กรรมการและผู้ช่วยเลขานุการ" },
    ],
  },
  3: {
    heads: [{ personId: "T09", roleTitle: "ประธานกรรมการฝ่ายสถานที่" }],
    teachers: [
      { personId: "T11", roleTitle: "รองประธานกรรมการ" },
      { personId: "T12", roleTitle: "กรรมการ" },
      { personId: "T05", roleTitle: "กรรมการ" },
      { personId: "T23", roleTitle: "กรรมการ" },
      { personId: "T21", roleTitle: "กรรมการและเลขานุการ" },
      { personId: "T04", roleTitle: "กรรมการและผู้ช่วยเลขานุการ" },
    ],
  },
  4: {
    heads: [{ personId: "T03", roleTitle: "ประธานกรรมการฝ่ายประชาสัมพันธ์" }],
    teachers: [
      { personId: "T14", roleTitle: "รองประธานกรรมการ" },
      { personId: "T10", roleTitle: "กรรมการ" },
      { personId: "T24", roleTitle: "กรรมการและเลขานุการ" },
      { personId: "V27", roleTitle: "เครือข่ายชุมชน โรงเรียนจีน หล่งฝง" },
    ],
  },
  5: {
    heads: [{ personId: "T05", roleTitle: "ประธานกรรมการฝ่ายสูจิบัตร" }],
    teachers: [
      { personId: "T23", roleTitle: "กรรมการ" },
      { personId: "T12", roleTitle: "กรรมการ" },
      { personId: "V17", roleTitle: "กรรมการ (ชุมชน/เยาวชน)" },
      { personId: "V18", roleTitle: "กรรมการ (ชุมชน/เยาวชน)" },
      { personId: "T04", roleTitle: "กรรมการและเลขานุการ" },
    ],
  },
  6: {
    heads: [{ personId: "T19", roleTitle: "ประธานกรรมการฝ่ายรางวัลฯ" }],
    teachers: [
      { personId: "V17", roleTitle: "กรรมการ (ชุมชน/เยาวชน)" },
      { personId: "V18", roleTitle: "กรรมการ (ชุมชน/เยาวชน)" },
      { personId: "T22", roleTitle: "รองประธานกรรมการ" },
      { personId: "T17", roleTitle: "กรรมการและเลขานุการ" },
    ],
  },
  7: {
    heads: [{ personId: "T24", roleTitle: "ประธานกรรมการฝ่ายปฐมพยาบาล" }],
    teachers: [
      { personId: "T26", roleTitle: "รองประธานกรรมการ" },
      { personId: "V28", roleTitle: "กรรมการและเลขานุการ" },
      { personId: "T29", roleTitle: "เจ้าหน้าที่ รพ.สต.บ้านพญาไพร" },
    ],
  },
  8: {
    heads: [{ personId: "T18", roleTitle: "ประธานกรรมการฝ่ายปฏิคม" }],
    teachers: [
      { personId: "T27", roleTitle: "รองประธานกรรมการ" },
      { personId: "V29", roleTitle: "ฝ่ายอาหารของหมู่บ้าน (ชุมชน)" },
      { personId: "T16", roleTitle: "กรรมการและเลขานุการ" },
    ],
  },
  9: {
    heads: [{ personId: "T07", roleTitle: "ประธานกรรมการฝ่ายการเงิน" }],
    teachers: [
      { personId: "T03", roleTitle: "รองประธานกรรมการ" },
      { personId: "T15", roleTitle: "กรรมการ" },
      { personId: "T13", roleTitle: "กรรมการและเลขานุการ" },
    ],
  },
  10: {
    heads: [{ personId: "T30", roleTitle: "หัวหน้าชุดรักษาความปลอดภัย (อปพร.)" }],
    teachers: [
      { personId: "T09", roleTitle: "ครูผู้ประสานงานความปลอดภัย" },
      { personId: "T11", roleTitle: "ครูผู้ประสานงานความปลอดภัย" },
    ],
  },
  11: {
    heads: [{ personId: "T08", roleTitle: "ประธานกรรมการฝ่ายทะเบียนและสถิติ" }],
    teachers: [
      { personId: "T25", roleTitle: "รองประธานกรรมการ" },
      { personId: "T28", roleTitle: "กรรมการและเลขานุการ" },
    ],
  },
  12: {
    heads: [{ personId: "T06", roleTitle: "ประธานกรรมการฝ่ายบันทึกภาพฯ" }],
    teachers: [
      { personId: "T20", roleTitle: "รองประธานกรรมการ" },
      { personId: "T07", roleTitle: "กรรมการและเลขานุการ" },
    ],
  },
  13: {
    heads: [
      { personId: "T01", roleTitle: "ประธานกรรมการดำเนินงาน (10 กีฬา)" },
      { personId: "V01", roleTitle: "กรรมการบาสเกตบอล" },
      { personId: "V02", roleTitle: "กรรมการบาสเกตบอล" },
      { personId: "V03", roleTitle: "กรรมการบาสเกตบอล" },
      { personId: "V04", roleTitle: "กรรมการวอลเลย์บอล" },
      { personId: "V05", roleTitle: "กรรมการวอลเลย์บอล" },
      { personId: "V06", roleTitle: "กรรมการฟุตบอล" },
      { personId: "V07", roleTitle: "กรรมการฟุตบอล" },
      { personId: "V08", roleTitle: "กรรมการฟุตบอล" },
      { personId: "V09", roleTitle: "กรรมการเปตอง" },
      { personId: "V10", roleTitle: "กรรมการเปตอง/แบดมินตัน" },
      { personId: "V11", roleTitle: "กรรมการตะกร้อ" },
      { personId: "V12", roleTitle: "กรรมการตะกร้อ" },
      { personId: "V13", roleTitle: "กรรมการมินิมาราธอน" },
      { personId: "V14", roleTitle: "กรรมการหมากรุกจีน" },
      { personId: "V15", roleTitle: "กรรมการหมากรุกจีน" },
      { personId: "V16", roleTitle: "กรรมการลูกข่าง" },
    ],
    teachers: [
      { personId: "T05", roleTitle: "ครูผู้รับผิดชอบเทเบิลเทนนิส/ประสานงาน" },
      { personId: "T04", roleTitle: "ครูผู้ประสานงานกรรมการ 10 กีฬา" },
      { personId: "T09", roleTitle: "ครูผู้ประสานงานสนามแข่งขัน" },
    ],
  },
};

// ผูกคณะกรรมการหมู่บ้าน/เยาวชนเพิ่มเติมตามภารกิจเฉพาะ (ที่พัก & ฝ่ายเอกสาร)
const TASK_EXTRA_HEADS: Record<string, { personId: string; roleTitle: string }[]> = {
  "P1-18": [
    { personId: "V20", roleTitle: "รับผิดชอบที่พัก (หมู่บ้าน)" },
    { personId: "V21", roleTitle: "รับผิดชอบที่พัก (หมู่บ้าน)" },
    { personId: "V22", roleTitle: "รับผิดชอบที่พัก (หมู่บ้าน)" },
    { personId: "V23", roleTitle: "รับผิดชอบที่พัก (หมู่บ้าน)" },
    { personId: "V24", roleTitle: "รับผิดชอบที่พัก (หมู่บ้าน)" },
    { personId: "V25", roleTitle: "รับผิดชอบที่พัก (หมู่บ้าน)" },
    { personId: "V26", roleTitle: "รับผิดชอบที่พัก (หมู่บ้าน)" },
  ],
  "P1-02": [
    { personId: "V17", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
    { personId: "V18", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
    { personId: "V19", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
  ],
  "P1-13": [
    { personId: "V17", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
    { personId: "V18", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
    { personId: "V19", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
  ],
  "P2-09": [
    { personId: "V17", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
    { personId: "V18", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
    { personId: "V19", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
  ],
  "P3-01": [
    { personId: "V17", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
    { personId: "V18", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
    { personId: "V19", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
  ],
  "P3-03": [
    { personId: "V17", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
    { personId: "V18", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
    { personId: "V19", roleTitle: "ฝ่ายเอกสาร (หมู่บ้าน/เยาวชน)" },
  ],
};

function getAssignmentsForDepartment(taskId: string, department: string) {
  const deptNums = new Set<number>();
  const matches = department.match(/\d+/g);
  if (matches) {
    for (const m of matches) {
      const n = Number(m);
      if (n >= 13 && n <= 22) deptNums.add(13);
      else if (n >= 1 && n <= 12) deptNums.add(n);
    }
  }
  if (deptNums.size === 0) deptNums.add(2);

  const headsMap = new Map<string, string>();
  const teachersMap = new Map<string, string>();

  for (const num of deptNums) {
    const roster = DEPARTMENT_ROSTERS[num];
    if (!roster) continue;
    for (const h of roster.heads) {
      if (!headsMap.has(h.personId)) headsMap.set(h.personId, h.roleTitle);
    }
    for (const t of roster.teachers) {
      if (!teachersMap.has(t.personId)) teachersMap.set(t.personId, t.roleTitle);
    }
  }

  for (const extra of TASK_EXTRA_HEADS[taskId] ?? []) {
    if (!headsMap.has(extra.personId)) {
      headsMap.set(extra.personId, extra.roleTitle);
    }
  }

  return [
    ...Array.from(headsMap.entries()).map(([personId, roleTitle]) => ({
      personId,
      assignmentType: "COMMITTEE_HEAD",
      roleTitle,
    })),
    ...Array.from(teachersMap.entries()).map(([personId, roleTitle]) => ({
      personId,
      assignmentType: "TEACHER",
      roleTitle,
    })),
  ];
}

async function main() {
  for (const c of committees) {
    await prisma.committee.upsert({
      where: { id: c.id },
      update: c,
      create: c,
    });
  }

  for (const p of people) {
    const existingPerson = await prisma.person.findUnique({
      where: { id: p.id },
      select: { id: true, passwordHash: true, username: true, department: true },
    });

    const defaultDept =
      PERSON_DEFAULT_DEPARTMENTS[p.id] ||
      (p.position.includes("ที่พัก")
        ? "3. ฝ่ายสถานที่ (ที่พักหมู่บ้าน)"
        : p.position.includes("ฝ่ายเอกสาร")
        ? "2. ฝ่ายเลขานุการฯ / ฝ่ายเอกสารหมู่บ้าน"
        : "13–22. กรรมการ 10 ชนิดกีฬา");

    const username = p.id.toLowerCase();
    const role = ADMIN_IDS.has(p.id)
      ? "ADMIN"
      : HEAD_IDS.has(p.id)
      ? "HEAD"
      : "MEMBER";

    if (!existingPerson) {
      await prisma.person.create({
        data: {
          ...p,
          username,
          passwordHash: hashSeedPassword(DEFAULT_TEAM_PASSWORD),
          role,
          department: defaultDept,
        },
      });
    } else {
      await prisma.person.update({
        where: { id: p.id },
        data: {
          fullName: p.fullName,
          position: p.position,
          role,
          ...(existingPerson.username ? {} : { username }),
          ...(existingPerson.passwordHash
            ? {}
            : { passwordHash: hashSeedPassword(DEFAULT_TEAM_PASSWORD) }),
          ...(existingPerson.department ? {} : { department: defaultDept }),
        },
      });
    }
  }

  let assignmentCount = 0;

  for (const t of tasks) {
    const { subtasks, ...taskData } = t;
    const existing = await prisma.task.findUnique({ where: { id: taskData.id } });
    if (!existing) {
      await prisma.task.create({
        data: {
          ...taskData,
          subtasks: { create: subtasks },
        },
      });
    } else {
      await prisma.task.update({
        where: { id: taskData.id },
        data: taskData,
      });
    }

    const assignments = getAssignmentsForDepartment(taskData.id, taskData.department);
    for (const a of assignments) {
      await prisma.taskAssignment.upsert({
        where: {
          taskId_personId_assignmentType: {
            taskId: taskData.id,
            personId: a.personId,
            assignmentType: a.assignmentType,
          },
        },
        update: { roleTitle: a.roleTitle },
        create: {
          taskId: taskData.id,
          personId: a.personId,
          assignmentType: a.assignmentType,
          roleTitle: a.roleTitle,
        },
      });
      assignmentCount++;
    }
  }

  console.log(
    `Seeded ${committees.length} committees, ${people.length} people, ${tasks.length} tasks, and ${assignmentCount} assignments successfully.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
