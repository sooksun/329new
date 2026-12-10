"use client";

import React, { useState } from "react";
import { Calendar, Paperclip, GripVertical, Clock, Crown, Users } from "lucide-react";
import { STATUS_LABELS, TaskStatus } from "@/lib/scoring";
import { TaskItem } from "@/types/project";
import { formatThaiDateTimeBE } from "@/components/ThaiDateTimePicker";

interface KanbanBoardProps {
  tasks: TaskItem[];
  canEdit?: boolean;
  onStatusChange: (taskId: string, newStatus: TaskStatus) => Promise<void>;
  onSelectTask: (task: TaskItem) => void;
}

const COLUMNS: {
  key: TaskStatus;
  headerClass: string;
  badgeClass: string;
  dropRing: string;
}[] = [
  {
    key: "NOT_STARTED",
    headerClass: "bg-slate-100 text-slate-700 border-b border-slate-200",
    badgeClass: "bg-slate-200/80 text-slate-700",
    dropRing: "ring-slate-400",
  },
  {
    key: "IN_PROGRESS",
    headerClass: "bg-blue-50 text-blue-800 border-b border-blue-200",
    badgeClass: "bg-blue-200/70 text-blue-800",
    dropRing: "ring-blue-400",
  },
  {
    key: "COMPLETED",
    headerClass: "bg-emerald-50 text-emerald-800 border-b border-emerald-200",
    badgeClass: "bg-emerald-200/70 text-emerald-800",
    dropRing: "ring-emerald-400",
  },
  {
    key: "VERIFIED",
    headerClass: "bg-purple-50 text-purple-800 border-b border-purple-200",
    badgeClass: "bg-purple-200/70 text-purple-800",
    dropRing: "ring-purple-400",
  },
  {
    key: "CANCELLED",
    headerClass: "bg-rose-50 text-rose-800 border-b border-rose-200",
    badgeClass: "bg-rose-200/70 text-rose-800",
    dropRing: "ring-rose-400",
  },
];

function formatThaiDate(isoDate: string) {
  return formatThaiDateTimeBE(isoDate, true);
}

export default function KanbanBoard({
  tasks,
  canEdit = false,
  onStatusChange,
  onSelectTask,
}: KanbanBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const handleDrop = async (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    if (!canEdit) return;
    const taskId = e.dataTransfer.getData("text/plain") || draggingId;
    setDragOverCol(null);
    setDraggingId(null);

    if (taskId) {
      const task = tasks.find((t) => t.id === taskId);
      if (task && task.status !== targetStatus) {
        await onStatusChange(taskId, targetStatus);
      }
    }
  };

  return (
    <div className="overflow-x-auto pb-4">
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3.5 min-w-[300px] xl:min-w-0">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.key);
          const isDragOver = dragOverCol === col.key;

          return (
            <div
              key={col.key}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverCol !== col.key) setDragOverCol(col.key);
              }}
              onDragLeave={() => {
                if (dragOverCol === col.key) setDragOverCol(null);
              }}
              onDrop={(e) => handleDrop(e, col.key)}
              className={`bg-slate-100/70 rounded-xl border border-slate-200 flex flex-col min-h-[480px] transition ${
                isDragOver ? `ring-2 ${col.dropRing} bg-blue-50/40` : ""
              }`}
            >
              {/* Column Header */}
              <div
                className={`px-3.5 py-3 rounded-t-xl font-semibold text-sm flex items-center justify-between ${col.headerClass}`}
              >
                <span className="truncate">{STATUS_LABELS[col.key]}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${col.badgeClass}`}
                >
                  {colTasks.length}
                </span>
              </div>

              {/* Cards */}
              <div className="p-2.5 space-y-2.5 flex-1">
                {colTasks.length === 0 && (
                  <div className="h-24 border-2 border-dashed border-slate-200 rounded-lg flex items-center justify-center text-xs text-slate-400">
                    {canEdit ? "ลากการ์ดมาวางที่นี่" : "ไม่มีภารกิจในสถานะนี้"}
                  </div>
                )}

                {colTasks.map((task) => {
                  const accent = task.committeeColor || "#2563eb";
                  return (
                    <div
                      key={task.id}
                      draggable={canEdit}
                      onDragStart={(e) => {
                        if (!canEdit) return;
                        setDraggingId(task.id);
                        e.dataTransfer.setData("text/plain", task.id);
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDragOverCol(null);
                      }}
                      onClick={() => onSelectTask(task)}
                      className={`bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm hover:border-blue-400 hover:shadow cursor-pointer transition group ${
                        draggingId === task.id ? "opacity-50" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <div className="flex items-center gap-1.5">
                          {canEdit && (
                            <GripVertical className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 cursor-grab" />
                          )}
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: accent }}
                          />
                          <span className="font-mono font-bold text-blue-700">
                            {task.id}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          น้ำหนัก {task.weightInCommittee}%
                        </span>
                      </div>

                      <h4 className="text-sm font-semibold text-slate-800 line-clamp-2 leading-snug">
                        {task.title}
                      </h4>
                      <p className="text-xs text-slate-500 mt-1 truncate">
                        {task.department}
                      </p>

                      {/* Two-Sided Header: หัวหน้าคณะกรรมการ & ครูผู้รับผิดชอบ */}
                      {(() => {
                        const heads = (task.assignments ?? []).filter(
                          (a) => a.assignmentType === "COMMITTEE_HEAD"
                        );
                        const teachers = (task.assignments ?? []).filter(
                          (a) => a.assignmentType === "TEACHER"
                        );
                        if (heads.length === 0 && teachers.length === 0) return null;
                        return (
                          <div className="mt-2 pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                            {heads.length > 0 && (
                              <div className="flex items-start gap-1 text-purple-700">
                                <Crown className="w-3 h-3 mt-0.5 shrink-0" />
                                <span className="line-clamp-1">
                                  <strong>หัวหน้าคณะฯ:</strong>{" "}
                                  {heads.slice(0, 2).map((h) => h.person.fullName).join(", ")}
                                  {heads.length > 2 ? ` +${heads.length - 2}` : ""}
                                </span>
                              </div>
                            )}
                            {teachers.length > 0 && (
                              <div className="flex items-start gap-1 text-blue-700">
                                <Users className="w-3 h-3 mt-0.5 shrink-0" />
                                <span className="line-clamp-1">
                                  <strong>ครูผู้รับผิดชอบ:</strong>{" "}
                                  {teachers.slice(0, 2).map((t) => t.person.fullName).join(", ")}
                                  {teachers.length > 2 ? ` +${teachers.length - 2}` : ""}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Progress Bar */}
                      <div className="mt-3">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-500">ความคืบหน้า</span>
                          <span className="font-bold text-slate-700 tabular-nums">
                            {task.progress}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.max(0, task.progress))}%`,
                              backgroundColor: accent,
                            }}
                          />
                        </div>
                      </div>

                      {/* Footer Metadata */}
                      <div className="mt-3 pt-2 border-t border-slate-100 space-y-1 text-[11px] text-slate-500">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatThaiDate(task.dueDate)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Paperclip className="w-3 h-3" />
                            {task.evidences.length} ไฟล์
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400">
                          <Clock className="w-3 h-3 shrink-0 text-emerald-600" />
                          <span>
                            บันทึกล่าสุด:{" "}
                            {task.lastRecordedAt
                              ? formatThaiDateTimeBE(task.lastRecordedAt)
                              : "ยังไม่เคยบันทึก"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
