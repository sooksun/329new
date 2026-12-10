"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Plus,
  Minus,
  CheckSquare,
  Square,
  Upload,
  Link as LinkIcon,
  Save,
  Loader2,
  Clock,
  Crown,
  Users,
  UserPlus,
} from "lucide-react";
import {
  calculateTaskProgress,
  deriveAutoStatus,
  STATUS_LABELS,
  TaskStatus,
  VALID_STATUSES,
} from "@/lib/scoring";
import {
  AssignmentType,
  PersonItem,
  SubtaskItem,
  TaskItem,
} from "@/types/project";
import ThaiDateTimePicker, {
  formatThaiDateTimeBE,
} from "@/components/ThaiDateTimePicker";
import MediaPreviewCard from "@/components/MediaPreviewCard";

interface TaskDetailModalProps {
  task: TaskItem | null;
  people: PersonItem[];
  canEdit?: boolean;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

interface DraftAssignment {
  personId: string;
  assignmentType: AssignmentType;
  roleTitle: string;
}

export default function TaskDetailModal({
  task,
  people,
  canEdit = false,
  onClose,
  onUpdated,
}: TaskDetailModalProps) {
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [status, setStatus] = useState<TaskStatus>("NOT_STARTED");
  const [dueDate, setDueDate] = useState<string>("");
  const [assignments, setAssignments] = useState<DraftAssignment[]>([]);
  const [selectedHeadId, setSelectedHeadId] = useState<string>("");
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("");
  const [manualStatusChanged, setManualStatusChanged] = useState(false);
  const [saving, setSaving] = useState(false);

  // Evidence Upload State (File or External Link)
  const [evidenceMode, setEvidenceMode] = useState<"file" | "link">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [uploadedBy, setUploadedBy] = useState("");
  const [note, setNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (task) {
      setSubtasks(task.subtasks.map((s) => ({ ...s })));
      setStatus(task.status);
      setDueDate(task.dueDate);
      setAssignments(
        (task.assignments ?? []).map((a) => ({
          personId: a.personId,
          assignmentType: a.assignmentType,
          roleTitle: a.roleTitle,
        }))
      );
      setSelectedHeadId("");
      setSelectedTeacherId("");
      setManualStatusChanged(false);
      setSelectedFile(null);
      setNote("");
      setUploadError(null);
    }
  }, [task]);

  if (!task) return null;

  const peopleMap = new Map(people.map((p) => [p.id, p]));
  const headAssignments = assignments.filter(
    (a) => a.assignmentType === "COMMITTEE_HEAD"
  );
  const teacherAssignments = assignments.filter(
    (a) => a.assignmentType === "TEACHER"
  );

  const addAssignment = (personId: string, type: AssignmentType) => {
    if (!personId) return;
    setAssignments((prev) => {
      if (
        prev.some((a) => a.personId === personId && a.assignmentType === type)
      ) {
        return prev;
      }
      return [
        ...prev,
        {
          personId,
          assignmentType: type,
          roleTitle:
            type === "COMMITTEE_HEAD" ? "หัวหน้าคณะกรรมการ" : "ครูผู้รับผิดชอบ",
        },
      ];
    });
  };

  const removeAssignment = (personId: string, type: AssignmentType) => {
    setAssignments((prev) =>
      prev.filter(
        (a) => !(a.personId === personId && a.assignmentType === type)
      )
    );
  };

  const liveProgress = calculateTaskProgress(subtasks);
  const previewStatus = manualStatusChanged
    ? status
    : deriveAutoStatus(status, liveProgress);

  const updateUnit = (subtaskId: string, delta: number) => {
    setSubtasks((prev) =>
      prev.map((s) => {
        if (s.id !== subtaskId) return s;
        const next = Math.min(s.targetUnits, Math.max(0, s.completedUnits + delta));
        return { ...s, completedUnits: next };
      })
    );
  };

  const toggleCheck = (subtaskId: string) => {
    setSubtasks((prev) =>
      prev.map((s) => {
        if (s.id !== subtaskId) return s;
        const isDone = s.completedUnits >= s.targetUnits;
        return { ...s, completedUnits: isDone ? 0 : s.targetUnits };
      })
    );
  };

