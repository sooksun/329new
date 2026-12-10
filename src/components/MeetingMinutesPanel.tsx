"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  FileText,
  Plus,
  Save,
  Trash2,
  Printer,
  CheckCircle2,
  Clock,
  MapPin,
  User,
  Link2,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import { TaskItem } from "@/types/project";
import ThaiDateTimePicker, {
  formatThaiDateTimeBE,
} from "@/components/ThaiDateTimePicker";

interface AgendaRecord {
  id?: string;
  agendaNo: number;
  title: string;
  detail: string;
  resolution: string;
  responsibleDept: string;
  linkedTaskId: string;
  linkedTask?: {
    id: string;
    title: string;
    department: string;
    progress: number;
  } | null;
}

interface MeetingRecord {
  id: string;
  meetingNo: string;
  title: string;
  meetingDate: string;
  location: string;
  chairperson: string;
  secretary: string;
  attendees: string | null;
  summary: string | null;
  status: "DRAFT" | "APPROVED";
  agendas: {
    id: string;
    agendaNo: number;
    title: string;
    detail: string | null;
    resolution: string | null;
    responsibleDept: string | null;
    linkedTaskId: string | null;
    linkedTask?: {
      id: string;
      title: string;
      department: string;
      progress: number;
    } | null;
  }[];
  createdAt: string;
}

interface MeetingMinutesPanelProps {
  allTasks: TaskItem[];
  canEdit?: boolean;
  onOpenTask: (taskId: string) => void;
}

const DEFAULT_AGENDAS: AgendaRecord[] = [
  {
    agendaNo: 1,
    title: "เรื่องที่ประธานแจ้งให้ที่ประชุมทราบ",
    detail: "",
    resolution: "",
    responsibleDept: "1. ฝ่ายอำนวยการ",
    linkedTaskId: "",
  },
  {
    agendaNo: 2,
    title: "เรื่องรับรองรายงานการประชุมครั้งที่ผ่านมา",
    detail: "",
    resolution: "",
    responsibleDept: "2. ฝ่ายเลขานุการฯ",
    linkedTaskId: "",
  },
  {
    agendaNo: 3,
    title: "เรื่องสืบเนื่องและติดตามความคืบหน้าแต่ละฝ่าย",
    detail: "",
    resolution: "",
    responsibleDept: "",
    linkedTaskId: "",
  },
  {
    agendaNo: 4,
    title: "เรื่องเสนอเพื่อพิจารณา",
    detail: "",
    resolution: "",
    responsibleDept: "",
    linkedTaskId: "",
  },
  {
    agendaNo: 5,
    title: "เรื่องอื่นๆ",
    detail: "",
    resolution: "",
    responsibleDept: "",
    linkedTaskId: "",
  },
];

