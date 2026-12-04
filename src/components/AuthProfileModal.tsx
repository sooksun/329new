"use client";

import React, { useState, useEffect } from "react";
import { X, LogIn, LogOut, Save, KeyRound, MessageSquare, UserCheck } from "lucide-react";
import { PersonItem } from "@/types/project";

interface AuthProfileModalProps {
  open: boolean;
  currentUser: PersonItem | null;
  onClose: () => void;
  onAuthChange: (user: PersonItem | null) => void;
}

export default function AuthProfileModal({
  open,
  currentUser,
  onClose,
  onAuthChange,
}: AuthProfileModalProps) {
  // Login form
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Profile form
  const [lineDisplayName, setLineDisplayName] = useState("");
  const [department, setDepartment] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) {
      setLineDisplayName(currentUser.lineDisplayName || "");
      setDepartment(currentUser.department || "");
      setNewPassword("");
      setSaveMessage(null);
    } else {
      setAuthError(null);
      setSaveMessage(null);
    }
  }, [currentUser, open]);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }
      setPassword("");
      onAuthChange(json.user);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lineDisplayName,
          department,
          ...(newPassword.trim() ? { newPassword: newPassword.trim() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSaveMessage(`❌ ${json.error || "บันทึกไม่สำเร็จ"}`);
        return;
      }
      setNewPassword("");
      onAuthChange(json.user);
      setSaveMessage("✅ บันทึกชื่อ LINE และฝ่ายเรียบร้อยแล้ว (เชื่อมโยงประวัติ LINE ให้อัตโนมัติ)");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    onAuthChange(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
            {currentUser ? (
              <>
                <UserCheck className="w-5 h-5 text-emerald-600" />
                โปรไฟล์และผูกชื่อ LINE ของฉัน
              </>
            ) : (
              <>
                <LogIn className="w-5 h-5 text-blue-600" />
                เข้าสู่ระบบทีมงานกีฬา 329
              </>
            )}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!currentUser ? (
          <form onSubmit={handleLogin} className="p-5 space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-800 space-y-1">
              <div className="font-bold">ข้อมูลเข้าสู่ระบบเริ่มต้นสำหรับทีมงาน 56 คน:</div>
              <div>
                • <strong>Username:</strong> รหัสประจำตัวพิมพ์เล็ก เช่น{" "}
                <code className="bg-white px-1.5 py-0.5 rounded">t01</code> –{" "}
                <code className="bg-white px-1.5 py-0.5 rounded">t30</code> (ครู/บุคลากร) หรือ{" "}
                <code className="bg-white px-1.5 py-0.5 rounded">v01</code> –{" "}
                <code className="bg-white px-1.5 py-0.5 rounded">v26</code> (กรรมการหมู่บ้าน)
              </div>
              <div>
                • <strong>รหัสผ่านเริ่มต้น:</strong>{" "}
                <code className="bg-white px-1.5 py-0.5 rounded font-bold">3292027</code>{" "}
                (เปลี่ยนเองได้หลังเข้าสู่ระบบ)
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อผู้ใช้ (Username)
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="เช่น t01, t05, v01"
                required
                className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                รหัสผ่าน (Password)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="รหัสผ่าน"
                required
                className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {authError && (
              <p className="text-xs font-medium text-rose-600">{authError}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบ"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSaveProfile} className="p-5 space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-1">
              <div className="text-sm font-bold text-slate-900">
                {currentUser.fullName}
              </div>
              <div className="text-slate-500">
                Username:{" "}
                <code className="font-mono font-bold text-blue-700">
                  {currentUser.username}
                </code>{" "}
                • {currentUser.position}
              </div>
              <div className="pt-1">
                {currentUser.lineUserId ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                    ✓ เชื่อมบัญชี LINE อัตโนมัติแล้ว
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold">
                    กรอกชื่อที่อยู่ใน LINE ด้านล่างเพื่อผูกกับกลุ่ม LINE
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 inline-flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                ชื่อที่อยู่ใน LINE (LINE Display Name)
              </label>
              <input
                type="text"
                value={lineDisplayName}
                onChange={(e) => setLineDisplayName(e.target.value)}
                placeholder="ใส่ชื่อที่ใช้แสดงใน LINE ให้ตรงเป๊ะ เช่น Sooksun"
                className="w-full text-sm rounded-lg border border-emerald-300 bg-emerald-50/30 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                เมื่อคุณส่งข้อความ/รูป/วิดีโอในกลุ่ม LINE ระบบจะจับคู่ชื่อนี้เข้ากับฝ่ายของคุณอัตโนมัติ
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ฝ่ายรับผิดชอบ
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="เช่น 3. ฝ่ายสถานที่"
                className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 inline-flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                เปลี่ยนรหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="อย่างน้อย 4 ตัวอักษร"
                className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {saveMessage && (
              <p className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                {saveMessage}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="w-4 h-4" />
                ออกจากระบบ
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {submitting ? "กำลังบันทึก..." : "บันทึกการเชื่อมโยง"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
