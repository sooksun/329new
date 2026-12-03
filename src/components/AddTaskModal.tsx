"use client";

import React, { useState } from "react";
import { X, Plus, Trash2, Loader2 } from "lucide-react";
import { CommitteeItem } from "@/types/project";
import ThaiDateTimePicker from "@/components/ThaiDateTimePicker";

interface AddTaskModalProps {
  open: boolean;
  committees: CommitteeItem[];
  onClose: () => void;
  onCreated: () => Promise<void>;
}

interface SubtaskDraft {
  title: string;
  weight: number;
  isUnitBased: boolean;
  targetUnits: number;
  unitLabel: string;
}

export default function AddTaskModal({
  open,
  committees,
  onClose,
  onCreated,
}: AddTaskModalProps) {
  const [id, setId] = useState("");
  const [committeeId, setCommitteeId] = useState(committees[0]?.id || "C1");
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [weightInCommittee, setWeightInCommittee] = useState(5);
  const [dueDate, setDueDate] = useState("2027-03-15T10:00:00.000Z");
  const [subtasks, setSubtasks] = useState<SubtaskDraft[]>([
    { title: "สำรวจและเก็บข้อมูล", weight: 15, isUnitBased: false, targetUnits: 1, unitLabel: "งาน" },
    { title: "วางแผนและเตรียมการ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "งาน" },
    { title: "ลงมือปฏิบัติ (ระบุจำนวนจุด/หน่วย)", weight: 45, isUnitBased: true, targetUnits: 5, unitLabel: "จุด" },
    { title: "ติดตั้ง ตรวจสอบ และส่งมอบ", weight: 20, isUnitBased: false, targetUnits: 1, unitLabel: "งาน" },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const totalSubtaskWeight = subtasks.reduce((s, x) => s + (Number(x.weight) || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!id.trim() || !title.trim()) {
      setError("กรุณากรอกรหัสภารกิจและชื่อภารกิจ");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: id.trim(),
          committeeId,
          title: title.trim(),
          department: department.trim() || "ฝ่ายดำเนินงาน",
          weightInCommittee,
          dueDate,
          subtasks: subtasks.filter((s) => s.title.trim()),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "สร้างภารกิจไม่สำเร็จ");
        return;
      }

      setId("");
      setTitle("");
      setDepartment("");
      await onCreated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h3 className="text-base font-bold text-slate-900">
            เพิ่มภารกิจใหม่เข้าโครงการ
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                รหัสภารกิจ *
              </label>
              <input
                type="text"
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="เช่น P2-15"
                required
                className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                คณะทำงานหลัก *
              </label>
              <select
                value={committeeId}
                onChange={(e) => setCommitteeId(e.target.value)}
                className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {committees.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} - {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              ชื่อภารกิจ *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น จัดทำป้ายบอกทางเข้าสนามแข่งขัน"
              required
              className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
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
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                น้ำหนักในคณะ (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={weightInCommittee}
                onChange={(e) => setWeightInCommittee(Number(e.target.value))}
                className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                เดดไลน์ (พ.ศ.)
              </label>
              <ThaiDateTimePicker
                value={dueDate}
                onChange={(iso) => setDueDate(iso)}
                align="right"
              />
            </div>
          </div>

          {/* Subtasks builder */}
          <div className="pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">
                ขั้นตอนย่อย (น้ำหนักรวมปัจจุบัน:{" "}
                <span
                  className={
                    totalSubtaskWeight === 100
                      ? "text-emerald-600"
                      : "text-amber-600"
                  }
                >
                  {totalSubtaskWeight}%
                </span>
                )
              </span>
              <button
                type="button"
                onClick={() =>
                  setSubtasks((prev) => [
                    ...prev,
                    {
                      title: "",
                      weight: 0,
                      isUnitBased: false,
                      targetUnits: 1,
                      unitLabel: "จุด",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
              >
                <Plus className="w-3.5 h-3.5" />
                เพิ่มขั้นตอน
              </button>
            </div>

            <div className="space-y-2">
              {subtasks.map((st, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={st.title}
                    onChange={(e) =>
                      setSubtasks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, title: e.target.value } : item
                        )
                      )
                    }
                    placeholder="ชื่อขั้นตอนย่อย"
                    className="col-span-12 sm:col-span-5 text-xs rounded border border-slate-300 bg-white px-2 py-1.5"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={st.weight}
                    onChange={(e) =>
                      setSubtasks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, weight: Number(e.target.value) } : item
                        )
                      )
                    }
                    placeholder="%"
                    title="น้ำหนัก %"
                    className="col-span-3 sm:col-span-2 text-xs rounded border border-slate-300 bg-white px-2 py-1.5"
                  />
                  <label className="col-span-4 sm:col-span-2 flex items-center gap-1 text-[11px] text-slate-600">
                    <input
                      type="checkbox"
                      checked={st.isUnitBased}
                      onChange={(e) =>
                        setSubtasks((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  isUnitBased: e.target.checked,
                                  targetUnits: e.target.checked
                                    ? Math.max(2, item.targetUnits)
                                    : 1,
                                }
                              : item
                          )
                        )
                      }
                    />
                    นับหน่วย
                  </label>
                  {st.isUnitBased ? (
                    <input
                      type="number"
                      min={1}
                      value={st.targetUnits}
                      onChange={(e) =>
                        setSubtasks((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, targetUnits: Number(e.target.value) }
                              : item
                          )
                        )
                      }
                      title="จำนวนหน่วยเป้าหมาย"
                      className="col-span-3 sm:col-span-2 text-xs rounded border border-slate-300 bg-white px-2 py-1.5"
                    />
                  ) : (
                    <span className="col-span-3 sm:col-span-2 text-[11px] text-slate-400 text-center">
                      ติ๊กถูก
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setSubtasks((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-2 sm:col-span-1 text-slate-400 hover:text-rose-600 flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              สร้างภารกิจ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
