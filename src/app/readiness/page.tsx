"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Trophy,
  ArrowLeft,
  MessageSquare,
  Image as ImageIcon,
  Building2,
  CheckCircle2,
  Clock,
  Crown,
  Users,
  RefreshCw,
  ExternalLink,
  Filter,
  Save,
  Check,
  Trash2,
  Search,
  Sparkles,
  Archive,
  ArchiveRestore,
  LogIn,
  UserCheck,
  Images,
  MapPin,
  Presentation,
} from "lucide-react";
import { formatThaiDateTimeBE } from "@/components/ThaiDateTimePicker";
import { STATUS_LABELS, TaskStatus } from "@/lib/scoring";
import { getMediaKind } from "@/lib/media";
import { LineAttachmentItem } from "@/lib/line-burst";
import MediaPreviewCard from "@/components/MediaPreviewCard";
import AuthProfileModal from "@/components/AuthProfileModal";
import { PersonItem } from "@/types/project";

interface ReadinessCommittee {
  id: string;
  name: string;
  weight: number;
  color: string;
  progress: number;
  totalTasks: number;
  completedTasks: number;
}

interface DeptBreakdownItem {
  department: string;
  totalLogs: number;
  textCount: number;
  mediaCount: number;
  senders: string[];
  lastAt: string;
}

interface ReadinessLog {
  id: string;
  senderName: string;
  senderDepartment: string | null;
  senderPerson?: { id: string; fullName: string; position: string } | null;
  messageType: string;
  textContent: string | null;
  fileName: string | null;
  fileUrl: string | null;
  fileType: string | null;
  attachments?: LineAttachmentItem[];
  isArchived?: boolean;
  archivedAt?: string | null;
  createdAt: string;
  matchedTask?: {
    id: string;
    title: string;
    department: string;
    progress: number;
    status: string;
    committeeId: string;
  } | null;
}

interface ReadinessTask {
  id: string;
  committeeId: string;
  committeeName: string;
  committeeColor: string;
  title: string;
  department: string;
  progress: number;
  status: TaskStatus;
  dueDate: string;
  lastRecordedAt: string | null;
  heads: string[];
  teachers: string[];
  evidences: {
    id: string;
    fileName: string;
    fileUrl: string;
    fileType: string;
    note: string | null;
    uploadedBy: string;
    createdAt: string;
  }[];
  lineLogs: ReadinessLog[];
}

interface TaskOption {
  id: string;
  title: string;
  department: string;
  committeeId: string;
  committeeName: string;
}

interface ReadinessResponse {
  overallProgress: number;
  committees: ReadinessCommittee[];
  stats: {
    totalLineLogs: number;
    totalPhotos: number;
    activeTasksCount: number;
    totalDepartmentsReporting: number;
  };
  departmentBreakdown: DeptBreakdownItem[];
  activeTasks: ReadinessTask[];
  recentLogs: ReadinessLog[];
  photos: ReadinessLog[];
  mediaItems?: ReadinessLog[];
  allTaskOptions?: TaskOption[];
}

