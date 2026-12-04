import { TaskStatus } from "@/lib/scoring";

export interface SubtaskItem {
  id: string;
  taskId: string;
  title: string;
  weight: number;
  isUnitBased: boolean;
  targetUnits: number;
  completedUnits: number;
  unitLabel: string;
}

export interface EvidenceItem {
  id: string;
  taskId: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  note: string | null;
  uploadedBy: string;
  createdAt: string;
}

export interface PersonItem {
  id: string;
  fullName: string;
  position: string;
  department?: string | null;
  username?: string | null;
  role?: string;
  lineDisplayName?: string | null;
  lineUserId?: string | null;
}

export type AssignmentType = "COMMITTEE_HEAD" | "TEACHER";

export interface TaskAssignmentItem {
  id: string;
  taskId: string;
  personId: string;
  assignmentType: AssignmentType;
  roleTitle: string;
  person: PersonItem;
}

export interface TaskItem {
  id: string;
  committeeId: string;
  committeeName?: string;
  committeeColor?: string;
  title: string;
  department: string;
  weightInCommittee: number;
  dueDate: string;
  status: TaskStatus;
  progress: number;
  lastRecordedAt: string | null;
  updatedAt: string;
  subtasks: SubtaskItem[];
  evidences: EvidenceItem[];
  assignments: TaskAssignmentItem[];
}

export interface CommitteeItem {
  id: string;
  name: string;
  weight: number;
  color: string;
  progress: number;
  tasks: TaskItem[];
}

export interface ProjectSummaryResponse {
  overallProgress: number;
  statusCounts: Record<TaskStatus, number>;
  committees: CommitteeItem[];
  tasks: TaskItem[];
  people: PersonItem[];
}
