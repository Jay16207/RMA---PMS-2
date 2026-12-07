import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Loader,
  MessageSquarePlus,
  Pencil,
  PlayCircle,
  RotateCcw,
  Save,
  Send,
  UserCheck,
} from 'lucide-react';
import { http, ApiRequestError } from '../../api/http';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { TaskItem, TaskPriority, TeamMember, WorkStage } from '../../types/api';
import { formatDateTime, formatRoleLabel, formatShortDate } from '../../utils/format';
import { isTaskOverdue } from '../../utils/taskHelpers';
import {
  ApprovalStatusBadge,
  CategoryBadge,
  EventTypeBadge,
  PriorityBadge,
  RoleBadge,
  WorkStageBadge,
} from '../common/Badges';
import { Modal } from '../common/Modal';
import { TaskReferencePills } from '../common/TaskReferencePills';

interface TaskDetailModalProps {
  taskId: string | null;
  onClose: () => void;
  onRequestSubmit?: (task: TaskItem) => void;
  onApproveFromTrail?: (task: TaskItem) => void;
  onRequestRevisionFromTrail?: (task: TaskItem) => void;
}

const STAGE_OPTIONS: {
  value: WorkStage;
  label: string;
  desc: string;
  icon: typeof PlayCircle;
}[] = [
  {
    value: 'STARTED',
    label: 'Started',
    desc: 'Initial documents / data received',
    icon: PlayCircle,
  },
  {
    value: 'IN_PROGRESS',
    label: 'In Progress',
    desc: 'Working papers & reconciliation ongoing',
    icon: Loader,
  },
  {
    value: 'COMPLETED',
    label: 'Completed',
    desc: 'Ready for Principal / Manager review',
    icon: CheckCircle2,
  },
];