  const handleSaveProgress = async () => {
    setSaving(true);
    try {
      const payload: {
        status?: TaskStatus;
        dueDate?: string;
        subtaskUpdates: { id: string; completedUnits: number }[];
        assignments: DraftAssignment[];
      } = {
        dueDate,
        subtaskUpdates: subtasks.map((s) => ({
          id: s.id,
          completedUnits: s.completedUnits,
        })),
        assignments,
      };

      if (manualStatusChanged) {
        payload.status = status;
      }

      const res = await fetch(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "บันทึกไม่สำเร็จ");
        return;
      }

      await onUpdated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (evidenceMode === "link") {
      if (!linkUrl.trim() || !/^https?:\/\//i.test(linkUrl.trim())) {
        setUploadError(
          "กรุณาวางลิงก์ YouTube, TikTok หรือ Google Drive ที่ขึ้นต้นด้วย https://"
        );
        return;
      }
      setUploading(true);
      try {
        const res = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            taskId: task.id,
            linkUrl: linkUrl.trim(),
            title: linkTitle.trim(),
            uploadedBy: uploadedBy || "ทีมเยาวชน/กรรมการ",
            note,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setUploadError(err.error || "บันทึกลิงก์ไม่สำเร็จ");
          return;
        }
        setLinkUrl("");
        setLinkTitle("");
        setNote("");
        await onUpdated();
      } finally {
        setUploading(false);
      }
      return;
    }

    if (!selectedFile) {
      setUploadError("กรุณาเลือกไฟล์รูปภาพ, PDF, Word หรือ Excel ก่อน");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("taskId", task.id);
      formData.append("uploadedBy", uploadedBy || "ทีมเยาวชน/กรรมการ");
      formData.append("note", note);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setUploadError(err.error || "อัปโหลดไฟล์ไม่สำเร็จ");
        return;
      }