export default function ReadinessPage() {
  const [data, setData] = useState<ReadinessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCommittee, setSelectedCommittee] = useState("ALL");
  const [selectedDept, setSelectedDept] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMediaKind, setSelectedMediaKind] = useState("ALL");
  const [draftTaskMap, setDraftTaskMap] = useState<Record<string, string>>({});
  const [savingLogId, setSavingLogId] = useState<string | null>(null);
  const [savedLogId, setSavedLogId] = useState<string | null>(null);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);
  const [archivingLogId, setArchivingLogId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [captioning, setCaptioning] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [consolidating, setConsolidating] = useState(false);
  const [captionNotice, setCaptionNotice] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PersonItem | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const isAdmin = currentUser?.role === "ADMIN";
  const canEdit =
    currentUser?.role === "ADMIN" || currentUser?.role === "HEAD";

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/readiness", { cache: "no-store" });
      if (res.ok) {
        const json: ReadinessResponse = await res.json();
        setData(json);
        const nextDrafts: Record<string, string> = {};
        for (const log of json.recentLogs || []) {
          nextDrafts[log.id] = log.matchedTask?.id || "";
        }
        setDraftTaskMap(nextDrafts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const handleAssignTask = async (logId: string) => {
    const chosenTaskId = draftTaskMap[logId] || "";
    setSavingLogId(logId);
    try {
      const res = await fetch(`/api/line/logs/${encodeURIComponent(logId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchedTaskId: chosenTaskId || null }),
      });
      if (res.ok) {
        setSavedLogId(logId);
        setTimeout(() => {
          setSavedLogId((prev) => (prev === logId ? null : prev));
        }, 2500);
        // อัปเดตเฉพาะรายการนั้นใน state แบบ AJAX (ไม่รีเฟรชทั้งหน้า ไม่เด้งขึ้นด้านบน)
        setData((prev) => {
          if (!prev) return prev;
          const chosenOpt = (prev.allTaskOptions ?? []).find(
            (t) => t.id === chosenTaskId
          );
          const nextMatched = chosenOpt
            ? {
                id: chosenOpt.id,
                title: chosenOpt.title,
                department: chosenOpt.department,
                progress: 0,
                status: "IN_PROGRESS",
                committeeId: chosenOpt.committeeId,
              }
            : null;
          const patchLog = (l: ReadinessLog): ReadinessLog =>
            l.id === logId ? { ...l, matchedTask: nextMatched } : l;
          return {
            ...prev,
            recentLogs: prev.recentLogs.map(patchLog),
            photos: prev.photos.map(patchLog),
            mediaItems: prev.mediaItems?.map(patchLog),
          };
        });
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "บันทึกไม่สำเร็จ");
      }
    } finally {
      setSavingLogId(null);
    }
  };

  const handleDeleteLog = async (logId: string, previewLabel: string) => {
    const ok = window.confirm(
      `ยืนยันการลบรายการนี้ใช่หรือไม่?\n\n"${previewLabel.slice(0, 80)}"\n\n(ข้อมูลและไฟล์แนบของรายการนี้จะถูกลบออกจากระบบ)`
    );
    if (!ok) return;

    setDeletingLogId(logId);
    try {
      const res = await fetch(`/api/line/logs/${encodeURIComponent(logId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        // ลบเฉพาะรายการนั้นออกจาก state ทันทีแบบ AJAX (ไม่รีเฟรชทั้งหน้า)
        setData((prev) => {
          if (!prev) return prev;
          const nextRecent = prev.recentLogs.filter((l) => l.id !== logId);
          const nextMedia = (prev.mediaItems ?? []).filter((l) => l.id !== logId);
          const nextPhotos = prev.photos.filter((l) => l.id !== logId);
          return {
            ...prev,
            recentLogs: nextRecent,
            mediaItems: nextMedia,
            photos: nextPhotos,
            stats: {
              ...prev.stats,
              totalLineLogs: Math.max(0, prev.stats.totalLineLogs - 1),
              totalPhotos: nextMedia.length,
            },
          };
        });
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "ลบรายการไม่สำเร็จ");
      }
    } finally {
      setDeletingLogId(null);
    }
  };

  const handleArchiveLog = async (logId: string, archive: boolean) => {
    setArchivingLogId(logId);
    try {
      const res = await fetch(`/api/line/logs/${encodeURIComponent(logId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: archive }),
      });
      if (res.ok) {
        const archivedAt = archive ? new Date().toISOString() : null;
        // อัปเดตเฉพาะแถว/การ์ดนั้นแบบ AJAX ให้ซ่อนไปทันทีโดยไม่รีเฟรชหน้าจอ
        setData((prev) => {
          if (!prev) return prev;
          const patchLog = (l: ReadinessLog): ReadinessLog =>
            l.id === logId
              ? { ...l, isArchived: archive, archivedAt }
              : l;
          return {
            ...prev,
            recentLogs: prev.recentLogs.map(patchLog),
            photos: prev.photos.map(patchLog),
            mediaItems: prev.mediaItems?.map(patchLog),
          };
        });
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "ไม่สามารถจัดเก็บรายการนี้ได้");
      }
    } finally {
      setArchivingLogId(null);
    }
  };

  const handleRunAiCaption = async () => {
    setCaptioning(true);
    setCaptionNotice(null);
    try {
      const res = await fetch("/api/line/ai-caption", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setCaptionNotice(`❌ ${json.error || "ประมวลผลไม่สำเร็จ"}`);
        return;
      }
      const skippedInfo =
        json.skippedCount > 0
          ? ` (ข้าม ${json.skippedCount} รายการเดิมที่เคยประมวลผลแล้วเพื่อประหยัด Token)`
          : "";
      setCaptionNotice(
        json.scanned === 0
          ? `✨ ไม่มีรูป/ไฟล์ใหม่ที่รอจับคู่คำบรรยาย${skippedInfo}`
          : `✨ AI จับคู่คำบรรยายใหม่ ${json.captionedCount} รายการ และผูกภารกิจเพิ่ม ${json.taskLinkedCount} รายการ (ตรวจเฉพาะของใหม่ ${json.scanned} รายการ)${skippedInfo}`
      );
      await fetchData();
    } finally {
      setCaptioning(false);
    }
  };

  const handleRunAiEvaluateProgress = async () => {
    setEvaluating(true);
    setCaptionNotice(null);
    try {
      const res = await fetch("/api/ai/evaluate-progress", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setCaptionNotice(`❌ ${json.error || "ประเมินความคืบหน้าไม่สำเร็จ"}`);
        return;
      }
      const modeText = json.usedAI ? "OpenAI" : "ระบบคำนวณอัตโนมัติ";
      const skippedParts: string[] = [];
      if (json.skippedTasksCount > 0) {
        skippedParts.push(`ข้าม ${json.skippedTasksCount} งานเดิมที่ไม่มีข้อมูลใหม่`);
      }
      if (json.skippedLogsCount > 0) {
        skippedParts.push(`ข้าม ${json.skippedLogsCount} ข้อความเดิม`);
      }
      const saveTokenNote =
        skippedParts.length > 0
          ? ` • ประหยัด Token (${skippedParts.join(", ")})`
          : "";
      setCaptionNotice(
        `📊 ${modeText} จัดกลุ่มใหม่ ${json.groupedLogsCount} รายการ • ประเมินต่อยอด ${json.evaluatedTasksCount} ภารกิจ • อัปเดต % เพิ่ม ${json.updatedTasksCount} ภารกิจ → ความพร้อมรวม ${json.overallProgress}%${saveTokenNote}`
      );
      await fetchData();
    } finally {
      setEvaluating(false);
    }
  };

  const handleConsolidateBurstLogs = async () => {
    const ok = window.confirm(
      "รวมรายการ LINE ที่ผู้ส่งคนเดียวกันส่งติดกันภายใน 1 นาที (นับจากโพสต์ครั้งสุดท้าย) ให้เป็น 1 เรคคอร์ดเดียว พร้อมจัดรูปภาพ/เอกสารเป็นแกลเลอรีเดียวกันใช่หรือไม่?"
    );
    if (!ok) return;
    setConsolidating(true);
    setCaptionNotice(null);
    try {
      const res = await fetch("/api/line/consolidate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ windowMinutes: 1 }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCaptionNotice(`❌ ${json.error || "รวมรายการไม่สำเร็จ"}`);
        return;
      }
      setCaptionNotice(
        json.groupsMerged === 0
          ? `🖼️ ตรวจสอบแล้ว (${json.scanned} รายการ) ไม่พบรายการที่ส่งติดกันภายใน ${json.windowMinutes} นาทีที่ต้องรวมเพิ่ม`
          : `🖼️ รวมรายการซ้ำจาก LINE สำเร็จ: จัดกลุ่มเป็นแกลเลอรี ${json.groupsMerged} ชุด (ยุบรวม ${json.recordsRemoved} เรคคอร์ด, รวมไฟล์แนบ ${json.totalAttachmentsGrouped} รายการ)`
      );
      await fetchData();
    } finally {
      setConsolidating(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((json) => setCurrentUser(json.user ?? null))
      .catch(() => {});
  }, [fetchData]);

  const filteredTasks = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.activeTasks.filter((t) => {
      const matchC =
        selectedCommittee === "ALL" || t.committeeId === selectedCommittee;
      const matchD =
        selectedDept === "ALL" ||
        t.department === selectedDept ||
        t.lineLogs.some((l) => l.senderDepartment === selectedDept);
      const matchQ =
        !q ||
        t.id.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.evidences.some(
          (e) =>
            e.fileName.toLowerCase().includes(q) ||
            (e.note || "").toLowerCase().includes(q)
        ) ||
        t.lineLogs.some(
          (l) =>
            (l.textContent || "").toLowerCase().includes(q) ||
            (l.fileName || "").toLowerCase().includes(q) ||
            l.senderName.toLowerCase().includes(q)
        );
      return matchC && matchD && matchQ;
    });
  }, [data, selectedCommittee, selectedDept, searchQuery]);

  const filteredMedia = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    const list = data.mediaItems ?? data.photos ?? [];
    return list.filter((p) => {
      if (!showArchived && p.isArchived) return false;
      const matchC =
        selectedCommittee === "ALL" ||
        !p.matchedTask ||
        p.matchedTask.committeeId === selectedCommittee;
      const matchD =
        selectedDept === "ALL" ||
        p.senderDepartment === selectedDept ||
        p.matchedTask?.department === selectedDept;
      const kind = getMediaKind(p.fileType, p.fileName, p.fileUrl);
      const matchKind =
        selectedMediaKind === "ALL" || kind === selectedMediaKind;
      const matchQ =
        !q ||
        (p.fileName || "").toLowerCase().includes(q) ||
        (p.textContent || "").toLowerCase().includes(q) ||
        (p.senderPerson?.fullName || p.senderName).toLowerCase().includes(q) ||
        (p.senderDepartment || "").toLowerCase().includes(q) ||
        (p.matchedTask?.id || "").toLowerCase().includes(q) ||
        (p.matchedTask?.title || "").toLowerCase().includes(q);
      return matchC && matchD && matchKind && matchQ;
    });
  }, [data, selectedCommittee, selectedDept, selectedMediaKind, searchQuery, showArchived]);

  const filteredTextLogs = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.recentLogs.filter((l) => {
      if (!l.textContent) return false;
      if (!showArchived && l.isArchived) return false;
      const matchC =
        selectedCommittee === "ALL" ||
        !l.matchedTask ||
        l.matchedTask.committeeId === selectedCommittee;
      const matchD =
        selectedDept === "ALL" ||
        l.senderDepartment === selectedDept ||
        l.matchedTask?.department === selectedDept;
      const matchQ =
        !q ||
        l.textContent.toLowerCase().includes(q) ||
        (l.fileName || "").toLowerCase().includes(q) ||
        (l.senderPerson?.fullName || l.senderName).toLowerCase().includes(q) ||
        (l.senderDepartment || "").toLowerCase().includes(q) ||
        (l.matchedTask?.id || "").toLowerCase().includes(q) ||
        (l.matchedTask?.title || "").toLowerCase().includes(q);
      return matchC && matchD && matchQ;
    });
  }, [data, selectedCommittee, selectedDept, searchQuery, showArchived]);

  const archivedCount = useMemo(
    () => (data?.recentLogs ?? []).filter((l) => l.isArchived).length,
    [data]
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 p-0.5 flex items-center justify-center shadow-xs shrink-0 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-329.png"
                alt="329 Thai-Yunnan Games Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                รายงานความพร้อมการเตรียมงาน กีฬา 329 พญาไพรเกมส์ 2027
              </h1>
              <p className="text-xs text-slate-500">
                อัปเดตภาพถ่ายและผลการดำเนินงานจริงจากกลุ่ม LINE คณะกรรมการทุกฝ่าย
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canEdit && (
              <>
                <button
                  type="button"
                  disabled={evaluating || captioning}
                  onClick={handleRunAiEvaluateProgress}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition shadow-xs"
                  title="ให้ AI จัดกลุ่มข้อมูลที่ยังไม่เข้าภารกิจและประเมินร้อยละ (%) ความคืบหน้าของทุกภารกิจที่มีหลักฐาน"
                >
                  <CheckCircle2
                    className={`w-4 h-4 ${evaluating ? "animate-spin" : ""}`}
                  />
                  <span className="hidden sm:inline">
                    {evaluating ? "AI กำลังประเมิน %..." : "AI ประเมิน % งาน"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={captioning || evaluating || consolidating}
                  onClick={handleRunAiCaption}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition shadow-xs"
                  title="ให้ AI จับคู่ข้อความของผู้ส่งคนเดียวกันในเวลาใกล้เคียงกันมาสร้างคำบรรยายใต้รูป/ไฟล์"
                >
                  <Sparkles className={`w-4 h-4 ${captioning ? "animate-spin" : ""}`} />
                  <span className="hidden sm:inline">
                    {captioning ? "AI กำลังจับคู่..." : "AI จับคู่คำบรรยายรูป"}
                  </span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    disabled={consolidating || captioning || evaluating}
                    onClick={handleConsolidateBurstLogs}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 text-white text-xs sm:text-sm font-semibold hover:bg-amber-700 disabled:opacity-50 transition shadow-xs"
                    title="รวมข้อความและรูปภาพ/เอกสารที่ผู้ส่งคนเดียวกันส่งติดกันภายใน 1 นาที (นับจากโพสต์ครั้งสุดท้าย) ให้เหลือ 1 เรคคอร์ดเป็นแกลเลอรีเดียว"
                  >
                    <Images className={`w-4 h-4 ${consolidating ? "animate-spin" : ""}`} />
                    <span className="hidden md:inline">
                      {consolidating ? "กำลังรวม..." : "รวมเป็นแกลเลอรี"}
                    </span>
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${
                currentUser
                  ? "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {currentUser ? (
                <>
                  <UserCheck className="w-4 h-4 text-indigo-600" />
                  <span className="hidden md:inline max-w-[110px] truncate">
                    {currentUser.fullName.replace(/^(นาย|นางสาว|นาง|ว่าที่\s*ร\.ต\.หญิง)\s*/, "")}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span className="hidden md:inline">เข้าสู่ระบบ</span>
                </>
              )}
            </button>
            <button
              onClick={fetchData}
              className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              title="รีเฟรช"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <Link
              href="/ai-summary"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-xs sm:text-sm font-semibold hover:bg-indigo-100 transition"
              title="สรุปผลการดำเนินงานแบบ Canvas 2D โดย AI"
            >
              <Presentation className="w-4 h-4" />
              <span className="hidden sm:inline">สรุป Canvas AI</span>
            </Link>
            <Link
              href="/map"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs sm:text-sm font-semibold hover:bg-amber-100 transition"
              title="เปิดแผนที่พิกัดจุดแข่งขัน ที่พัก และจุดจอดรถ"
            >
              <MapPin className="w-4 h-4" />
              <span className="hidden sm:inline">แผนที่พิกัด</span>
            </Link>
            <Link
              href="/timeline"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-800 text-xs sm:text-sm font-semibold hover:bg-blue-100 transition"
              title="เปิดหน้าไทม์ไลน์การทำงานแบบเรียงลำดับเวลา"
            >
              <Clock className="w-4 h-4" />
              <span className="hidden sm:inline">ไทม์ไลน์</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              กลับหน้าระบบจัดการ
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 flex-1">
        {loading || !data ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
            <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
            <p className="text-sm font-medium">กำลังโหลดรายงานความพร้อมจาก LINE...</p>
          </div>
        ) : (
          <>
            {captionNotice && (
              <div className="bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs sm:text-sm font-medium px-4 py-3 rounded-xl">
                {captionNotice}
              </div>
            )}
            {/* Hero Overall Readiness */}
            <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-emerald-800 rounded-2xl p-6 text-white shadow-md">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 bg-white/15 px-3 py-1 rounded-full text-xs font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    Live Readiness Board • กีฬา 329 ต้านภัยยาเสพติด ครั้งที่ 31
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold">
                    ความพร้อมรวมทั้งโครงการ {data.overallProgress.toFixed(1)}%
                  </h2>
                  <p className="text-blue-100 text-sm">
                    รวบรวมความเคลื่อนไหว ข้อความ และภาพถ่ายหน้างานจากกลุ่ม LINE
                    ของคณะกรรมการและทีมเยาวชนแบบเรียลไทม์
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 shrink-0">
                  <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-2.5 text-center">
                    <div className="text-2xl font-extrabold tabular-nums">
                      {data.stats.totalLineLogs}
                    </div>
                    <div className="text-[11px] text-blue-100">รายงานจาก LINE</div>
                  </div>
                  <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-2.5 text-center">
                    <div className="text-2xl font-extrabold tabular-nums">
                      {data.stats.totalPhotos}
                    </div>
                    <div className="text-[11px] text-blue-100">รูป/วิดีโอ/ไฟล์</div>
                  </div>
                </div>
              </div>

              <div className="mt-5 w-full h-3 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-300 via-emerald-300 to-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, data.overallProgress)}%` }}
                />
              </div>

              {/* 4 Committees Mini Bars */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.committees.map((c) => (
                  <div
                    key={c.id}
                    className="bg-white/10 border border-white/15 rounded-xl p-3"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold truncate pr-2">
                        {c.id}: {c.name.replace("คณะ", "")}
                      </span>
                      <span className="font-bold tabular-nums">
                        {c.progress.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-300 rounded-full"
                        style={{ width: `${c.progress}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Department Summary Strip */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-base font-bold text-slate-800 inline-flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  สรุปการส่งรายงานจาก LINE แยกตามฝ่าย ({data.departmentBreakdown.length} ฝ่าย)
                </h3>
                {selectedDept !== "ALL" && (
                  <button
                    onClick={() => setSelectedDept("ALL")}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    แสดงทุกฝ่าย
                  </button>
                )}
              </div>

              {data.departmentBreakdown.length === 0 ? (
                <p className="text-sm text-slate-400 py-4 text-center">
                  ยังไม่มีรายงานส่งเข้ามาจากกลุ่ม LINE
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {data.departmentBreakdown.map((d) => {
                    const active = selectedDept === d.department;
                    return (
                      <button
                        key={d.department}
                        type="button"
                        onClick={() =>
                          setSelectedDept(active ? "ALL" : d.department)
                        }
                        className={`text-left p-3.5 rounded-xl border transition ${
                          active
                            ? "bg-blue-50 border-blue-400 ring-1 ring-blue-400"
                            : "bg-slate-50/70 border-slate-200 hover:border-blue-300"
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-800 truncate">
                          {d.department}
                        </div>
                        <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                            {d.textCount} ข้อความ
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                            {d.mediaCount} รูป/ไฟล์
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400 truncate">
                          ผู้รายงาน: {d.senders.join(", ")}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-3">
              <div className="flex flex-col md:flex-row md:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาชื่อไฟล์, ข้อความรายงาน, ชื่อผู้ส่ง, ฝ่าย หรือรหัสภารกิจ (เช่น PDF, ห้องน้ำ, P1-18)..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <select
                  value={selectedMediaKind}
                  onChange={(e) => setSelectedMediaKind(e.target.value)}
                  className="text-xs sm:text-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 md:w-52"
                >
                  <option value="ALL">ประเภทไฟล์/สื่อทั้งหมด</option>
                  <option value="image">รูปภาพ</option>
                  <option value="video">วิดีโอ (MP4)</option>
                  <option value="youtube">YouTube</option>
                  <option value="tiktok">TikTok</option>
                  <option value="gdrive">Google Drive</option>
                  <option value="pdf">เอกสาร PDF</option>
                  <option value="word">เอกสาร Word</option>
                  <option value="excel">ตาราง Excel</option>
                  <option value="powerpoint">สไลด์ PowerPoint</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1">
                  <Filter className="w-3.5 h-3.5" />
                  กรองตามคณะทำงาน:
                </span>
                <button
                  onClick={() => setSelectedCommittee("ALL")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    selectedCommittee === "ALL"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  ทั้งหมด ({data.activeTasks.length} ภารกิจที่มีความเคลื่อนไหว)
                </button>
                {data.committees.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCommittee(c.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      selectedCommittee === c.id
                        ? "text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                    style={
                      selectedCommittee === c.id
                        ? { backgroundColor: c.color }
                        : undefined
                    }
                  >
                    {c.id}: {c.name.replace("คณะ", "")}
                  </button>
                ))}
              </div>
            </div>

            {/* Latest LINE Text Messages Feed (ALWAYS visible at top; controls only for Admin/Head) */}
            {(filteredTextLogs.length > 0 || (isAdmin && archivedCount > 0)) && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-800 inline-flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-blue-600" />
                    ข้อความรายงานจากกลุ่ม LINE ({filteredTextLogs.length} ข้อความ)
                  </h3>
                  {isAdmin && archivedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowArchived((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        showArchived
                          ? "bg-amber-50 border-amber-300 text-amber-800"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <Archive className="w-3.5 h-3.5" />
                      {showArchived
                        ? "ซ่อนรายการที่จัดเก็บแล้ว"
                        : `ดูรายการที่จัดเก็บแล้ว (${archivedCount})`}
                    </button>
                  )}
                </div>
                <div className="space-y-2.5">
                  {filteredTextLogs.slice(0, 40).map((log) => {
                    const currentVal =
                      draftTaskMap[log.id] ?? log.matchedTask?.id ?? "";
                    const isSaving = savingLogId === log.id;
                    const isSaved = savedLogId === log.id;
                    const isArchiving = archivingLogId === log.id;

                    return (
                      <div
                        key={log.id}
                        className={`rounded-xl border p-3.5 text-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                          log.isArchived
                            ? "border-amber-200 bg-amber-50/40"
                            : "border-slate-200 bg-slate-50/70"
                        }`}
                      >
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                            TEXT
                          </div>
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900">
                                {log.senderPerson?.fullName || log.senderName}
                              </span>
                              {log.senderDepartment && (
                                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-semibold">
                                  {log.senderDepartment}
                                </span>
                              )}
                              {log.matchedTask ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                                  {log.matchedTask.id}: {log.matchedTask.title}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-semibold">
                                  รอจัดเข้าภารกิจ
                                </span>
                              )}
                              {log.isArchived && (
                                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                                  จัดเก็บในระบบแล้ว
                                </span>
                              )}
                              <span className="text-[11px] text-slate-400 tabular-nums">
                                {formatThaiDateTimeBE(log.createdAt)}
                              </span>
                            </div>
                            {log.textContent && (
                              <p className="text-slate-800 text-sm whitespace-pre-wrap break-words">
                                {log.textContent}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* ปุ่มจัดการ: เฉพาะ Admin/Head เท่านั้นที่แก้ไขได้ และ Admin เท่านั้นที่กดจัดเก็บ/ลบได้ */}
                        {canEdit && (
                          <div className="flex items-center gap-1.5 shrink-0 w-full lg:w-auto flex-wrap">
                            {!log.isArchived && (
                              <>
                                <select
                                  value={currentVal}
                                  onChange={(e) =>
                                    setDraftTaskMap((prev) => ({
                                      ...prev,
                                      [log.id]: e.target.value,
                                    }))
                                  }
                                  className="flex-1 lg:w-56 text-xs rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                  <option value="">-- เลือกกลุ่มงาน / ภารกิจ --</option>
                                  {data.committees.map((c) => {
                                    const cTasks = (data.allTaskOptions ?? []).filter(
                                      (t) => t.committeeId === c.id
                                    );
                                    if (cTasks.length === 0) return null;
                                    return (
                                      <optgroup
                                        key={c.id}
                                        label={`${c.id}: ${c.name}`}
                                      >
                                        {cTasks.map((t) => (
                                          <option key={t.id} value={t.id}>
                                            {t.id} — {t.title}
                                          </option>
                                        ))}
                                      </optgroup>
                                    );
                                  })}
                                </select>
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleAssignTask(log.id)}
                                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition ${
                                    isSaved
                                      ? "bg-emerald-600 text-white"
                                      : "bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                                  }`}
                                >
                                  {isSaved ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      บันทึกแล้ว
                                    </>
                                  ) : (
                                    <>
                                      <Save className="w-3.5 h-3.5" />
                                      {isSaving ? "..." : "บันทึก"}
                                    </>
                                  )}
                                </button>
                              </>
                            )}

                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  disabled={isArchiving}
                                  onClick={() =>
                                    handleArchiveLog(log.id, !log.isArchived)
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 border transition ${
                                    log.isArchived
                                      ? "border-amber-300 bg-white text-amber-700 hover:bg-amber-50"
                                      : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                  }`}
                                  title={
                                    log.isArchived
                                      ? "นำกลับมาจากรายการจัดเก็บ"
                                      : "จัดเก็บเข้าฐานข้อมูลและซ่อนปุ่ม (เฉพาะ Admin)"
                                  }
                                >
                                  {log.isArchived ? (
                                    <>
                                      <ArchiveRestore className="w-3.5 h-3.5" />
                                      ยกเลิกจัดเก็บ
                                    </>
                                  ) : (
                                    <>
                                      <Archive className="w-3.5 h-3.5" />
                                      {isArchiving ? "..." : "จัดเก็บ"}
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingLogId === log.id}
                                  onClick={() =>
                                    handleDeleteLog(
                                      log.id,
                                      log.textContent || log.fileName || "ข้อความจาก LINE"
                                    )
                                  }
                                  className="p-1.5 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-50 shrink-0"
                                  title="ลบรายการนี้ (เฉพาะ Admin)"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Field Media Gallery from LINE (Videos, Photos, YouTube, TikTok, Drive, Docs with Logos) */}
            {filteredMedia.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <h3 className="text-base font-bold text-slate-800 inline-flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-emerald-600" />
                  ประมวลภาพ วิดีโอ และเอกสารหน้างานจาก LINE ({filteredMedia.length} รายการ)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredMedia.slice(0, 30).map((item) => {
                    const currentVal =
                      draftTaskMap[item.id] ?? item.matchedTask?.id ?? "";
                    const isSaving = savingLogId === item.id;
                    const isSaved = savedLogId === item.id;

                    return (
                      <div key={item.id} className="flex flex-col gap-2">
                        <MediaPreviewCard
                          fileName={
                            item.matchedTask
                              ? `[${item.matchedTask.id}] ${item.fileName || item.matchedTask.title}`
                              : item.fileName || "สื่อจาก LINE"
                          }
                          fileUrl={item.fileUrl || "#"}
                          fileType={item.fileType || "application/octet-stream"}
                          attachments={item.attachments}
                          note={
                            item.textContent ||
                            (item.matchedTask
                              ? item.matchedTask.title
                              : "ส่งเข้ามาในกลุ่ม LINE (รอจัดหมวดหมู่ภารกิจ)")
                          }
                          uploadedBy={`${item.senderPerson?.fullName || item.senderName}${
                            item.senderDepartment ? ` • ${item.senderDepartment}` : ""
                          }`}
                          createdAt={item.createdAt}
                          defaultExpanded={true}
                          onDelete={
                            isAdmin
                              ? () =>
                                  handleDeleteLog(
                                    item.id,
                                    item.fileName ||
                                      item.textContent ||
                                      "สื่อจาก LINE"
                                  )
                              : undefined
                          }
                        />

                        {/* เลือกกลุ่มงาน/ภารกิจแล้วบันทึกได้เลย (เฉพาะ Admin / หัวหน้าฝ่าย) */}
                        {canEdit && (
                          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2">
                            {!item.isArchived && (
                              <>
                                <select
                                  value={currentVal}
                                  onChange={(e) =>
                                    setDraftTaskMap((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.value,
                                    }))
                                  }
                                  className="flex-1 min-w-0 text-xs rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  title="เลือกกลุ่มงาน/ภารกิจ"
                                >
                                  <option value="">-- เลือกกลุ่มงาน / ภารกิจ --</option>
                                  {data.committees.map((c) => {
                                    const cTasks = (data.allTaskOptions ?? []).filter(
                                      (t) => t.committeeId === c.id
                                    );
                                    if (cTasks.length === 0) return null;
                                    return (
                                      <optgroup
                                        key={c.id}
                                        label={`${c.id}: ${c.name}`}
                                      >
                                        {cTasks.map((t) => (
                                          <option key={t.id} value={t.id}>
                                            {t.id} — {t.title}
                                          </option>
                                        ))}
                                      </optgroup>
                                    );
                                  })}
                                </select>
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleAssignTask(item.id)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition ${
                                    isSaved
                                      ? "bg-emerald-600 text-white"
                                      : "bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                                  }`}
                                >
                                  {isSaved ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <Save className="w-3.5 h-3.5" />
                                  )}
                                  {isSaved ? "แล้ว" : isSaving ? "..." : "บันทึก"}
                                </button>
                              </>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                disabled={archivingLogId === item.id}
                                onClick={() =>
                                  handleArchiveLog(item.id, !item.isArchived)
                                }
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 shrink-0"
                                title={
                                  item.isArchived
                                    ? "ยกเลิกจัดเก็บ"
                                    : "จัดเก็บเข้าฐานข้อมูลและซ่อนปุ่ม"
                                }
                              >
                                <Archive className="w-3.5 h-3.5" />
                                {item.isArchived ? "คืน" : "จัดเก็บ"}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Readiness Task Cards */}
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-800">
                ภารกิจการเตรียมพร้อมที่มีความเคลื่อนไหว ({filteredTasks.length} ภารกิจ)
              </h3>

              {filteredTasks.length === 0 ? (
                <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-400">
                  ยังไม่มีความเคลื่อนไหวในหมวดที่เลือก เมื่อทีมงานส่งข้อความหรือรูปภาพเข้ามาในกลุ่ม LINE
                  รายการจะปรากฏบนหน้านี้โดยอัตโนมัติครับ
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {filteredTasks.map((task) => {
                    return (
                      <div
                        key={task.id}
                        className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col"
                      >
                        <div className="p-4 border-b border-slate-100 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className="font-mono text-xs font-bold px-2 py-0.5 rounded text-white"
                                  style={{ backgroundColor: task.committeeColor }}
                                >
                                  {task.id}
                                </span>
                                <span className="text-xs text-slate-500">
                                  {task.department}
                                </span>
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                                  {STATUS_LABELS[task.status]}
                                </span>
                              </div>
                              <h4 className="text-base font-bold text-slate-900 mt-1">
                                {task.title}
                              </h4>
                            </div>

                            <div className="text-right shrink-0">
                              <div
                                className="text-xl font-extrabold tabular-nums"
                                style={{ color: task.committeeColor }}
                              >
                                {task.progress}%
                              </div>
                              {task.lastRecordedAt && (
                                <div className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-emerald-600" />
                                  {formatThaiDateTimeBE(task.lastRecordedAt)}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Progress bar */}
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${task.progress}%`,
                                backgroundColor: task.committeeColor,
                              }}
                            />
                          </div>

                          {/* Heads & Teachers */}
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] pt-1">
                            {task.heads.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-purple-700">
                                <Crown className="w-3 h-3 shrink-0" />
                                <strong>หัวหน้าคณะฯ:</strong>{" "}
                                {task.heads.slice(0, 2).join(", ")}
                                {task.heads.length > 2
                                  ? ` +${task.heads.length - 2}`
                                  : ""}
                              </span>
                            )}
                            {task.teachers.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-blue-700">
                                <Users className="w-3 h-3 shrink-0" />
                                <strong>ครูผู้รับผิดชอบ:</strong>{" "}
                                {task.teachers.slice(0, 2).join(", ")}
                                {task.teachers.length > 2
                                  ? ` +${task.teachers.length - 2}`
                                  : ""}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* LINE updates inside this task */}
                        <div className="p-4 space-y-3 bg-slate-50/50 flex-1">
                          {task.lineLogs.length > 0 && (
                            <div className="space-y-2">
                              <div className="text-xs font-bold text-slate-700">
                                รายงานล่าสุดจาก LINE ({task.lineLogs.length})
                              </div>
                              {task.lineLogs.slice(0, 4).map((log) => (
                                <div
                                  key={log.id}
                                  className="bg-white rounded-lg border border-slate-200 p-2.5 text-xs space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-bold text-slate-800">
                                        {log.senderPerson?.fullName ||
                                          log.senderName}
                                      </span>
                                      {log.senderDepartment && (
                                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold">
                                          {log.senderDepartment}
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-[10px] text-slate-400 tabular-nums">
                                      {formatThaiDateTimeBE(log.createdAt)}
                                    </span>
                                  </div>
                                  {log.textContent && (
                                    <p className="text-slate-700 whitespace-pre-wrap">
                                      {log.textContent}
                                    </p>
                                  )}
                                  {log.fileUrl && (
                                    <a
                                      href={log.fileUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                      {log.fileName || "เปิดดูไฟล์แนบ"}
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Embedded Media & Document Evidences (YouTube/TikTok/Drive/PDF/Word/Excel/Photos) */}
                          {task.evidences.length > 0 && (
                            <div className="space-y-2 pt-1">
                              <div className="text-xs font-bold text-slate-700">
                                สื่อและเอกสารประกอบ ({task.evidences.length} รายการ)
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {task.evidences.slice(0, 6).map((ev) => (
                                  <MediaPreviewCard
                                    key={ev.id}
                                    fileName={ev.fileName}
                                    fileUrl={ev.fileUrl}
                                    fileType={ev.fileType}
                                    note={ev.note}
                                    uploadedBy={ev.uploadedBy}
                                    createdAt={ev.createdAt}
                                    defaultExpanded={true}
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <AuthProfileModal
        open={showAuthModal}
        currentUser={currentUser}
        onClose={() => setShowAuthModal(false)}
        onAuthChange={(u) => setCurrentUser(u)}
      />
    </div>
  );
}