export function TaskDetailModal({
  taskId,
  onClose,
  onRequestSubmit,
  onApproveFromTrail,
  onRequestRevisionFromTrail,
}: TaskDetailModalProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [remarkBody, setRemarkBody] = useState('');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editAssigneeId, setEditAssigneeId] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('REGULAR');
  const [editDueDate, setEditDueDate] = useState('');
  const [editPeriod, setEditPeriod] = useState('');
  const [editFilingRef, setEditFilingRef] = useState('');
  const [editWorkingPaperUrl, setEditWorkingPaperUrl] = useState('');

  const { data, isLoading, isError, error } = useQuery<{ task: TaskItem }>({
    queryKey: ['task-detail', taskId],
    queryFn: () => http.get<{ task: TaskItem }>(`/api/v1/tasks/${taskId}`),
    enabled: Boolean(taskId),
  });

  const task = data?.task;
  const isLead = user?.role === 'PRINCIPAL' || user?.role === 'MANAGER';

  const { data: teamData } = useQuery<{ members: TeamMember[] }>({
    queryKey: ['team-members'],
    queryFn: () => http.get<{ members: TeamMember[] }>('/api/v1/users/team'),
    enabled: Boolean(taskId) && isLead,
  });

  useEffect(() => {
    setIsEditOpen(false);
  }, [taskId]);

  useEffect(() => {
    if (task) {
      setEditAssigneeId(task.assignedToId);
      setEditPriority(task.priority);
      const due = new Date(task.dueDate);
      const yyyy = due.getFullYear();
      const mm = String(due.getMonth() + 1).padStart(2, '0');
      const dd = String(due.getDate()).padStart(2, '0');
      setEditDueDate(`${yyyy}-${mm}-${dd}`);
      setEditPeriod(task.period);
      setEditFilingRef(task.filingReference ?? '');
      setEditWorkingPaperUrl(task.workingPaperUrl ?? '');
    }
  }, [task]);

  const invalidateTaskQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['task-detail', taskId] });
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['tasks-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['tab-counts'] });
    void queryClient.invalidateQueries({ queryKey: ['firm-status'] });
    void queryClient.invalidateQueries({ queryKey: ['firm-status-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['firm-status-tasks'] });
  };

  const completeMutation = useMutation({
    mutationFn: () =>
      http.post<{ task: TaskItem }>(`/api/v1/tasks/${taskId}/complete`, {}),
    onSuccess: () => {
      invalidateTaskQueries();
      showToast('Task moved to Completed Work');
      onClose();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to complete task';
      showToast(msg, 'error');
    },
  });

  const stageMutation = useMutation({
    mutationFn: (workStage: WorkStage) =>
      http.patch<{ task: TaskItem }>(`/api/v1/tasks/${taskId}/stage`, { workStage }),
    onSuccess: (res) => {
      invalidateTaskQueries();
      const label =
        STAGE_OPTIONS.find((s) => s.value === res.task.workStage)?.label ??
        res.task.workStage;
      showToast(`Work status updated to "${label}"`);
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to update work status';
      showToast(msg, 'error');
    },
  });

  const remarkMutation = useMutation({
    mutationFn: (body: string) =>
      http.post(`/api/v1/tasks/${taskId}/remarks`, { body }),
    onSuccess: () => {
      setRemarkBody('');
      invalidateTaskQueries();
      showToast('Remark added to progress trail');
    },
    onError: (err) => {
      const msg = err instanceof ApiRequestError ? err.message : 'Failed to add remark';
      showToast(msg, 'error');
    },
  });

  const leadUpdateMutation = useMutation({
    mutationFn: () =>
      http.patch<{ task: TaskItem }>(`/api/v1/tasks/${taskId}`, {
        assignedToId: editAssigneeId,
        priority: editPriority,
        dueDate: new Date(`${editDueDate}T18:00:00`).toISOString(),
        period: editPeriod.trim(),
        filingReference: editFilingRef.trim() ? editFilingRef.trim() : null,
        workingPaperUrl: editWorkingPaperUrl.trim() ? editWorkingPaperUrl.trim() : null,
      }),
    onSuccess: () => {
      invalidateTaskQueries();
      setIsEditOpen(false);
      showToast('Task allotment and details updated');
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to update task';
      showToast(msg, 'error');
    },
  });

  const handleAddRemark = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = remarkBody.trim();
    if (!trimmed) return;
    remarkMutation.mutate(trimmed);
  };

  const handleSaveLeadEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAssigneeId || !editDueDate || !editPeriod.trim()) return;
    leadUpdateMutation.mutate();
  };

  const isPending = task?.workflowStatus === 'PENDING';
  const isCompleted = task?.workflowStatus === 'COMPLETED';
  const isPrincipal = user?.role === 'PRINCIPAL';
  const isOwnTask = Boolean(task && user && task.assignedToId === user.id);
  const overdue = Boolean(task && isTaskOverdue(task.dueDate, task.workflowStatus));

  return (
    <Modal
      isOpen={Boolean(taskId)}
      onClose={onClose}
      size="3xl"
      title={task ? `${task.taskCode} — ${task.title}` : 'Task Details'}
      subtitle={
        task
          ? `${task.client.name} (${task.client.clientCode} • ${task.client.entityType})`
          : 'Loading task information...'
      }
      footer={
        <>
          {task && isPending && isPrincipal && isOwnTask && (
            <button
              type="button"
              disabled={completeMutation.isPending}
              onClick={() => completeMutation.mutate()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              {completeMutation.isPending ? 'Completing...' : 'Move to Completed Work'}
            </button>
          )}
          {task && isPending && !isPrincipal && isOwnTask && onRequestSubmit && (
            <button
              type="button"
              onClick={() => onRequestSubmit(task)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] text-white text-sm font-semibold transition-colors"
            >
              <Send className="w-4 h-4" />
              Submit for Approval
            </button>
          )}
          {task &&
            task.workflowStatus === 'SUBMITTED' &&
            onRequestRevisionFromTrail && (
              <button
                type="button"
                onClick={() => onRequestRevisionFromTrail(task)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-sm font-semibold transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Request Revision
              </button>
            )}
          {task &&
            task.workflowStatus === 'SUBMITTED' &&
            onApproveFromTrail && (
              <button
                type="button"
                onClick={() => onApproveFromTrail(task)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve Task
              </button>
            )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors"
          >
            Close
          </button>
        </>
      }
    >
      {isLoading && (
        <div className="py-12 text-center text-sm text-slate-500">
          Loading task details and progress trail...
        </div>
      )}

      {isError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error instanceof ApiRequestError
            ? error.message
            : 'Unable to load task details.'}
        </div>
      )}

      {task && (
        <div className="space-y-6">
          {/* Top Summary Banner */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CategoryBadge category={task.category} />
                <PriorityBadge priority={task.priority} />
                <WorkStageBadge stage={task.workStage} />
                {overdue && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                    Overdue
                  </span>
                )}
                {task.workflowStatus !== 'PENDING' && (
                  <ApprovalStatusBadge status={task.approvalStatus} />
                )}
              </div>

              {isPending && isLead && (
                <button
                  type="button"
                  onClick={() => setIsEditOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#c9d9eb] bg-white hover:bg-[#eef4fa] text-[#1e3a5f] text-xs font-semibold transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {isEditOpen ? 'Close Edit' : 'Edit / Reassign'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 text-xs">
              <div>
                <div className="text-slate-400 font-medium">Taken By</div>
                <div className="text-slate-900 font-semibold mt-0.5 flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    {task.assignedTo
                      ? `${task.assignedTo.fullName} (${formatRoleLabel(task.assignedTo.role)})`
                      : task.assignedBy.fullName}
                  </span>
                </div>
              </div>
              <div>
                <div className="text-slate-400 font-medium">Period / FY</div>
                <div className="text-slate-900 font-semibold mt-0.5 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  {task.period}
                </div>
              </div>
              <div>
                <div className="text-slate-400 font-medium">Deadline</div>
                <div
                  className={`font-semibold mt-0.5 flex items-center gap-1 ${
                    overdue ? 'text-rose-600' : 'text-slate-900'
                  }`}
                >
                  <Calendar
                    className={`w-3.5 h-3.5 shrink-0 ${
                      overdue ? 'text-rose-500' : 'text-slate-400'
                    }`}
                  />
                  {formatShortDate(task.dueDate)}
                </div>
              </div>
              <div>
                <div className="text-slate-400 font-medium">
                  {task.completedAt ? 'Completed On' : 'Allotted By'}
                </div>
                <div className="text-slate-900 font-semibold mt-0.5 flex items-center gap-1">
                  {task.completedAt ? (
                    <span className="text-emerald-700">
                      {formatShortDate(task.completedAt)}
                    </span>
                  ) : (
                    <span>{task.assignedBy.fullName}</span>
                  )}
                </div>
              </div>
            </div>

            {(task.filingReference || task.workingPaperUrl) && (
              <div className="pt-2 border-t border-slate-200/80">
                <TaskReferencePills
                  filingReference={task.filingReference}
                  workingPaperUrl={task.workingPaperUrl}
                />
              </div>
            )}

            {task.submissionNote && (
              <div className="pt-2 border-t border-slate-200/80 text-xs">
                <span className="font-semibold text-slate-700">Submission Note: </span>
                <span className="text-slate-600">{task.submissionNote}</span>
              </div>
            )}
          </div>

          {isEditOpen && isPending && isLead && (
            <form
              onSubmit={handleSaveLeadEdit}
              className="rounded-xl border border-[#c9d9eb] bg-[#f8fbff] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#1e3a5f] uppercase tracking-wider">
                  Edit Task Allotment & Deadline
                </h3>
                <span className="text-[11px] text-slate-500">
                  Changes will be logged in Progress Trail
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="edit-task-assignee"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Assign To
                  </label>
                  <select
                    id="edit-task-assignee"
                    value={editAssigneeId}
                    onChange={(e) => setEditAssigneeId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    {(teamData?.members ?? []).map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.fullName} ({formatRoleLabel(member.role)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-task-priority"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Priority
                  </label>
                  <select
                    id="edit-task-priority"
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="CRITICAL">Critical</option>
                    <option value="HIGH">High Priority</option>
                    <option value="REGULAR">Regular</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-task-due-date"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Due Date
                  </label>
                  <input
                    id="edit-task-due-date"
                    type="date"
                    required
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-task-period"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Period / FY
                  </label>
                  <input
                    id="edit-task-period"
                    type="text"
                    required
                    maxLength={60}
                    value={editPeriod}
                    onChange={(e) => setEditPeriod(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-task-filing-ref"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Filing Ref (ARN / SRN / UDIN)
                  </label>
                  <input
                    id="edit-task-filing-ref"
                    type="text"
                    maxLength={120}
                    value={editFilingRef}
                    onChange={(e) => setEditFilingRef(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-task-wp-url"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Working Paper URL / Folder
                  </label>
                  <input
                    id="edit-task-wp-url"
                    type="text"
                    maxLength={500}
                    value={editWorkingPaperUrl}
                    onChange={(e) => setEditWorkingPaperUrl(e.target.value)}
                    placeholder="Optional http(s) or folder"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={leadUpdateMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  {leadUpdateMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}

          {/* Section 1: Update Work Status (for Pending tasks) */}
          {isPending && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  1. Update Work Status
                </h3>
                <span className="text-xs text-slate-500">
                  Click a stage to record progress automatically
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {STAGE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const isActive = task.workStage === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={stageMutation.isPending}
                      onClick={() => {
                        if (!isActive) {
                          stageMutation.mutate(opt.value);
                        }
                      }}
                      className={`text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                        isActive
                          ? 'bg-[#eef4fa] border-[#1e3a5f] ring-2 ring-[#c9d9eb]'
                          : 'bg-white border-slate-200 hover:border-[#c9d9eb] hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-[#1e3a5f] text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-bold ${
                            isActive ? 'text-[#1e3a5f]' : 'text-slate-800'
                          }`}
                        >
                          {opt.label}
                        </div>
                        <div className="text-[11px] text-slate-500 leading-snug mt-0.5">
                          {opt.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section 2: Progress Remarks & Status Trail */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {isPending ? '2. Progress Remarks & Status Trail' : 'Progress Remarks & Status Trail'}
              </h3>
              <span className="text-xs text-slate-500">
                {task.remarkTrail?.length ?? 0} entries
              </span>
            </div>

            {(!isCompleted || isLead) && (
              <form onSubmit={handleAddRemark} className="space-y-2.5">
                <textarea
                  rows={3}
                  value={remarkBody}
                  onChange={(e) => setRemarkBody(e.target.value)}
                  placeholder="Write a progress remark, client follow-up update, or working note..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={remarkMutation.isPending || !remarkBody.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                  >
                    <MessageSquarePlus className="w-4 h-4" />
                    {remarkMutation.isPending ? 'Saving...' : 'Add Remark to Trail'}
                  </button>
                </div>
              </form>
            )}

            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-72 overflow-y-auto custom-scrollbar bg-white">
              {(!task.remarkTrail || task.remarkTrail.length === 0) && (
                <div className="p-6 text-center text-xs text-slate-400">
                  No remarks recorded yet.
                </div>
              )}

              {task.remarkTrail?.map((entry) => (
                <div key={entry.id} className="p-3.5 hover:bg-slate-50/70 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#1e3a5f] text-white text-[10px] font-bold flex items-center justify-center">
                        {entry.author.initials}
                      </span>
                      <span className="text-xs font-semibold text-slate-900">
                        {entry.author.fullName}
                      </span>
                      <RoleBadge role={entry.author.role} />
                      <EventTypeBadge eventType={entry.eventType} />
                      <WorkStageBadge stage={entry.workStageSnapshot} />
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 pl-8 leading-relaxed whitespace-pre-wrap">
                    {entry.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
