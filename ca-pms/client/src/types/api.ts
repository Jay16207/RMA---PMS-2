export type UserRole = 'ARTICLE_ASSISTANT' | 'ACCOUNTANT' | 'MANAGER' | 'PRINCIPAL';
export type TaskPriority = 'CRITICAL' | 'HIGH' | 'REGULAR';
export type TaskWorkflowStatus = 'PENDING' | 'SUBMITTED' | 'COMPLETED';
export type WorkStage = 'STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export type ApprovalStatus =
  | 'NONE'
  | 'PENDING_MANAGER'
  | 'PENDING_PRINCIPAL'
  | 'REVISION_REQUESTED'
  | 'APPROVED';
export type RemarkEventType =
  | 'REMARK'
  | 'STATUS_CHANGE'
  | 'SUBMITTED'
  | 'WITHDRAWN'
  | 'REVISION_REQUESTED'
  | 'APPROVED';

export interface UserProfile {
  id: string;
  userCode: string;
  fullName: string;
  initials: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
}

export interface TeamMember {
  id: string;
  userCode: string;
  fullName: string;
  initials: string;
  role: UserRole;
}

export interface ClientItem {
  id: string;
  clientCode: string;
  name: string;
  entityType: string;
  gstin: string | null;
  pan: string | null;
}

export interface PredefinedWorkItem {
  id: string;
  code: string;
  title: string;
  category: string;
  defaultPriority: TaskPriority;
  estDays: number;
}

export interface TaskRemarkItem {
  id: string;
  taskId: string;
  authorId: string;
  author: TeamMember;
  workStageSnapshot: WorkStage;
  eventType: RemarkEventType;
  body: string;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  taskCode: string;
  clientId: string;
  client: {
    id: string;
    clientCode: string;
    name: string;
    entityType: string;
    gstin?: string | null;
    pan?: string | null;
  };
  predefinedWorkId: string | null;
  predefinedWork?: {
    id: string;
    code: string;
    title: string;
    category: string;
  } | null;
  title: string;
  category: string;
  period: string;
  priority: TaskPriority;
  workflowStatus: TaskWorkflowStatus;
  workStage: WorkStage;
  approvalStatus: ApprovalStatus;
  dueDate: string;
  assignedToId: string;
  assignedTo?: TeamMember;
  assignedById: string;
  assignedBy: TeamMember;
  approverId: string | null;
  approver: TeamMember | null;
  latestRemark: string | null;
  submissionNote: string | null;
  filingReference?: string | null;
  workingPaperUrl?: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    remarkTrail: number;
  };
  remarkTrail?: TaskRemarkItem[];
}

export interface MessageReplyItem {
  id: string;
  messageId: string;
  senderId: string;
  sender: TeamMember;
  body: string;
  createdAt: string;
}

export interface MessageItem {
  id: string;
  senderId: string;
  sender: TeamMember;
  recipientId: string;
  recipient: TeamMember;
  subject: string;
  body: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  replies: MessageReplyItem[];
}

export interface ReminderItem {
  id: string;
  userId: string;
  text: string;
  dueLabel: string;
  dueAt: string | null;
  isDone: boolean;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface TabCounts {
  myWorkPending: number;
  completedTotal: number;
  submittedTotal: number;
  unreadMessages: number;
  firmPendingCount?: number;
  approvalsCount?: number;
}

export interface DashboardPayload {
  unreadMessageCount: number;
  recentMessages: MessageItem[];
  reminders: ReminderItem[];
  notes: NoteItem[];
  pendingTasksPreview: TaskItem[];
  completedThisMonth: TaskItem[];
  firmPendingCount?: number;
  approvalsCount?: number;
  tabCounts: TabCounts;
}

export interface TasksSummaryPayload {
  counts: {
    CRITICAL: number;
    HIGH: number;
    REGULAR: number;
    total: number;
  };
  previews: {
    CRITICAL: TaskItem[];
    HIGH: TaskItem[];
    REGULAR: TaskItem[];
  };
}

export interface FirmStatusSummaryPayload {
  pendingCount: number;
  criticalPendingCount: number;
  completedCount: number;
  completedThisMonthCount: number;
  pendingPreview: TaskItem[];
  completedPreview: TaskItem[];
}

export interface FirmStatusTasksPayload {
  tasks: TaskItem[];
  pendingCount: number;
  completedCount: number;
}

export interface ApprovalsPayload {
  tasks: TaskItem[];
  counts: {
    ALL: number;
    PENDING_PRINCIPAL: number;
    PENDING_MANAGER: number;
    REVISION_REQUESTED: number;
  };
}

export interface AdminUserItem {
  id: string;
  userCode: string;
  fullName: string;
  initials: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminUsersPayload {
  users: AdminUserItem[];
  activeCount: number;
  maxUsers: number;
}

export interface AdminClientItem {
  id: string;
  clientCode: string;
  name: string;
  entityType: string;
  gstin: string | null;
  pan: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPredefinedWorkItem {
  id: string;
  code: string;
  title: string;
  category: string;
  defaultPriority: TaskPriority;
  estDays: number;
  isActive: boolean;
}

export interface BulkClientImportRow {
  clientCode: string;
  name: string;
  entityType: string;
  gstin?: string;
  pan?: string;
}

export interface BulkClientsResponse {
  createdCount: number;
  skippedCount: number;
  errors: Array<{
    row: number;
    clientCode: string;
    reason: string;
  }>;
}

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  actor: {
    id: string;
    userCode: string;
    fullName: string;
    role: UserRole;
  } | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuditLogsPayload {
  logs: AuditLogItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  actions: string[];
}
