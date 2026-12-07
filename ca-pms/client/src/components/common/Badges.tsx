import {
  ApprovalStatus,
  RemarkEventType,
  TaskPriority,
  UserRole,
  WorkStage,
} from '../../types/api';
import { formatRoleLabel } from '../../utils/format';

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles: Record<TaskPriority, { cls: string; label: string }> = {
    CRITICAL: {
      cls: 'bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]',
      label: 'Critical',
    },
    HIGH: {
      cls: 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]',
      label: 'High Priority',
    },
    REGULAR: {
      cls: 'bg-[#f0f9ff] border-[#bae6fd] text-[#0369a1]',
      label: 'Regular',
    },
  };
  const cfg = styles[priority];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function CategoryBadge({ category }: { category: string }) {
  const map: Record<string, string> = {
    GST: 'bg-blue-50 text-blue-700 border-blue-200',
    TDS: 'bg-purple-50 text-purple-700 border-purple-200',
    'Income Tax': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Audit: 'bg-rose-50 text-rose-700 border-rose-200',
    ROC: 'bg-teal-50 text-teal-700 border-teal-200',
    Accounting: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'One-Time': 'bg-amber-50 text-amber-800 border-amber-200',
  };
  const cls = map[category] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${cls}`}
    >
      {category}
    </span>
  );
}

export function WorkStageBadge({ stage }: { stage: WorkStage }) {
  const map: Record<WorkStage, { cls: string; label: string; dot: string }> = {
    STARTED: {
      cls: 'bg-slate-100 text-slate-700 border-slate-200',
      label: 'Started',
      dot: 'bg-slate-500',
    },
    IN_PROGRESS: {
      cls: 'bg-[#eef4fa] text-[#1e3a5f] border-[#c9d9eb]',
      label: 'In Progress',
      dot: 'bg-[#1e3a5f]',
    },
    COMPLETED: {
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      label: 'Completed',
      dot: 'bg-emerald-600',
    },
  };
  const cfg = map[stage];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  const map: Record<ApprovalStatus, { cls: string; label: string }> = {
    NONE: {
      cls: 'bg-slate-100 text-slate-600 border-slate-200',
      label: 'Not Submitted',
    },
    PENDING_PRINCIPAL: {
      cls: 'bg-[#eef4fa] text-[#1e3a5f] border-[#c9d9eb]',
      label: 'Pending Principal',
    },
    PENDING_MANAGER: {
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      label: 'Pending Manager',
    },
    REVISION_REQUESTED: {
      cls: 'bg-rose-50 text-rose-700 border-rose-200',
      label: 'Revision Requested',
    },
    APPROVED: {
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      label: 'Approved',
    },
  };
  const cfg = map[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const map: Record<UserRole, string> = {
    PRINCIPAL: 'bg-[#eef4fa] text-[#1e3a5f] border-[#c9d9eb]',
    MANAGER: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    ACCOUNTANT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    ARTICLE_ASSISTANT: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${map[role]}`}
    >
      {formatRoleLabel(role)}
    </span>
  );
}

export function EventTypeBadge({ eventType }: { eventType: RemarkEventType }) {
  const map: Record<RemarkEventType, { cls: string; label: string }> = {
    REMARK: { cls: 'bg-slate-100 text-slate-700', label: 'Remark' },
    STATUS_CHANGE: { cls: 'bg-[#eef4fa] text-[#1e3a5f]', label: 'Stage Update' },
    SUBMITTED: { cls: 'bg-blue-50 text-blue-700', label: 'Submitted' },
    WITHDRAWN: { cls: 'bg-amber-50 text-amber-800', label: 'Withdrawn' },
    REVISION_REQUESTED: { cls: 'bg-rose-50 text-rose-700', label: 'Revision Requested' },
    APPROVED: { cls: 'bg-emerald-50 text-emerald-700', label: 'Approved' },
  };
  const cfg = map[eventType];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}
