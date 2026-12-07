import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Undo2 } from 'lucide-react';
import { http, ApiRequestError } from '../api/http';
import {
  ApprovalStatusBadge,
  CategoryBadge,
} from '../components/common/Badges';
import { Modal } from '../components/common/Modal';
import { TaskDetailModal } from '../components/modals/TaskDetailModal';
import { useToast } from '../context/ToastContext';
import { ApprovalStatus, TaskItem } from '../types/api';
import { formatRoleLabel, formatShortDate } from '../utils/format';

type SubmittedFilter = 'ALL' | ApprovalStatus;

const STATUS_PILLS: { key: SubmittedFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING_PRINCIPAL', label: 'Pending Principal' },
  { key: 'PENDING_MANAGER', label: 'Pending Manager' },
  { key: 'REVISION_REQUESTED', label: 'Revision Requested' },
];

export function SubmittedWorkPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<SubmittedFilter>('ALL');
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<TaskItem | null>(null);

  const queryParams = new URLSearchParams({ workflowStatus: 'SUBMITTED' });
  if (statusFilter !== 'ALL') {
    queryParams.set('approvalStatus', statusFilter);
  }

  const { data, isLoading } = useQuery<{ tasks: TaskItem[] }>({
    queryKey: ['tasks', 'SUBMITTED', statusFilter],
    queryFn: () =>
      http.get<{ tasks: TaskItem[] }>(`/api/v1/tasks?${queryParams.toString()}`),
  });

  const withdrawMutation = useMutation({
    mutationFn: (taskId: string) =>
      http.post<{ task: TaskItem }>(`/api/v1/tasks/${taskId}/withdraw`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tab-counts'] });
      setWithdrawTarget(null);
      showToast('Task withdrawn back to My Work');
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to withdraw task';
      showToast(msg, 'error');
    },
  });

  const tasks = data?.tasks ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Submitted Work
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Tasks awaiting Principal or Manager sign-off, or returned for revision
        </p>
      </div>

      {/* Status Filter Pills */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap items-center gap-2">
        {STATUS_PILLS.map((pill) => {
          const active = statusFilter === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => setStatusFilter(pill.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-[#eef4fa] border-[#c9d9eb] text-[#1e3a5f]'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Submitted Tasks Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">Client Name</th>
                <th className="py-3.5 px-4">Work Submitted</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Submitted On</th>
                <th className="py-3.5 px-4">Pending With</th>
                <th className="py-3.5 px-4">Approval Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                    Loading submitted tasks...
                  </td>
                </tr>
              )}

              {!isLoading && tasks.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                    No submitted tasks match this filter.
                  </td>
                </tr>
              )}

              {tasks.map((task) => (
                <tr key={task.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-semibold text-slate-900">
                      {task.client.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {task.client.clientCode} • {task.period}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 align-top max-w-xs">
                    <div className="font-semibold text-slate-900">{task.title}</div>
                    {task.submissionNote && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                        {task.submissionNote}
                      </p>
                    )}
                  </td>

                  <td className="py-3.5 px-4 align-top">
                    <CategoryBadge category={task.category} />
                  </td>

                  <td className="py-3.5 px-4 align-top text-xs font-medium text-slate-700 whitespace-nowrap">
                    {formatShortDate(task.submittedAt)}
                  </td>

                  <td className="py-3.5 px-4 align-top whitespace-nowrap">
                    {task.approver ? (
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          {task.approver.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatRoleLabel(task.approver.role)}
                        </div>
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>

                  <td className="py-3.5 px-4 align-top whitespace-nowrap">
                    <ApprovalStatusBadge status={task.approvalStatus} />
                  </td>

                  <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailTaskId(task.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => setWithdrawTarget(task)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-900 transition-colors"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        Withdraw
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <TaskDetailModal
        taskId={detailTaskId}
        onClose={() => setDetailTaskId(null)}
      />

      {/* In-Page Withdraw Confirmation Modal */}
      <Modal
        isOpen={Boolean(withdrawTarget)}
        onClose={() => setWithdrawTarget(null)}
        size="lg"
        title="Withdraw Task Submission"
        subtitle={
          withdrawTarget
            ? `${withdrawTarget.client.name} • ${withdrawTarget.title}`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setWithdrawTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium"
            >
              Keep Submitted
            </button>
            <button
              type="button"
              disabled={withdrawMutation.isPending}
              onClick={() => {
                if (withdrawTarget) {
                  withdrawMutation.mutate(withdrawTarget.id);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              <Undo2 className="w-4 h-4" />
              {withdrawMutation.isPending ? 'Withdrawing...' : 'Withdraw to My Work'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-700 leading-relaxed">
          Withdrawing this task removes it from the reviewer&apos;s approval queue and
          returns it to your <strong>My Work</strong> pending list so you can continue
          updating work status or remarks. A withdrawal entry will be recorded in the
          task&apos;s audit trail.
        </p>
      </Modal>
    </div>
  );
}
