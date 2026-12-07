import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Plus,
  Search,
  Send,
} from 'lucide-react';
import { http, ApiRequestError } from '../api/http';
import {
  CategoryBadge,
  PriorityBadge,
  WorkStageBadge,
} from '../components/common/Badges';
import { SubmitTaskModal } from '../components/modals/SubmitTaskModal';
import { TaskDetailModal } from '../components/modals/TaskDetailModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  TaskItem,
  TaskPriority,
  TasksSummaryPayload,
} from '../types/api';
import { formatShortDate } from '../utils/format';
import { isTaskOverdue } from '../utils/taskHelpers';

function normalizePriority(raw?: string): TaskPriority {
  if (raw === 'CRITICAL' || raw === 'HIGH' || raw === 'REGULAR') {
    return raw;
  }
  return 'CRITICAL';
}

export function MyWorkCategoryPage() {
  const { priority: rawPriority } = useParams();
  const priority = normalizePriority(rawPriority);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { showToast } = useToast();
  const isPrincipal = user?.role === 'PRINCIPAL';

  const [search, setSearch] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [submitTask, setSubmitTask] = useState<TaskItem | null>(null);

  const completeMutation = useMutation({
    mutationFn: (taskId: string) =>
      http.post<{ task: TaskItem }>(`/api/v1/tasks/${taskId}/complete`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tab-counts'] });
      void queryClient.invalidateQueries({ queryKey: ['firm-status-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['firm-status-tasks'] });
      showToast('Task moved to Completed Work');
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to complete task';
      showToast(msg, 'error');
    },
  });

  const { data: summary } = useQuery<TasksSummaryPayload>({
    queryKey: ['tasks-summary'],
    queryFn: () => http.get<TasksSummaryPayload>('/api/v1/tasks/summary'),
  });

  const queryParams = new URLSearchParams({
    workflowStatus: 'PENDING',
    priority,
  });
  if (search.trim()) {
    queryParams.set('search', search.trim());
  }

  const { data, isLoading } = useQuery<{ tasks: TaskItem[] }>({
    queryKey: ['tasks', 'PENDING', priority, search.trim()],
    queryFn: () => http.get<{ tasks: TaskItem[] }>(`/api/v1/tasks?${queryParams.toString()}`),
  });

  const tasks = data?.tasks ?? [];
  const overdueCount = tasks.filter((t) =>
    isTaskOverdue(t.dueDate, t.workflowStatus),
  ).length;
  const visibleTasks = overdueOnly
    ? tasks.filter((t) => isTaskOverdue(t.dueDate, t.workflowStatus))
    : tasks;

  const switcherPills: { key: TaskPriority; label: string; count: number }[] = [
    { key: 'CRITICAL', label: 'Critical', count: summary?.counts.CRITICAL ?? 0 },
    { key: 'HIGH', label: 'High Priority', count: summary?.counts.HIGH ?? 0 },
    { key: 'REGULAR', label: 'Regular', count: summary?.counts.REGULAR ?? 0 },
  ];

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/my-work')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            My Work
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">Pending Tasks</h1>
              <PriorityBadge priority={priority} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Click Details to update work stage or record remarks in the progress trail
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/my-work/new/clients')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] text-white text-sm font-semibold shadow-sm transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          New Task
        </button>
      </div>

      {/* Priority Switcher Pills + Search */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {switcherPills.map((pill) => {
            const active = pill.key === priority;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => navigate(`/my-work/priority/${pill.key}`)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#eef4fa] border-[#c9d9eb] text-[#1e3a5f]'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {pill.label} ({pill.count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full md:w-auto">
          <button
            type="button"
            onClick={() => setOverdueOnly((prev) => !prev)}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
              overdueOnly
                ? 'bg-rose-600 border-rose-600 text-white'
                : 'bg-rose-50/70 border-rose-200 text-rose-700 hover:bg-rose-100'
            }`}
          >
            <span>Overdue Only</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                overdueOnly
                  ? 'bg-white/20 text-white'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {overdueCount}
            </span>
          </button>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client or task..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder:text-slate-400"
            />
          </div>
        </div>
      </div>

      {/* Category Task Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">Client Name</th>
                <th className="py-3.5 px-4">Work & Stage</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Period</th>
                <th className="py-3.5 px-4">Due Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-slate-400">
                    Loading pending tasks...
                  </td>
                </tr>
              )}

              {!isLoading && visibleTasks.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-slate-400">
                    {overdueOnly
                      ? 'No overdue tasks in this priority view.'
                      : 'No pending tasks found in this priority view.'}
                  </td>
                </tr>
              )}

              {visibleTasks.map((task) => (
                <tr key={task.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-semibold text-slate-900 text-sm">
                      {task.client.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {task.client.clientCode} • Allotted by {task.assignedBy.fullName}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 align-top max-w-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 text-sm">
                        {task.title}
                      </span>
                      <WorkStageBadge stage={task.workStage} />
                    </div>
                    {task.latestRemark && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                        {task.latestRemark}
                      </p>
                    )}
                  </td>

                  <td className="py-3.5 px-4 align-top">
                    <CategoryBadge category={task.category} />
                  </td>

                  <td className="py-3.5 px-4 align-top text-xs font-medium text-slate-700 whitespace-nowrap">
                    {task.period}
                  </td>

                  <td className="py-3.5 px-4 align-top text-xs font-medium whitespace-nowrap">
                    {isTaskOverdue(task.dueDate, task.workflowStatus) ? (
                      <div className="flex flex-col items-start gap-1">
                        <span className="font-semibold text-rose-600">
                          {formatShortDate(task.dueDate)}
                        </span>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          Overdue
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-700">
                        {formatShortDate(task.dueDate)}
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailTaskId(task.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Details
                      </button>
                      {isPrincipal ? (
                        <button
                          type="button"
                          disabled={completeMutation.isPending}
                          onClick={() => completeMutation.mutate(task.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-xs font-semibold text-white transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSubmitTask(task)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1e3a5f] hover:bg-[#152b47] text-xs font-semibold text-white transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Submit
                        </button>
                      )}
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
        onRequestSubmit={(task) => {
          setDetailTaskId(null);
          setSubmitTask(task);
        }}
      />

      <SubmitTaskModal task={submitTask} onClose={() => setSubmitTask(null)} />
    </div>
  );
}