      setSelectedFile(null);
      setNote("");
      await onUpdated();
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteEvidence = async (evidenceId: string) => {
    if (!confirm("ต้องการลบไฟล์หลักฐานนี้ใช่หรือไม่?")) return;
    const res = await fetch(`/api/evidence/${encodeURIComponent(evidenceId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await onUpdated();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                {task.id}
              </span>
              <span className="text-xs text-slate-500">{task.department}</span>
              <span className="text-xs text-slate-300">•</span>
              <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                <Clock className="w-3 h-3 shrink-0" />
                บันทึกล่าสุด:{" "}
                {task.lastRecordedAt
                  ? formatThaiDateTimeBE(task.lastRecordedAt)
                  : "ยังไม่เคยบันทึก"}
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mt-1">
              {task.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-6 flex-1">
          {!canEdit && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 font-medium">
              โหมดดูข้อมูลอย่างเดียว — กรุณาเข้าสู่ระบบด้วยบัญชี <strong>ผู้ดูแลระบบ (Admin)</strong> หรือ <strong>หัวหน้าฝ่ายงาน (Head)</strong> เพื่อแก้ไขและบันทึกข้อมูล
            </div>
          )}
          {/* Two-Sided Assignees Box (หัวหน้าคณะกรรมการ & ครูผู้รับผิดชอบ) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* ฝ่ายที่ 1: หัวหน้าคณะกรรมการที่รับผิดชอบ */}
            <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-800">
                  <Crown className="w-4 h-4 text-purple-600" />
                  หัวหน้าคณะกรรมการที่รับผิดชอบ ({headAssignments.length})
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {headAssignments.length === 0 ? (
                  <span className="text-xs text-slate-400">ยังไม่ได้ระบุ</span>
                ) : (
                  headAssignments.map((a) => {
                    const p = peopleMap.get(a.personId);
                    return (
                      <span
                        key={`${a.personId}-head`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-purple-200 text-xs text-purple-900 shadow-2xs"
                        title={a.roleTitle}
                      >
                        <span className="font-medium">
                          {p?.fullName || a.personId}
                        </span>
                        <span className="text-[10px] text-purple-500">
                          ({a.roleTitle})
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              removeAssignment(a.personId, "COMMITTEE_HEAD")
                            }
                            className="text-purple-400 hover:text-rose-600 ml-0.5"
                            title="นำออก"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    );
                  })
                )}
              </div>

              {canEdit && (
                <div className="flex items-center gap-1.5 pt-1">
                  <select
                    value={selectedHeadId}
                    onChange={(e) => setSelectedHeadId(e.target.value)}
                    className="flex-1 text-xs rounded-lg border border-purple-200 bg-white px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-purple-500"
                  >
                    <option value="">+ เพิ่มหัวหน้าคณะ/กรรมการหมู่บ้าน...</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.position})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedHeadId}
                    onClick={() => {
                      addAssignment(selectedHeadId, "COMMITTEE_HEAD");
                      setSelectedHeadId("");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 disabled:opacity-40"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    เพิ่ม
                  </button>
                </div>
              )}
            </div>

            {/* ฝ่ายที่ 2: ครูผู้รับผิดชอบ */}
            <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-800">
                  <Users className="w-4 h-4 text-blue-600" />
                  ครูผู้รับผิดชอบ ({teacherAssignments.length})
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {teacherAssignments.length === 0 ? (
                  <span className="text-xs text-slate-400">ยังไม่ได้ระบุ</span>
                ) : (
                  teacherAssignments.map((a) => {
                    const p = peopleMap.get(a.personId);
                    return (
                      <span
                        key={`${a.personId}-teacher`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-blue-200 text-xs text-blue-900 shadow-2xs"
                        title={a.roleTitle}
                      >
                        <span className="font-medium">
                          {p?.fullName || a.personId}
                        </span>
                        <span className="text-[10px] text-blue-500">
                          ({a.roleTitle})
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              removeAssignment(a.personId, "TEACHER")
                            }
                            className="text-blue-400 hover:text-rose-600 ml-0.5"
                            title="นำออก"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    );
                  })
                )}
              </div>

              {canEdit && (
                <div className="flex items-center gap-1.5 pt-1">
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => setSelectedTeacherId(e.target.value)}
                    className="flex-1 text-xs rounded-lg border border-blue-200 bg-white px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="">+ เพิ่มครูผู้รับผิดชอบ...</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.position})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedTeacherId}
                    onClick={() => {
                      addAssignment(selectedTeacherId, "TEACHER");
                      setSelectedTeacherId("");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    เพิ่ม
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Live Score & Status Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center justify-between text-sm mb-1.5">
                <span className="font-semibold text-slate-700">
                  คะแนนความคืบหน้าภารกิจนี้
                </span>
                <span className="text-xl font-extrabold text-blue-700 tabular-nums">
                  {liveProgress}%
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${liveProgress}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                สถานะที่จะบันทึก:{" "}
                <strong className="text-slate-700">
                  {STATUS_LABELS[previewStatus]}
                </strong>{" "}
                (เลื่อนอัตโนมัติตาม % ยกเว้นเลือกสถานะเอง)
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:w-[410px] shrink-0">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  เดดไลน์ (วันและเวลา พ.ศ.)
                </label>
                {canEdit ? (
                  <ThaiDateTimePicker
                    value={dueDate || task.dueDate}
                    onChange={(iso) => setDueDate(iso)}
                    align="right"
                  />
                ) : (
                  <div className="w-full text-sm rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700 font-medium">
                    {formatThaiDateTimeBE(dueDate || task.dueDate)}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {canEdit ? "เปลี่ยนสถานะคัมบัง (ไม่บังคับ)" : "สถานะคัมบัง"}
                </label>
                {canEdit ? (
                  <select
                    value={previewStatus}
                    onChange={(e) => {
                      setStatus(e.target.value as TaskStatus);
                      setManualStatusChanged(true);
                    }}
                    className="w-full text-sm rounded-lg border border-slate-300 bg-white px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {VALID_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="w-full text-sm rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700 font-semibold">
                    {STATUS_LABELS[previewStatus]}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Subtasks List */}
          <div>
            <h4 className="text-sm font-bold text-slate-800 mb-2.5">
              ขั้นตอนย่อยและค่าน้ำหนักคะแนน (รวม 100%)
            </h4>
            <div className="space-y-2.5">
              {subtasks.map((st) => {
                const earned =
                  Math.round(
                    ((st.completedUnits / Math.max(1, st.targetUnits)) *
                      st.weight) *
                      100
                  ) / 100;
                const isDone = st.completedUnits >= st.targetUnits;

                return (
                  <div
                    key={st.id}
                    className={`p-3.5 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isDone
                        ? "bg-emerald-50/60 border-emerald-200"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 flex-1">
                      {!st.isUnitBased && (
                        canEdit ? (
                          <button
                            type="button"
                            onClick={() => toggleCheck(st.id)}
                            className="mt-0.5 text-blue-600 hover:text-blue-800 shrink-0"
                          >
                            {isDone ? (
                              <CheckSquare className="w-5 h-5 text-emerald-600" />
                            ) : (
                              <Square className="w-5 h-5 text-slate-400" />
                            )}
                          </button>
                        ) : (
                          <span className="mt-0.5 shrink-0">
                            {isDone ? (
                              <CheckSquare className="w-5 h-5 text-emerald-600" />
                            ) : (
                              <Square className="w-5 h-5 text-slate-300" />
                            )}
                          </span>
                        )
                      )}
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            isDone ? "text-emerald-900" : "text-slate-800"
                          }`}
                        >
                          {st.title}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                          <span>น้ำหนัก {st.weight}%</span>
                          <span>•</span>
                          <span className="font-semibold text-blue-700">
                            ได้แล้ว {earned}%
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Controls */}
                    {st.isUnitBased ? (
                      canEdit ? (
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => updateUnit(st.id, -1)}
                            disabled={st.completedUnits <= 0}
                            className="w-8 h-8 rounded-lg border border-slate-300 bg-white flex items-center justify-center hover:bg-slate-100 disabled:opacity-40"
                            aria-label="ลดจำนวน"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <div className="min-w-[82px] text-center text-sm font-bold text-slate-800 tabular-nums">
                            {st.completedUnits} / {st.targetUnits}{" "}
                            <span className="text-xs font-normal text-slate-500">
                              {st.unitLabel}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => updateUnit(st.id, 1)}
                            disabled={st.completedUnits >= st.targetUnits}
                            className="w-8 h-8 rounded-lg border border-blue-600 bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 disabled:opacity-40"
                            aria-label="เพิ่มจำนวน"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700 tabular-nums shrink-0 self-end sm:self-center">
                          {st.completedUnits} / {st.targetUnits} {st.unitLabel}
                        </div>
                      )
                    ) : canEdit ? (
                      <button
                        type="button"
                        onClick={() => toggleCheck(st.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 self-end sm:self-center transition ${
                          isDone
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {isDone ? "เสร็จแล้ว" : "ทำเครื่องหมายเสร็จ"}
                      </button>
                    ) : (
                      <span
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 self-end sm:self-center ${
                          isDone
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {isDone ? "เสร็จแล้ว" : "รอดำเนินการ"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Evidence Upload & Gallery */}
          <div className="border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h4 className="text-sm font-bold text-slate-800">
                หลักฐานและสื่อประกอบงาน ({task.evidences.length} รายการ)
              </h4>
              {canEdit && (
                <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setEvidenceMode("file");
                      setUploadError(null);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition ${
                      evidenceMode === "file"
                        ? "bg-white text-blue-700 shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    ไฟล์ (รูป/PDF/Word/Excel)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEvidenceMode("link");
                      setUploadError(null);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition ${
                      evidenceMode === "link"
                        ? "bg-white text-red-600 shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    ลิงก์ (YouTube/TikTok/Drive)
                  </button>
                </div>
              )}
            </div>

            {canEdit && (
              <form
                onSubmit={handleUploadEvidence}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
              >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    ชื่อผู้รายงาน / ทีมเยาวชน
                  </label>
                  <input
                    type="text"
                    value={uploadedBy}
                    onChange={(e) => setUploadedBy(e.target.value)}
                    placeholder="เช่น ทีมเยาวชนหมู่บ้าน 1"
                    className="w-full text-sm rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    หมายเหตุหน้างาน (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="เช่น คลิปซ้อมพิธีเปิด / ตารางงบประมาณ"
                    className="w-full text-sm rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {evidenceMode === "file" ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    type="file"
                    accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.csv"
                    onChange={(e) =>
                      setSelectedFile(e.target.files?.[0] ?? null)
                    }
                    className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 flex-1"
                  />
                  <button
                    type="submit"
                    disabled={uploading || !selectedFile}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 disabled:opacity-50 shrink-0"
                  >
                    {uploading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    อัปโหลดไฟล์
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="url"
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="วางลิงก์ YouTube, TikTok หรือ Google Drive (https://...)"
                      className="sm:col-span-2 text-sm rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="text"
                      value={linkTitle}
                      onChange={(e) => setLinkTitle(e.target.value)}
                      placeholder="ชื่อเรียก (ไม่บังคับ)"
                      className="text-sm rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={uploading || !linkUrl.trim()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
                    >
                      {uploading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <LinkIcon className="w-4 h-4" />
                      )}
                      บันทึกลิงก์สื่อ
                    </button>
                  </div>
                </div>
              )}

              {uploadError && (
                <p className="text-xs text-rose-600 font-medium">{uploadError}</p>
              )}
              </form>
            )}

            {/* Uploaded Files & Embedded Media List */}
            {task.evidences.length > 0 && (
              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                {task.evidences.map((ev) => (
                  <MediaPreviewCard
                    key={ev.id}
                    fileName={ev.fileName}
                    fileUrl={ev.fileUrl}
                    fileType={ev.fileType}
                    note={ev.note}
                    uploadedBy={ev.uploadedBy}
                    createdAt={ev.createdAt}
                    onDelete={canEdit ? () => handleDeleteEvidence(ev.id) : undefined}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-200/70 transition"
          >
            {canEdit ? "ยกเลิก" : "ปิดหน้าต่าง"}
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={handleSaveProgress}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 shadow-sm transition"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              บันทึกความคืบหน้า ({liveProgress}%)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
