import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, History, RotateCcw } from 'lucide-react';
import { ApiRequestError, http } from '../api/http';
import {
  ApprovalStatusBadge,
  CategoryBadge,
  PriorityBadge,
} from '../components/common/Badges';
import { TaskReferencePills } from '../components/common/TaskReferencePills';
import { RequestRevisionModal } from '../components/modals/RequestRevisionModal';
import { TaskDetailModal } from '../components/modals/TaskDetailModal';
import { useToast } from '../context/ToastContext';
import { ApprovalsPayload, TaskItem } from '../types/api';
import { formatRoleLabel, formatShortDate } from '../utils/format';

type ApprovalFilter =
  | 'ALL'
  | 'PENDING_PRINCIPAL'
  | 'PENDING_MANAGER'
  | 'REVISION_REQUESTED';

const FILTER_PILLS: { key: ApprovalFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING_PRINCIPAL', label: 'Pending Principal' },
  { key: 'PENDING_MANAGER', label: 'Pending Manager' },
  { key: 'REVISION_REQUESTED', label: 'Revision Requested' },
];

export function ApprovalsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<ApprovalFilter>('ALL');
  const [trailTaskId, setTrailTaskId] = useState<string | null>(null);
  const [revisionTask, setRevisionTask] = useState<TaskItem | null>(null);

  const { data, isLoading } = useQuery<ApprovalsPayload>({
    queryKey: ['approvals', filter],
    queryFn: () =>
      http.get<ApprovalsPayload>(
        `/api/v1/approvals?approvalStatus=${filter}`,
      ),
  });

  const approveMutation = useMutation({
    mutationFn: (taskId: string) =>
      http.post<{ task: TaskItem }>(`/api/v1/approvals/${taskId}/approve`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['firm-status-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['firm-status-tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tab-counts'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks-summary'] });
      setTrailTaskId(null);
      showToast('Task approved and moved to Completed Work');
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to approve task';
      showToast(msg, 'error');
    },
  });

  const tasks = data?.tasks ?? [];
  const counts = data?.counts;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Approvals Queue
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Review submitted deliverables, inspect progress trails, request revisions, or issue final sign-off
        </p>
      </div>

      {/* Filter Pills */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap items-center gap-2">
        {FILTER_PILLS.map((pill) => {
          const active = filter === pill.key;
          const pillCount = counts ? counts[pill.key] : null;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => setFilter(pill.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-[#eef4fa] border-[#c9d9eb] text-[#1e3a5f]'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {pill.label}
              {pillCount !== null ? ` (${pillCount})` : ''}
            </button>
          );
        })}
      </div>

      {/* Approvals Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">Client & Period</th>
                <th className="py-3.5 px-4">Submitted Work</th>
                <th className="py-3.5 px-4">Submitted By</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Submitted On</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-slate-400">
                    Loading submitted tasks for approval...
                  </td>
                </tr>
              )}

              {!isLoading && tasks.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-slate-400">
                    No submitted tasks match this approval filter.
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
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {task.title}
                      </span>
                      <CategoryBadge category={task.category} />
                      <PriorityBadge priority={task.priority} />
                    </div>
                    {task.submissionNote && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                        {task.submissionNote}
                      </p>
                    )}
                    {(task.filingReference || task.workingPaperUrl) && (
                      <div className="mt-1.5">
                        <TaskReferencePills
                          filingReference={task.filingReference}
                          workingPaperUrl={task.workingPaperUrl}
                          compact
                        />
                      </div>
                    )}
                  </td>

                  <td className="py-3.5 px-4 align-top whitespace-nowrap">
                    {task.assignedTo ? (
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          {task.assignedTo.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatRoleLabel(task.assignedTo.role)}
                        </div>
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>

                  <td className="py-3.5 px-4 align-top whitespace-nowrap">
                    <ApprovalStatusBadge status={task.approvalStatus} />
                  </td>

                  <td className="py-3.5 px-4 align-top text-xs font-medium text-slate-700 whitespace-nowrap">
                    {formatShortDate(task.submittedAt)}
                  </td>

                  <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTrailTaskId(task.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                      >
                        <History className="w-3.5 h-3.5" />
                        Trail
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevisionTask(task)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-800 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Revision
                      </button>
                      <button
                        type="button"
                        disabled={approveMutation.isPending}
                        onClick={() => approveMutation.mutate(task.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-xs font-semibold text-white transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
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
        taskId={trailTaskId}
        onClose={() => setTrailTaskId(null)}
        onApproveFromTrail={(task) => approveMutation.mutate(task.id)}
        onRequestRevisionFromTrail={(task) => {
          setTrailTaskId(null);
          setRevisionTask(task);
        }}
      />

      <RequestRevisionModal
        task={revisionTask}
        onClose={() => setRevisionTask(null)}
      />
    </div>
  );
}
