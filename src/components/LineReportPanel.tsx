"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  MessageSquare,
  Send,
  Copy,
  Check,
  Image as ImageIcon,
  FileText,
  Sparkles,
  RefreshCw,
  ExternalLink,
  Calendar,
  Bot,
  AlertCircle,
} from "lucide-react";
import { PersonItem, TaskItem } from "@/types/project";
import { formatThaiDateTimeBE } from "@/components/ThaiDateTimePicker";
import MediaPreviewCard from "@/components/MediaPreviewCard";
import ImageLightbox from "@/components/ImageLightbox";
import { LineAttachmentItem } from "@/lib/line-burst";

interface LineLogItem {
  id: string;
  sourceType: string;
  sourceId: string;
  lineUserId: string | null;
  senderName: string;
  senderPersonId: string | null;
  senderDepartment: string | null;
  senderPerson?: { id: string; fullName: string; position: string } | null;
  messageType: string;
  textContent: string | null;
  fileName: string | null;
  fileUrl: string | null;
  fileType: string | null;
  attachments?: LineAttachmentItem[];
  matchedTaskId: string | null;
  matchMethod: string;
  matchConfidence: number;
  createdAt: string;
  matchedTask?: {
    id: string;
    title: string;
    department: string;
    progress: number;
  } | null;
}

interface GroupedTaskReport {
  taskId: string;
  taskTitle: string;
  department: string;
  progress: number;
  textCount: number;
  mediaCount: number;
  reporters: string[];
  items: LineLogItem[];
}

interface DailyReportResponse {
  date: string;
  thaiDateLabel: string;
  overallProgress: number;
  totalLogs: number;
  textCount: number;
  mediaCount: number;
  groupedTasks: GroupedTaskReport[];
  unmatchedLogs: LineLogItem[];
  summaryText: string;
  lineConfigured: boolean;
  defaultTargetId: string;
}

interface LineReportPanelProps {
  allTasks: TaskItem[];
  people: PersonItem[];
  canEdit?: boolean;
  onOpenTask: (taskId: string) => void;
  onProjectUpdated: () => Promise<void>;
}

const MATCH_BADGES: Record<string, { label: string; cls: string }> = {
  code: { label: "รหัสงาน", cls: "bg-emerald-100 text-emerald-800" },
  gemini: { label: "AI จัดหมวด", cls: "bg-purple-100 text-purple-800" },
  keyword: { label: "คีย์เวิร์ดอัตโนมัติ", cls: "bg-blue-100 text-blue-800" },
  context: { label: "ต่อเนื่องจากแชท", cls: "bg-teal-100 text-teal-800" },
  manual: { label: "จัดหมวดเอง", cls: "bg-amber-100 text-amber-800" },
  unmatched: { label: "รอจัดหมวด", cls: "bg-slate-100 text-slate-600" },
};

