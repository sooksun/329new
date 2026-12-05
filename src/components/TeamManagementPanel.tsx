"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Users,
  Search,
  Save,
  KeyRound,
  CheckCircle2,
  MessageSquare,
  Plus,
  RefreshCw,
} from "lucide-react";

interface TeamMemberRow {
  id: string;
  fullName: string;
  position: string;
  department: string | null;
  username: string | null;
  role: string;
  lineDisplayName: string | null;
  lineUserId: string | null;
  _count: {
    assignments: number;
    lineLogs: number;
  };
}

interface TeamManagementPanelProps {
  isAdmin: boolean;
  onUpdated: () => Promise<void>;
}

export default function TeamManagementPanel({
  isAdmin,
  onUpdated,
}: TeamManagementPanelProps) {
  const [members, setMembers] = useState<TeamMemberRow[]>([]);
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        department: string;
        lineDisplayName: string;
        username: string;
        role: string;
      }
    >
  >({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Add member form
  const [showAdd, setShowAdd] = useState(false);
  const [newFullName, setNewFullName] = useState("");
  const [newDepartment, setNewDepartment] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newLineName, setNewLineName] = useState("");
  const [newPassword, setNewPassword] = useState("3292027");

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/people", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        const list: TeamMemberRow[] = json.people || [];
        setMembers(list);
        const initDrafts: Record<
          string,
          {
            department: string;
            lineDisplayName: string;
            username: string;
            role: string;
          }
        > = {};
        for (const m of list) {
          initDrafts[m.id] = {
            department: m.department || "",
            lineDisplayName: m.lineDisplayName || "",
            username: m.username || m.id.toLowerCase(),
            role: m.role || "MEMBER",
          };
        }
        setDrafts(initDrafts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const handleSaveRow = async (member: TeamMemberRow) => {
    const d = drafts[member.id];
    if (!d) return;
    setSavingId(member.id);
    try {
      const res = await fetch(`/api/people/${encodeURIComponent(member.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          department: d.department,
          lineDisplayName: d.lineDisplayName,
          username: d.username,
          role: d.role,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice(`❌ ${json.error || "บันทึกไม่สำเร็จ"}`);
        return;
      }
      const extra =
        json.backfilledCount > 0
          ? ` (เชื่อมข้อความ LINE ย้อนหลัง ${json.backfilledCount} รายการ)`
          : "";
      showNotice(`✅ บันทึกข้อมูล ${member.fullName} เรียบร้อย${extra}`);
      await Promise.all([fetchMembers(), onUpdated()]);
    } finally {
      setSavingId(null);
    }
  };

  const handleResetPassword = async (member: TeamMemberRow) => {
    const newPass = prompt(
      `ตั้งรหัสผ่านใหม่สำหรับ ${member.fullName} (Username: ${member.username || member.id.toLowerCase()})`,
      "3292027"
    );
    if (!newPass || newPass.trim().length < 4) return;
    const res = await fetch(`/api/people/${encodeURIComponent(member.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword: newPass.trim() }),
    });
    if (res.ok) {
      showNotice(`🔑 เปลี่ยนรหัสผ่านของ ${member.fullName} เรียบร้อยแล้ว`);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/people", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: newFullName,
        department: newDepartment,
        username: newUsername,
        lineDisplayName: newLineName,
        password: newPassword,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showNotice(`❌ ${json.error || "เพิ่มสมาชิกไม่สำเร็จ"}`);
      return;
    }
    setNewFullName("");
    setNewDepartment("");
    setNewUsername("");
    setNewLineName("");
    setShowAdd(false);
    showNotice(`✅ เพิ่มสมาชิก ${json.person.fullName} เรียบร้อยแล้ว`);
    await Promise.all([fetchMembers(), onUpdated()]);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.fullName.toLowerCase().includes(q) ||
        (m.username || "").toLowerCase().includes(q) ||
        (m.department || "").toLowerCase().includes(q) ||
        (m.lineDisplayName || "").toLowerCase().includes(q)
    );
  }, [members, search]);

  const linkedCount = members.filter(
    (m) => m.lineUserId || m.lineDisplayName
  ).length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-800 via-blue-800 to-teal-700 rounded-2xl p-5 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 bg-white/15 px-3 py-1 rounded-full text-xs font-medium">
            <Users className="w-3.5 h-3.5" />
            จัดการบัญชีทีมงาน (Username / Password) & ผูกชื่อ LINE
          </div>
          <h2 className="text-xl font-bold">
            รายชื่อคณะกรรมการและทีมงาน ({members.length} คน)
          </h2>
          <p className="text-blue-100 text-xs sm:text-sm">
            กรอก <strong>&quot;ชื่อที่อยู่ใน LINE&quot;</strong> ของแต่ละคนให้ตรงกับชื่อในกลุ่ม LINE
            เมื่อมีการส่งข้อความ/รูป/วิดีโอเข้ามา ระบบจะผูกกับผู้รายงานและฝ่ายงานให้อัตโนมัติทันที
            (รหัสผ่านเริ่มต้น: <code className="bg-white/20 px-1.5 py-0.5 rounded font-bold">3292027</code>)
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-white/10 border border-white/20 rounded-xl px-4 py-2 text-center">
            <div className="text-xl font-extrabold tabular-nums">
              {linkedCount} / {members.length}
            </div>
            <div className="text-[11px] text-blue-100">ผูกชื่อ LINE แล้ว</div>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white text-indigo-800 text-xs font-bold hover:bg-blue-50 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              เพิ่มสมาชิก
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-md">
          {toast}
        </div>
      )}

      {/* Add Member Form */}
      {showAdd && (
        <form
          onSubmit={handleAddMember}
          className="bg-white rounded-xl border border-indigo-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end"
        >
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ชื่อ-นามสกุล *
            </label>
            <input
              type="text"
              required
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              placeholder="นายสมชาย ใจดี"
              className="w-full text-xs rounded-lg border border-slate-300 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ฝ่ายรับผิดชอบ
            </label>
            <input
              type="text"
              value={newDepartment}
              onChange={(e) => setNewDepartment(e.target.value)}
              placeholder="3. ฝ่ายสถานที่"
              className="w-full text-xs rounded-lg border border-slate-300 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Username *
            </label>
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="เช่น m01"
              className="w-full text-xs rounded-lg border border-slate-300 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ชื่อที่อยู่ใน LINE
            </label>
            <input
              type="text"
              value={newLineName}
              onChange={(e) => setNewLineName(e.target.value)}
              placeholder="ชื่อใน LINE"
              className="w-full text-xs rounded-lg border border-emerald-300 px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              รหัสผ่าน
            </label>
            <input
              type="text"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-300 px-2.5 py-2"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
          >
            บันทึกสมาชิกใหม่
          </button>
        </form>
      )}

      {/* Search & Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อ, Username, ฝ่าย, ชื่อ LINE..."
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="button"
            onClick={fetchMembers}
            className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            รีเฟรช
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
              <tr>
                <th className="px-3 py-3 font-semibold">Username / สิทธิ์</th>
                <th className="px-3 py-3 font-semibold">ชื่อ-นามสกุล / ตำแหน่ง</th>
                <th className="px-3 py-3 font-semibold">ฝ่ายรับผิดชอบ</th>
                <th className="px-3 py-3 font-semibold">ชื่อที่อยู่ใน LINE (สำหรับผูกอัตโนมัติ)</th>
                <th className="px-3 py-3 font-semibold text-center">สถานะ LINE</th>
                {isAdmin && <th className="px-3 py-3 font-semibold text-right">จัดการ</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((m) => {
                const d = drafts[m.id] || {
                  department: m.department || "",
                  lineDisplayName: m.lineDisplayName || "",
                  username: m.username || m.id.toLowerCase(),
                  role: m.role || "MEMBER",
                };
                return (
                  <tr key={m.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 whitespace-nowrap space-y-1">
                      <input
                        type="text"
                        disabled={!isAdmin}
                        value={d.username}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [m.id]: { ...d, username: e.target.value },
                          }))
                        }
                        className="w-20 font-mono font-bold text-blue-700 bg-slate-50 border border-slate-200 rounded px-2 py-1 disabled:opacity-75"
                      />
                      <div>
                        <select
                          disabled={!isAdmin}
                          value={d.role}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [m.id]: { ...d, role: e.target.value },
                            }))
                          }
                          className={`text-[10px] font-bold rounded px-1.5 py-0.5 border ${
                            d.role === "ADMIN"
                              ? "bg-purple-100 text-purple-800 border-purple-200"
                              : d.role === "HEAD"
                              ? "bg-blue-100 text-blue-800 border-blue-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          <option value="ADMIN">ADMIN (ผู้ดูแลระบบ)</option>
                          <option value="HEAD">HEAD (หัวหน้าฝ่าย)</option>
                          <option value="MEMBER">MEMBER (ดูอย่างเดียว)</option>
                        </select>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 min-w-[180px]">
                      <div className="font-bold text-slate-800">{m.fullName}</div>
                      <div className="text-[11px] text-slate-400">
                        {m.position} • {m._count.assignments} ภารกิจ
                      </div>
                    </td>
                    <td className="px-3 py-2.5 min-w-[200px]">
                      <input
                        type="text"
                        disabled={!isAdmin}
                        value={d.department}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [m.id]: { ...d, department: e.target.value },
                          }))
                        }
                        placeholder="ระบุฝ่ายรับผิดชอบ"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-slate-50"
                      />
                    </td>
                    <td className="px-3 py-2.5 min-w-[200px]">
                      <div className="relative">
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-600 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          disabled={!isAdmin}
                          value={d.lineDisplayName}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [m.id]: { ...d, lineDisplayName: e.target.value },
                            }))
                          }
                          placeholder="กรอกชื่อใน LINE ให้ตรง..."
                          className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/30 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-75"
                        />
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-center whitespace-nowrap">
                      {m.lineUserId ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          เชื่อมแล้ว ({m._count.lineLogs})
                        </span>
                      ) : m.lineDisplayName ? (
                        <span className="inline-block px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-semibold">
                          ระบุชื่อ LINE แล้ว
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[10px]">
                          ยังไม่ผูก
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSaveRow(m)}
                            disabled={savingId === m.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-50"
                          >
                            <Save className="w-3.5 h-3.5" />
                            {savingId === m.id ? "..." : "บันทึก"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetPassword(m)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-amber-700 hover:bg-amber-50"
                            title="เปลี่ยน/รีเซ็ตรหัสผ่าน"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
