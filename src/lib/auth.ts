import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "sports329_session";

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.LINE_CHANNEL_SECRET ||
    "sports-329-phayaphrai-2027-secret"
  );
}

/**
 * แฮชรหัสผ่านด้วย scrypt + random salt
 */
export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * ตรวจสอบรหัสผ่านกับแฮชที่เก็บในฐานข้อมูล
 */
export function verifyPassword(plain: string, stored?: string | null): boolean {
  if (!stored || !stored.includes(":")) return false;
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(plain, salt, 32);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

/**
 * สร้าง Signed Session Token (personId.timestamp.signature)
 */
export function createSessionToken(personId: string): string {
  const payload = `${personId}.${Date.now()}`;
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

/**
 * ตรวจสอบ Signed Session Token และคืนค่า personId
 */
export function verifySessionToken(token?: string | null): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [personId, ts, sig] = parts;
  if (!personId || !ts || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getAuthSecret())
    .update(`${personId}.${ts}`)
    .digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return personId;
}

/**
 * ดึงข้อมูลผู้ใช้ที่ล็อกอินอยู่ปัจจุบันจาก Cookie
 */
export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const personId = verifySessionToken(token);
  if (!personId) return null;

  const person = await prisma.person.findUnique({
    where: { id: personId },
    select: {
      id: true,
      fullName: true,
      position: true,
      department: true,
      username: true,
      role: true,
      lineDisplayName: true,
      lineUserId: true,
    },
  });
  return person;
}

export type SessionUser = Awaited<ReturnType<typeof getSessionUser>>;

/**
 * ตรวจสอบสิทธิ์ Admin (จัดการผู้ใช้, จัดเก็บ/ลบข้อความ LINE, แก้ไขทุกงาน)
 */
export function isAdminRole(role?: string | null): boolean {
  return role === "ADMIN";
}

/**
 * ตรวจสอบสิทธิ์แก้ไขงาน (Admin หรือ หัวหน้าฝ่ายงาน HEAD)
 */
export function canEditRole(role?: string | null): boolean {
  return role === "ADMIN" || role === "HEAD";
}

export async function requireAdminUser() {
  const user = await getSessionUser();
  if (!user) return { user: null, error: "กรุณาเข้าสู่ระบบก่อนดำเนินการ", status: 401 as const };
  if (!isAdminRole(user.role)) {
    return {
      user: null,
      error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่มีสิทธิ์ดำเนินการนี้",
      status: 403 as const,
    };
  }
  return { user, error: null, status: 200 as const };
}

export async function requireEditorUser() {
  const user = await getSessionUser();
  if (!user) return { user: null, error: "กรุณาเข้าสู่ระบบก่อนแก้ไขข้อมูล", status: 401 as const };
  if (!canEditRole(user.role)) {
    return {
      user: null,
      error: "บัญชีของคุณเป็นสิทธิ์ดูข้อมูลเท่านั้น (เฉพาะแอดมินและหัวหน้าฝ่ายงานจึงจะแก้ไขได้)",
      status: 403 as const,
    };
  }
  return { user, error: null, status: 200 as const };
}