export default function LineReportPanel({
  allTasks,
  people,
  canEdit = false,
  onOpenTask,
  onProjectUpdated,
}: LineReportPanelProps) {
  const [date, setDate] = useState<string>("");
  const [report, setReport] = useState<DailyReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Push to LINE state
  const [targetId, setTargetId] = useState("");
  const [pushing, setPushing] = useState(false);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  // Simulator state
  const [simSender, setSimSender] = useState("ทีมเยาวชนหมู่บ้าน 1");
  const [simText, setSimText] = useState("");
  const [simulating, setSimulating] = useState(false);

  // Lightbox state
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    alt: string;
    caption?: string | null;
    meta?: string | null;
  } | null>(null);

  const fetchReport = useCallback(async (targetDate?: string) => {
    setLoading(true);
    try {
      const qs = targetDate ? `?date=${encodeURIComponent(targetDate)}` : "";
      const res = await fetch(`/api/line/daily-report${qs}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json: DailyReportResponse = await res.json();
        setReport(json);
        if (!targetDate) setDate(json.date);
        setTargetId((prev) => prev || json.defaultTargetId || "");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/line/webhook`
      : "https://cnppai.com/api/line/webhook";

  const handleCopyWebhook = async () => {
    await navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const handleCopySummary = async () => {
    if (!report) return;
    await navigator.clipboard.writeText(report.summaryText);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handlePushSummary = async () => {
    setPushing(true);
    setPushStatus(null);
    try {
      const res = await fetch("/api/line/daily-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, targetId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPushStatus(`❌ ${json.error || "ส่งไม่สำเร็จ"}`);
      } else {
        setPushStatus(`✅ ส่งสรุปรายวันเข้า LINE (${json.sentTo}) เรียบร้อยแล้ว`);
      }
    } finally {
      setPushing(false);
    }
  };

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simText.trim()) return;
    setSimulating(true);
    try {
      const res = await fetch("/api/line/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderName: simSender, text: simText }),
      });
      if (res.ok) {
        setSimText("");
        await Promise.all([fetchReport(date), onProjectUpdated()]);
      }
    } finally {
      setSimulating(false);
    }
  };

  const handleReassign = async (logId: string, newTaskId: string) => {
    const res = await fetch(`/api/line/logs/${encodeURIComponent(logId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matchedTaskId: newTaskId || null }),
    });
    if (res.ok) {
      await Promise.all([fetchReport(date), onProjectUpdated()]);
    }
  };

  const handleBindSender = async (item: LineLogItem, personId: string) => {
    const res = await fetch("/api/line/bind-sender", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        logId: item.id,
        lineUserId: item.lineUserId,
        personId: personId || null,
      }),
    });
    if (res.ok) {
      await fetchReport(date);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Banner & Webhook Info */}
      <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 rounded-2xl p-5 text-white shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 bg-white/15 px-3 py-1 rounded-full text-xs font-medium">
              <Bot className="w-3.5 h-3.5" />
              LINE Bot เก็บรายงานและจัดหมวดหมู่ภารกิจอัตโนมัติ
            </div>
            <h2 className="text-xl font-bold">
              สรุปความเคลื่อนไหวจาก LINE ประจำวัน{" "}
              {report ? `(${report.thaiDateLabel})` : ""}
            </h2>
            <p className="text-emerald-100 text-xs sm:text-sm">
              รับข้อความ รูปภาพ และไฟล์จากกลุ่ม LINE → แยกเข้าภารกิจ 45 งานอัตโนมัติ →
              ประมวลผลแจ้งสรุปรายวัน
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-xl p-3 border border-white/20 space-y-1.5 min-w-[280px]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-100 font-medium">
                LINE Webhook URL:
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  report?.lineConfigured
                    ? "bg-emerald-300 text-emerald-950"
                    : "bg-amber-300 text-amber-950"
                }`}
              >
                {report?.lineConfigured ? "เชื่อมต่อ LINE แล้ว" : "รอตั้งค่า Token"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <code className="text-[11px] bg-black/25 px-2.5 py-1.5 rounded-lg flex-1 truncate">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 transition"
                title="คัดลอก Webhook URL"
              >
                {copiedWebhook ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Controls: Date Picker + Push Summary + Simulator */}
      <div className={`grid grid-cols-1 ${canEdit ? "lg:grid-cols-2" : ""} gap-4`}>
        {/* Daily Summary Controls */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span className="text-sm font-bold text-slate-800">
                เลือกวันที่ดูรายงาน
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  fetchReport(e.target.value);
                }}
                className="text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => fetchReport(date)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                title="รีเฟรช"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
                />
              </button>
              {!canEdit && (
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 shrink-0"
                >
                  {copiedSummary ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  คัดลอกสรุป
                </button>
              )}
            </div>
          </div>

          {canEdit && (
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                placeholder="Group ID / User ID ปลายทาง (พิมพ์ 'รหัสกลุ่ม' ใน LINE)"
                className="flex-1 text-xs rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={handlePushSummary}
                disabled={pushing}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                {pushing ? "กำลังส่ง..." : "ส่งสรุปเข้า LINE"}
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 shrink-0"
              >
                {copiedSummary ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                คัดลอกสรุป
              </button>
            </div>
          )}

          {pushStatus && (
            <p className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              {pushStatus}
            </p>
          )}
        </div>

        {/* Simulator Box (เฉพาะผู้มีสิทธิ์แก้ไข) */}
        {canEdit && (
          <form
            onSubmit={handleSimulate}
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-2.5"
          >
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
              <Sparkles className="w-4 h-4 text-blue-600" />
              ทดสอบจำลองข้อความจาก LINE (จัดหมวดหมู่เข้าภารกิจอัตโนมัติ)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={simSender}
                onChange={(e) => setSimSender(e.target.value)}
                placeholder="ชื่อผู้รายงาน"
                className="text-xs rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                value={simText}
                onChange={(e) => setSimText(e.target.value)}
                placeholder='เช่น "ติดตั้งห้องน้ำจุดที่ 2 เสร็จแล้ว" หรือ "P2-01 ตั้งเต็นท์แล้ว 4 จุด"'
                className="sm:col-span-2 text-xs rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={simulating || !simText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                {simulating ? "กำลังประมวลผล..." : "ส่งข้อความจำลอง"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* KPI Strip */}
      {report && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs">
            <div className="text-xs text-slate-500">รายการที่โพสต์วันนี้</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {report.totalLogs}
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs">
            <div className="text-xs text-slate-500">ข้อความรายงาน</div>
            <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
              {report.textCount}
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs">
            <div className="text-xs text-slate-500">รูปภาพ / ไฟล์หลักฐาน</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
              {report.mediaCount}
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs">
            <div className="text-xs text-slate-500">ภารกิจที่มีความเคลื่อนไหว</div>
            <div className="text-2xl font-bold text-purple-700 mt-1 tabular-nums">
              {report.groupedTasks.length} งาน
            </div>
          </div>
        </div>
      )}

      {/* Main Content: Grouped Tasks + Preview Summary */}
      {report && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Left 2 cols: Grouped Activity by Task */}
          <div className="xl:col-span-2 space-y-4">
            <h3 className="text-base font-bold text-slate-800">
              รายการอัปเดตแยกตามภารกิจ ({report.groupedTasks.length} ภารกิจ)
            </h3>

            {report.groupedTasks.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-400">
                ยังไม่มีข้อความหรือรูปภาพที่จัดหมวดหมู่เข้าภารกิจในวันที่{" "}
                {report.thaiDateLabel} (ลองพิมพ์ทดสอบในกล่องด้านบนได้เลยครับ)
              </div>
            ) : (
              report.groupedTasks.map((group) => (
                <div
                  key={group.taskId}
                  className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden"
                >
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenTask(group.taskId)}
                        className="inline-flex items-center gap-2 text-left hover:underline"
                      >
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                          {group.taskId}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {group.taskTitle}
                        </span>
                      </button>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {group.department} • ผู้รายงาน:{" "}
                        {group.reporters.join(", ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenTask(group.taskId)}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
                    >
                      {canEdit
                        ? `เปิดอัปเดตคะแนน (${group.progress}%)`
                        : `ดูรายละเอียดงาน (${group.progress}%)`}
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {group.items.map((item) => {
                      const badge =
                        MATCH_BADGES[item.matchMethod] ||
                        MATCH_BADGES.unmatched;
                      const isImage = item.fileType?.startsWith("image/");

                      return (
                        <div
                          key={item.id}
                          className="p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            {item.fileUrl ? (
                              isImage ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightboxImage({
                                      src: item.fileUrl!,
                                      alt: item.fileName || "LINE photo",
                                      caption: item.textContent,
                                      meta: `${
                                        item.senderPerson?.fullName ||
                                        item.senderName
                                      } • ${formatThaiDateTimeBE(item.createdAt)}`,
                                    })
                                  }
                                  className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-slate-100 cursor-zoom-in"
                                  title="คลิกเพื่อดูภาพขนาดใหญ่"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={item.fileUrl}
                                    alt={item.fileName || "LINE photo"}
                                    className="w-full h-full object-cover hover:scale-105 transition"
                                  />
                                </button>
                              ) : (
                                <a
                                  href={item.fileUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="w-12 h-12 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"
                                >
                                  <FileText className="w-5 h-5" />
                                </a>
                              )
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                                <MessageSquare className="w-4 h-4" />
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-slate-800">
                                  {item.senderPerson?.fullName ||
                                    item.senderName}
                                </span>
                                {item.senderDepartment && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    {item.senderDepartment}
                                  </span>
                                )}
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                                <span className="text-[11px] text-slate-400 tabular-nums">
                                  {formatThaiDateTimeBE(item.createdAt)}
                                </span>
                              </div>

                              {item.textContent && (
                                <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap">
                                  {item.textContent}
                                </p>
                              )}

                              {item.fileUrl && (
                                <div className="mt-2 max-w-md">
                                  <MediaPreviewCard
                                    fileName={item.fileName || "ไฟล์/สื่อแนบ"}
                                    fileUrl={item.fileUrl}
                                    fileType={item.fileType || "application/octet-stream"}
                                    attachments={item.attachments}
                                    defaultExpanded={true}
                                  />
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Re-assign & Bind Sender dropdowns (เฉพาะ Admin/Head) */}
                          {canEdit && (
                            <div className="flex flex-col gap-1.5 shrink-0">
                              <select
                                value={item.matchedTaskId || ""}
                                onChange={(e) =>
                                  handleReassign(item.id, e.target.value)
                                }
                                className="text-[11px] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-slate-600 max-w-[190px]"
                                title="เปลี่ยนภารกิจของข้อความนี้"
                              >
                                <option value="">-- ไม่ผูกภารกิจ --</option>
                                {allTasks.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.id}: {t.title}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={item.senderPersonId || ""}
                                onChange={(e) =>
                                  handleBindSender(item, e.target.value)
                                }
                                className="text-[11px] rounded-lg border border-indigo-200 bg-indigo-50/50 px-2 py-1 text-indigo-700 max-w-[190px]"
                                title="ผูกผู้ส่ง LINE กับบุคลากร/ฝ่าย (จำอัตโนมัติครั้งถัดไป)"
                              >
                                <option value="">-- ระบุผู้ส่ง/ฝ่าย --</option>
                                {people.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.fullName}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}

            {/* Unmatched Inbox */}
            {report.unmatchedLogs.length > 0 && (
              <div className="bg-amber-50/60 rounded-xl border border-amber-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-amber-200 flex items-center gap-2 text-amber-900 text-sm font-bold">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  ข้อความ/รูปที่รอจัดหมวดหมู่ ({report.unmatchedLogs.length}{" "}
                  รายการ)
                </div>
                <div className="divide-y divide-amber-100">
                  {report.unmatchedLogs.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/80"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-700">
                          {item.senderName}{" "}
                          <span className="text-slate-400 font-normal">
                            • {formatThaiDateTimeBE(item.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm text-slate-800 mt-0.5">
                          {item.textContent || item.fileName || "ไฟล์แนบ"}
                        </p>
                      </div>
                      {canEdit && (
                        <select
                          value=""
                          onChange={(e) =>
                            handleReassign(item.id, e.target.value)
                          }
                          className="text-xs rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-slate-700 max-w-[240px]"
                        >
                          <option value="">+ เลือกภารกิจเพื่อจัดเก็บ...</option>
                          {allTasks.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.id}: {t.title}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Col: Daily Summary Text Preview */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-800">
              ตัวอย่างข้อความสรุปรายวัน (สำหรับส่งเข้า LINE)
            </h3>
            <div className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs leading-relaxed whitespace-pre-wrap font-sans shadow-sm border border-slate-800">
              {report.summaryText}
            </div>
          </div>
        </div>
      )}
      {lightboxImage && (
        <ImageLightbox
          src={lightboxImage.src}
          alt={lightboxImage.alt}
          caption={lightboxImage.caption}
          meta={lightboxImage.meta}
          onClose={() => setLightboxImage(null)}
        />
      )}
    </div>
  );
}