export default function MeetingMinutesPanel({
  allTasks,
  canEdit = false,
  onOpenTask,
}: MeetingMinutesPanelProps) {
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | "NEW" | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // AI Auto-Generator state (.docx / .txt / .md / raw text)
  const [aiFile, setAiFile] = useState<File | null>(null);
  const [aiRawText, setAiRawText] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Editor state
  const [meetingNo, setMeetingNo] = useState("ครั้งที่ 1/2569");
  const [title, setTitle] = useState(
    "ประชุมคณะกรรมการอำนวยการและดำเนินงาน กีฬา 329 พญาไพรเกมส์ 2027"
  );
  const [meetingDate, setMeetingDate] = useState(new Date().toISOString());
  const [location, setLocation] = useState("ห้องประชุมโรงเรียนบ้านพญาไพร");
  const [chairperson, setChairperson] = useState("นายสุขสันต์ สอนนวล");
  const [secretary, setSecretary] = useState("นายเอกพงศ์ ใจต๊ะ");
  const [attendees, setAttendees] = useState("");
  const [summary, setSummary] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "APPROVED">("DRAFT");
  const [agendas, setAgendas] = useState<AgendaRecord[]>(DEFAULT_AGENDAS);

  const loadMeetings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/meetings", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setMeetings(json.meetings || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings]);

  const openNewMeeting = () => {
    setSelectedId("NEW");
    setMeetingNo(`ครั้งที่ ${meetings.length + 1}/2569`);
    setTitle("ประชุมคณะกรรมการอำนวยการและดำเนินงาน กีฬา 329 พญาไพรเกมส์ 2027");
    setMeetingDate(new Date().toISOString());
    setLocation("ห้องประชุมโรงเรียนบ้านพญาไพร");
    setChairperson("นายสุขสันต์ สอนนวล");
    setSecretary("นายเอกพงศ์ ใจต๊ะ");
    setAttendees("");
    setSummary("");
    setStatus("DRAFT");
    setAgendas(DEFAULT_AGENDAS.map((a) => ({ ...a })));
    setNotice(null);
  };

  const openExistingMeeting = (m: MeetingRecord, preserveNotice = false) => {
    setSelectedId(m.id);
    setMeetingNo(m.meetingNo);
    setTitle(m.title);
    setMeetingDate(m.meetingDate);
    setLocation(m.location);
    setChairperson(m.chairperson);
    setSecretary(m.secretary);
    setAttendees(m.attendees || "");
    setSummary(m.summary || "");
    setStatus(m.status);
    setAgendas(
      m.agendas.length > 0
        ? m.agendas.map((a) => ({
            id: a.id,
            agendaNo: a.agendaNo,
            title: a.title,
            detail: a.detail || "",
            resolution: a.resolution || "",
            responsibleDept: a.responsibleDept || "",
            linkedTaskId: a.linkedTaskId || "",
            linkedTask: a.linkedTask,
          }))
        : DEFAULT_AGENDAS.map((a) => ({ ...a }))
    );
    if (!preserveNotice) {
      setNotice(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        meetingNo,
        title,
        meetingDate,
        location,
        chairperson,
        secretary,
        attendees,
        summary,
        status,
        agendas: agendas.map((a, idx) => ({
          agendaNo: idx + 1,
          title: a.title,
          detail: a.detail,
          resolution: a.resolution,
          responsibleDept: a.responsibleDept,
          linkedTaskId: a.linkedTaskId || null,
        })),
      };

      const isNew = selectedId === "NEW" || !selectedId;
      const url = isNew
        ? "/api/meetings"
        : `/api/meetings/${encodeURIComponent(selectedId)}`;
      const method = isNew ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice(`❌ ${json.error || "บันทึกไม่สำเร็จ"}`);
        return;
      }

      await loadMeetings();
      if (json.meeting?.id) {
        openExistingMeeting(json.meeting, true);
      }
      setNotice("✅ บันทึกรายงานและวาระการประชุมเรียบร้อยแล้ว");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("ต้องการลบบันทึกการประชุมนี้ใช่หรือไม่?")) return;
    const res = await fetch(`/api/meetings/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setSelectedId(null);
      await loadMeetings();
    }
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiFile && !aiRawText.trim()) {
      setAiError("กรุณาเลือกไฟล์ Word (.docx), .txt, .md หรือวางข้อความการประชุม");
      return;
    }

    setAiGenerating(true);
    setAiError(null);
    setNotice(null);
    try {
      const formData = new FormData();
      if (aiFile) formData.append("file", aiFile);
      if (aiRawText.trim()) formData.append("rawText", aiRawText.trim());

      const res = await fetch("/api/meetings/ai-generate", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setAiError(json.error || "ประมวลผลไม่สำเร็จ");
        return;
      }

      const m = json.meeting;
      if (!selectedId) setSelectedId("NEW");
      setMeetingNo(m.meetingNo || `ครั้งที่ ${meetings.length + 1}/2569`);
      setTitle(m.title || title);
      setLocation(m.location || "ห้องประชุมโรงเรียนบ้านพญาไพร");
      setChairperson(m.chairperson || "นายสุขสันต์ สอนนวล");
      setSecretary(m.secretary || "นายเอกพงศ์ ใจต๊ะ");
      setAttendees(m.attendees || "");
      setSummary(m.summary || "");
      if (Array.isArray(m.agendas) && m.agendas.length > 0) {
        setAgendas(
          m.agendas.map(
            (a: {
              agendaNo: number;
              title: string;
              detail: string;
              resolution: string;
              responsibleDept: string;
              linkedTaskId: string;
            }) => ({
              agendaNo: a.agendaNo,
              title: a.title || "",
              detail: a.detail || "",
              resolution: a.resolution || "",
              responsibleDept: a.responsibleDept || "",
              linkedTaskId: a.linkedTaskId || "",
            })
          )
        );
      }

      setAiFile(null);
      setAiRawText("");
      setNotice(
        json.engine === "openai"
          ? `✨ OpenAI (${json.model || "gpt-4o-mini"}) สร้างบันทึกการประชุมและแยก ${m.agendas?.length || 0} วาระเรียบร้อยแล้ว — ตรวจสอบแล้วกด "บันทึกรายงานการประชุม" ได้เลยครับ`
          : `✨ ระบบแยกโครงสร้างอัตโนมัติ ${m.agendas?.length || 0} วาระเรียบร้อยแล้ว (ใส่ OPENAI_API_KEY ใน .env เพื่อให้ OpenAI เรียบเรียงสำนวนราชการได้สมบูรณ์ยิ่งขึ้น) — ตรวจสอบแล้วกด "บันทึกรายงานการประชุม" ได้เลยครับ`
      );
    } finally {
      setAiGenerating(false);
    }
  };

  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const handlePrintCleanPdf = () => {
    const taskTitleMap = new Map(allTasks.map((t) => [t.id, t.title]));
    const agendasHtml = agendas
      .filter((a) => a.title.trim() || a.detail.trim() || a.resolution.trim())
      .map((ag, idx) => {
        const linkedLabel = ag.linkedTaskId
          ? `${ag.linkedTaskId} ${taskTitleMap.get(ag.linkedTaskId) || ""}`
          : "";
        return `
          <div class="agenda-block">
            <div class="agenda-title">วาระที่ ${idx + 1} ${escapeHtml(ag.title || "-")}</div>
            ${
              ag.detail.trim()
                ? `<div class="section-text">${escapeHtml(ag.detail.trim())}</div>`
                : ""
            }
            ${
              ag.resolution.trim()
                ? `<div class="resolution-block"><strong>มติที่ประชุม / การมอบหมายงาน / ข้อเสนอแนะ:</strong>\n${escapeHtml(ag.resolution.trim())}</div>`
                : ""
            }
            ${
              ag.responsibleDept.trim() || linkedLabel
                ? `<div class="meta-inline">${
                    ag.responsibleDept.trim()
                      ? `<strong>ผู้รับผิดชอบ:</strong> ${escapeHtml(ag.responsibleDept.trim())}`
                      : ""
                  }${
                    ag.responsibleDept.trim() && linkedLabel ? " &nbsp;|&nbsp; " : ""
                  }${
                    linkedLabel
                      ? `<strong>ภารกิจในระบบ:</strong> ${escapeHtml(linkedLabel)}`
                      : ""
                  }</div>`
                : ""
            }
          </div>
        `;
      })
      .join("\n");

    const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>รายงานการประชุม ${escapeHtml(meetingNo)} - ${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 18mm 18mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Sarabun', 'TH Sarabun New', sans-serif;
      font-size: 11pt;
      line-height: 1.55;
      color: #111111;
      background: #ffffff;
      margin: 0;
      padding: 0;
    }
    .doc-header {
      text-align: center;
      margin-bottom: 14px;
      padding-bottom: 10px;
      border-bottom: 1.5px solid #222;
    }
    .doc-header h1 {
      font-size: 14pt;
      font-weight: 700;
      margin: 0 0 3px 0;
    }
    .doc-header .subtitle {
      font-size: 12pt;
      font-weight: 600;
      margin: 0 0 3px 0;
    }
    .doc-header .submeta {
      font-size: 10.5pt;
      color: #333;
      margin: 0;
    }
    .meta-section {
      margin-bottom: 14px;
    }
    .meta-row {
      margin-bottom: 3px;
      white-space: pre-wrap;
    }
    .agenda-block {
      margin-bottom: 12px;
      page-break-inside: avoid;
    }
    .agenda-title {
      font-size: 11.5pt;
      font-weight: 700;
      margin-bottom: 3px;
    }
    .section-text {
      white-space: pre-wrap;
      margin: 3px 0 6px 14px;
    }
    .resolution-block {
      white-space: pre-wrap;
      margin: 4px 0 4px 14px;
    }
    .meta-inline {
      font-size: 10pt;
      color: #222;
      margin: 3px 0 0 14px;
    }
    .summary-section {
      margin-top: 16px;
      padding-top: 10px;
      border-top: 1px solid #999;
      white-space: pre-wrap;
    }
    .summary-title {
      font-size: 11.5pt;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .signatures {
      margin-top: 34px;
      display: flex;
      justify-content: space-between;
      gap: 28px;
      page-break-inside: avoid;
    }
    .sig-box {
      flex: 1;
      text-align: center;
      font-size: 11pt;
    }
    .sig-line {
      margin-top: 30px;
      margin-bottom: 3px;
    }
  </style>
</head>
<body>
  <div class="doc-header">
    <img src="${window.location.origin}/logo-329.png" alt="329 Games Logo" style="height:64px;width:auto;margin:0 auto 6px auto;display:block;" />
    <h1>รายงานการประชุม</h1>
    <div class="subtitle">${escapeHtml(title)}</div>
    <p class="submeta">${escapeHtml(meetingNo)} • วันที่ ${escapeHtml(formatThaiDateTimeBE(meetingDate))} • ณ ${escapeHtml(location)}</p>
  </div>

  <div class="meta-section">
    <div class="meta-row"><strong>ประธานในที่ประชุม:</strong> ${escapeHtml(chairperson || "-")}</div>
    <div class="meta-row"><strong>เลขานุการผู้บันทึกรายงาน:</strong> ${escapeHtml(secretary || "-")}</div>
    ${
      attendees.trim()
        ? `<div class="meta-row"><strong>ผู้เข้าร่วมประชุม:</strong> ${escapeHtml(attendees.trim())}</div>`
        : ""
    }
  </div>

  ${agendasHtml}

  ${
    summary.trim()
      ? `<div class="summary-section"><div class="summary-title">สรุปการมอบหมายงาน ข้อเสนอแนะ และแนวทางการดำเนินงานขั้นต่อไป</div>${escapeHtml(summary.trim())}</div>`
      : ""
  }

  <div class="signatures">
    <div class="sig-box">
      <div class="sig-line">ลงชื่อ ....................................................</div>
      <div>(${escapeHtml(secretary || "........................................")})</div>
      <div>ผู้บันทึกรายงานการประชุม</div>
    </div>
    <div class="sig-box">
      <div class="sig-line">ลงชื่อ ....................................................</div>
      <div>(${escapeHtml(chairperson || "........................................")})</div>
      <div>ผู้ตรวจรายงานการประชุม / ประธาน</div>
    </div>
  </div>
</body>
</html>`;

    const printWin = window.open("", "_blank", "width=900,height=1000");
    if (!printWin) {
      alert("กรุณาอนุญาต Pop-up ในเบราว์เซอร์เพื่อเปิดหน้าต่างพิมพ์ PDF ครับ");
      return;
    }
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
    }, 500);
  };

  const updateAgenda = (
    idx: number,
    patch: Partial<AgendaRecord>
  ) => {
    setAgendas((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-amber-700 via-orange-700 to-blue-900 rounded-2xl p-5 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 bg-white/15 px-3 py-1 rounded-full text-xs font-medium">
            <FileText className="w-3.5 h-3.5" />
            งานเลขานุการฝ่ายอำนวยการ • บันทึกและวาระการประชุม
          </div>
          <h2 className="text-xl font-bold">
            ระบบบันทึกการประชุมและติดตามมติที่ประชุม ({meetings.length} ครั้ง)
          </h2>
          <p className="text-amber-100 text-xs sm:text-sm">
            บันทึกวาระการประชุม มติที่ประชุม ฝ่ายรับผิดชอบ และเชื่อมโยงวาระเข้ากับภารกิจทั้ง 45 งานได้โดยตรง
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openNewMeeting}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-amber-900 text-xs sm:text-sm font-bold hover:bg-amber-50 shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            สร้างบันทึกการประชุมใหม่
          </button>
        )}
      </div>

      {/* AI Auto-Generate Box (.docx / .txt / .md / raw text) — เฉพาะผู้มีสิทธิ์แก้ไข */}
      {canEdit && (
      <form
        onSubmit={handleAiGenerate}
        className="bg-gradient-to-r from-indigo-50 via-purple-50/70 to-blue-50 rounded-2xl border border-indigo-200 p-4 sm:p-5 shadow-xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-indigo-950">
                ให้ AI สร้างบันทึกการประชุมอัตโนมัติจากไฟล์ Word (.docx), Text (.txt), Markdown (.md)
              </h3>
              <p className="text-xs text-indigo-700/80">
                อัปโหลดไฟล์หรือวางบันทึกดิบจากการประชุม ระบบจะแยกหัวข้อวาระ มติที่ประชุม ฝ่ายรับผิดชอบ และผูกเข้าภารกิจ 45 งานให้อัตโนมัติ
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <div className="lg:col-span-5 bg-white rounded-xl border border-indigo-200 p-3 space-y-2">
            <label className="block text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-indigo-600" />
              เลือกไฟล์ต้นฉบับ (.docx, .txt, .md)
            </label>
            <input
              type="file"
              accept=".docx,.txt,.md,.markdown"
              onChange={(e) => setAiFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-slate-600 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
            />
            {aiFile && (
              <p className="text-[11px] font-medium text-emerald-700">
                ✓ เลือกไฟล์แล้ว: {aiFile.name}
              </p>
            )}
          </div>

          <div className="lg:col-span-5">
            <textarea
              rows={2}
              value={aiRawText}
              onChange={(e) => setAiRawText(e.target.value)}
              placeholder="หรือวางข้อความดิบ / สรุปจากห้องประชุม / Transcript ที่นี่..."
              className="w-full text-xs rounded-xl border border-indigo-200 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="lg:col-span-2 flex lg:justify-end">
            <button
              type="submit"
              disabled={aiGenerating || (!aiFile && !aiRawText.trim())}
              className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-50 shadow-xs"
            >
              {aiGenerating ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {aiGenerating ? "AI กำลังสร้าง..." : "สร้างด้วย AI"}
            </button>
          </div>
        </div>

        {aiError && (
          <p className="text-xs font-semibold text-rose-600">{aiError}</p>
        )}
      </form>
      )}

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left List (4 cols) */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">
              รายการประชุมทั้งหมด ({meetings.length})
            </h3>
            <button
              type="button"
              onClick={loadMeetings}
              className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
              title="รีเฟรช"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {meetings.length === 0 ? (
            <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center space-y-2">
              <p className="text-sm text-slate-500">ยังไม่มีบันทึกการประชุมในระบบ</p>
              {canEdit && (
                <button
                  type="button"
                  onClick={openNewMeeting}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  เริ่มบันทึกการประชุมครั้งที่ 1
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {meetings.map((m) => {
                const isSelected = selectedId === m.id;
                return (
                  <div
                    key={m.id}
                    onClick={() => openExistingMeeting(m)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition ${
                      isSelected
                        ? "bg-amber-50/70 border-amber-400 ring-1 ring-amber-400"
                        : "bg-white border-slate-200 hover:border-amber-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                        {m.meetingNo}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          m.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {m.status === "APPROVED" ? "รับรองรายงานแล้ว" : "ร่างรายงาน"}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 line-clamp-2">
                      {m.title}
                    </h4>
                    <div className="mt-2 space-y-0.5 text-[11px] text-slate-500">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {formatThaiDateTimeBE(m.meetingDate)}
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {m.location}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          เลขาฯ: {m.secretary}
                        </span>
                        <span className="font-semibold text-blue-700">
                          {m.agendas.length} วาระ
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Editor (8 cols) */}
        <div className="lg:col-span-8">
          {!selectedId ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-3">
              <FileText className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500">
                {canEdit ? (
                  <>
                    เลือกบันทึกการประชุมจากด้านซ้าย หรือกดปุ่ม{" "}
                    <strong>&quot;สร้างบันทึกการประชุมใหม่&quot;</strong> เพื่อนำวาระการประชุมเข้าสู่ระบบ
                  </>
                ) : (
                  "เลือกบันทึกการประชุมจากรายการด้านซ้ายเพื่ออ่านรายละเอียดและพิมพ์ PDF"
                )}
              </p>
            </div>
          ) : !canEdit ? (
            /* โหมดอ่านอย่างเดียวสำหรับบุคคลทั่วไป / MEMBER */
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded">
                    {meetingNo}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {status === "APPROVED" ? "รับรองรายงานแล้ว" : "ร่างรายงาน"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handlePrintCleanPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  title="พิมพ์เป็นเอกสาร PDF ข้อความล้วน"
                >
                  <Printer className="w-3.5 h-3.5" />
                  พิมพ์ PDF
                </button>
              </div>

              <div className="p-5 space-y-5 text-sm text-slate-800">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    {title}
                  </h3>
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                    <div>
                      <strong>วันและเวลา:</strong> {formatThaiDateTimeBE(meetingDate)}
                    </div>
                    <div>
                      <strong>สถานที่:</strong> {location || "-"}
                    </div>
                    <div>
                      <strong>ประธานในที่ประชุม:</strong> {chairperson || "-"}
                    </div>
                    <div>
                      <strong>เลขานุการ:</strong> {secretary || "-"}
                    </div>
                  </div>
                </div>

                {attendees && (
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-600">
                      รายชื่อผู้เข้าร่วมประชุม
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap bg-slate-50/70 border border-slate-100 rounded-xl p-3">
                      {attendees}
                    </p>
                  </div>
                )}

                {summary && (
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-600">
                      สรุปผลการประชุมและแนวทางดำเนินงาน
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap bg-amber-50/50 border border-amber-100 rounded-xl p-3.5 leading-relaxed">
                      {summary}
                    </p>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <h4 className="text-sm font-bold text-slate-900">
                    วาระการประชุมและมติที่ประชุม ({agendas.length} วาระ)
                  </h4>
                  {agendas.map((ag, idx) => (
                    <div
                      key={ag.id || idx}
                      className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h5 className="text-sm font-bold text-slate-900">
                          วาระที่ {idx + 1}: {ag.title}
                        </h5>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {ag.responsibleDept && (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold">
                              {ag.responsibleDept}
                            </span>
                          )}
                          {ag.linkedTaskId && (
                            <button
                              type="button"
                              onClick={() => onOpenTask(ag.linkedTaskId)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold hover:bg-blue-100"
                            >
                              <Link2 className="w-3 h-3" />
                              {ag.linkedTaskId}
                            </button>
                          )}
                        </div>
                      </div>
                      {ag.detail && (
                        <div className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                          {ag.detail}
                        </div>
                      )}
                      {ag.resolution && (
                        <div className="text-xs sm:text-sm text-emerald-900 bg-emerald-50/70 border border-emerald-200 rounded-lg p-2.5 whitespace-pre-wrap">
                          <strong className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            มติที่ประชุม:
                          </strong>{" "}
                          {ag.resolution}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSave}
              className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden"
            >
              {/* Editor Top Bar */}
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {selectedId === "NEW"
                    ? "สร้างบันทึกการประชุมใหม่"
                    : `แก้ไขบันทึกการประชุม (${meetingNo})`}
                </h3>
                <div className="flex items-center gap-2">
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as "DRAFT" | "APPROVED")
                    }
                    className="text-xs font-semibold rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="DRAFT">สถานะ: ร่างรายงาน</option>
                    <option value="APPROVED">สถานะ: รับรองรายงานแล้ว</option>
                  </select>
                  <button
                    type="button"
                    onClick={handlePrintCleanPdf}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    title="พิมพ์เป็นเอกสาร PDF ข้อความล้วน (ไม่มีช่องกรอกและปุ่ม)"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    พิมพ์ PDF
                  </button>
                  {selectedId !== "NEW" && (
                    <button
                      type="button"
                      onClick={() => handleDelete(selectedId)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="ลบบันทึกการประชุม"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="p-5 space-y-5">
                {notice && (
                  <div className="text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg px-3 py-2">
                    {notice}
                  </div>
                )}

                {/* Meeting Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      ครั้งที่ประชุม *
                    </label>
                    <input
                      type="text"
                      required
                      value={meetingNo}
                      onChange={(e) => setMeetingNo(e.target.value)}
                      placeholder="เช่น ครั้งที่ 1/2569"
                      className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      ชื่อเรื่องการประชุม *
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      วันและเวลาประชุม (พ.ศ.)
                    </label>
                    <ThaiDateTimePicker
                      value={meetingDate}
                      onChange={(iso) => setMeetingDate(iso)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      สถานที่ประชุม
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      ประธานในที่ประชุม
                    </label>
                    <input
                      type="text"
                      value={chairperson}
                      onChange={(e) => setChairperson(e.target.value)}
                      className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      เลขานุการ / ผู้บันทึกรายงาน
                    </label>
                    <input
                      type="text"
                      value={secretary}
                      onChange={(e) => setSecretary(e.target.value)}
                      className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    รายชื่อผู้เข้าร่วมประชุม (พิมพ์เรียงบรรทัดหรือคั่นด้วยจุลภาค)
                  </label>
                  <textarea
                    rows={2}
                    value={attendees}
                    onChange={(e) => setAttendees(e.target.value)}
                    placeholder="เช่น นายสุขสันต์ สอนนวล, นางสาวปรียนันท์ ทิพากร, นายชาญณรงค์ โลดแจ้ง, ..."
                    className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>

                {/* Agendas Section */}
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-900">
                      วาระการประชุมและมติที่ประชุม ({agendas.length} วาระ)
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        setAgendas((prev) => [
                          ...prev,
                          {
                            agendaNo: prev.length + 1,
                            title: "",
                            detail: "",
                            resolution: "",
                            responsibleDept: "",
                            linkedTaskId: "",
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      เพิ่มวาระการประชุม
                    </button>
                  </div>

                  <div className="space-y-3">
                    {agendas.map((ag, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold shrink-0">
                            วาระที่ {idx + 1}
                          </span>
                          <input
                            type="text"
                            value={ag.title}
                            onChange={(e) =>
                              updateAgenda(idx, { title: e.target.value })
                            }
                            placeholder="หัวข้อวาระการประชุม..."
                            className="flex-1 text-sm font-semibold rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setAgendas((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                            title="ลบวาระนี้"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <textarea
                          rows={4}
                          value={ag.detail}
                          onChange={(e) =>
                            updateAgenda(idx, { detail: e.target.value })
                          }
                          placeholder="รายละเอียดการสนทนา การนำเสนอ และข้ออภิปรายในที่ประชุม..."
                          className="w-full text-xs leading-relaxed rounded-lg border border-slate-300 bg-white px-3 py-2"
                        />

                        <textarea
                          rows={4}
                          value={ag.resolution}
                          onChange={(e) =>
                            updateAgenda(idx, { resolution: e.target.value })
                          }
                          placeholder="มติที่ประชุม • การมอบหมายงาน (ใครทำอะไร) • ข้อเสนอแนะ..."
                          className="w-full text-xs leading-relaxed rounded-lg border border-emerald-300 bg-emerald-50/40 px-3 py-2"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={ag.responsibleDept}
                            onChange={(e) =>
                              updateAgenda(idx, {
                                responsibleDept: e.target.value,
                              })
                            }
                            placeholder="ฝ่ายรับผิดชอบตามมติ (เช่น 3. ฝ่ายสถานที่)"
                            className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                          />
                          <div className="flex items-center gap-1.5">
                            <Link2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <select
                              value={ag.linkedTaskId}
                              onChange={(e) =>
                                updateAgenda(idx, {
                                  linkedTaskId: e.target.value,
                                })
                              }
                              className="flex-1 text-xs rounded-lg border border-blue-200 bg-white px-2 py-1.5"
                            >
                              <option value="">
                                -- ผูกวาระเข้ากับภารกิจในระบบ (ไม่บังคับ) --
                              </option>
                              {allTasks.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.id}: {t.title} ({t.progress}%)
                                </option>
                              ))}
                            </select>
                            {ag.linkedTaskId && (
                              <button
                                type="button"
                                onClick={() => onOpenTask(ag.linkedTaskId)}
                                className="px-2 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-semibold hover:bg-blue-100 shrink-0"
                              >
                                เปิดงาน
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    สรุปการมอบหมายงาน • ข้อเสนอแนะ • แนวทางการดำเนินงานขั้นต่อไป (1, 2, 3, 4, 5...)
                  </label>
                  <textarea
                    rows={8}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="สรุปการมอบหมายงาน ข้อเสนอแนะ และแนวทางดำเนินงานขั้นต่อไปเป็นข้อ 1. 2. 3. 4. 5."
                    className="w-full text-sm leading-relaxed rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 disabled:opacity-50 shadow-xs"
                >
                  {saving ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : status === "APPROVED" ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {saving ? "กำลังบันทึก..." : "บันทึกรายงานการประชุม"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
