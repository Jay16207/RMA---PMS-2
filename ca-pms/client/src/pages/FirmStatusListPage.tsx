import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Eye, RotateCcw, Search } from 'lucide-react';
import { http } from '../api/http';
import {
  CategoryBadge,
  PriorityBadge,
  WorkStageBadge,
} from '../components/common/Badges';
import { TaskDetailModal } from '../components/modals/TaskDetailModal';
import { FirmStatusTasksPayload, TeamMember } from '../types/api';
import { formatRoleLabel, formatShortDate } from '../utils/format';
import { isTaskOverdue } from '../utils/taskHelpers';

interface FirmStatusListPageProps {
  status: 'PENDING' | 'COMPLETED';
}

const WORK_TYPE_CHIPS = [
  'All',
  'GST',
  'TDS',
  'Income Tax',
  'Audit',
  'ROC',
  'Accounting',
  'One-Time',
];

export function FirmStatusListPage({ status }: FirmStatusListPageProps) {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [assigneeId, setAssigneeId] = useState('ALL');
  const [priority, setPriority] = useState('');
  const [category, setCategory] = useState('All');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  const { data: teamData } = useQuery<{ members: TeamMember[] }>({
    queryKey: ['team-members'],
    queryFn: () => http.get<{ members: TeamMember[] }>('/api/v1/users/team'),
  });

  const queryParams = new URLSearchParams({ status });
  if (search.trim()) queryParams.set('search', search.trim());
  if (assigneeId !== 'ALL') queryParams.set('assigneeId', assigneeId);
  if (priority) queryParams.set('priority', priority);
  if (category !== 'All') queryParams.set('category', category);

  const { data, isLoading } = useQuery<FirmStatusTasksPayload>({
    queryKey: [
      'firm-status-tasks',
      status,
      search.trim(),
      assigneeId,
      priority,
      category,
    ],
    queryFn: () =>
      http.get<FirmStatusTasksPayload>(
        `/api/v1/firm-status/tasks?${queryParams.toString()}`,
      ),
  });

  const tasks = data?.tasks ?? [];
  const pendingCount = data?.pendingCount ?? 0;
  const completedCount = data?.completedCount ?? 0;
  const members = teamData?.members ?? [];

  const isPendingView = status === 'PENDING';
  const overdueCount = isPendingView
    ? tasks.filter((t) => isTaskOverdue(t.dueDate, t.workflowStatus)).length
    : 0;
  const visibleTasks =
    isPendingView && overdueOnly
      ? tasks.filter((t) => isTaskOverdue(t.dueDate, t.workflowStatus))
      : tasks;

  const resetFilters = () => {
    setSearch('');
    setAssigneeId('ALL');
    setPriority('');
    setCategory('All');
    setOverdueOnly(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/firm-status')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Firm Status
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">
                {isPendingView ? 'Firm Pending Work' : 'Firm Completed Work'}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#eef4fa] text-[#1e3a5f] border border-[#c9d9eb]">
                {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isPendingView
                ? 'Active deliverables sorted by nearest deadline across all staff'
                : 'Completed engagements sorted by most recent sign-off'}
            </p>
          </div>
        </div>

        {/* Toggle Pills */}
        <div className="inline-flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => navigate('/firm-status/pending')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              isPendingView
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Pending Work ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => navigate('/firm-status/completed')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              !isPendingView
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Completed Work ({completedCount})
          </button>
        </div>
      </div>

      {/* Filter Bar Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client, work, or team member..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              aria-label="Filter by team member"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Team Members</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({formatRoleLabel(m.role)})
                </option>
              ))}
            </select>

            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              aria-label="Filter by priority"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Priorities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High Priority</option>
              <option value="REGULAR">Regular</option>
            </select>

            {isPendingView && (
              <button
                type="button"
                onClick={() => setOverdueOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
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
            )}

            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>
        </div>

        {/* Work Type Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          {WORK_TYPE_CHIPS.map((chip) => {
            const active = category === chip;
            return (
              <button
                key={chip}
                type="button"
                onClick={() => setCategory(chip)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#1e3a5f] border-[#1e3a5f] text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">Client Name</th>
                <th className="py-3.5 px-4">
                  {isPendingView ? 'Pending Work' : 'Completed Work'}
                </th>
                <th className="py-3.5 px-4">Taken By</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Priority</th>
                <th className="py-3.5 px-4">
                  {isPendingView ? 'Deadline' : 'Deadline & Done'}
                </th>
                <th className="py-3.5 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                    Loading firm-wide tasks...
                  </td>
                </tr>
              )}

              {!isLoading && visibleTasks.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                    {overdueOnly
                      ? 'No overdue tasks match the selected filters.'
                      : 'No tasks match the selected filters.'}
                  </td>
                </tr>
              )}

              {visibleTasks.map((task) => (
                <tr key={task.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-semibold text-slate-900">
                      {task.client.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {task.period}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 align-top max-w-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {task.title}
                      </span>
                      {isPendingView && <WorkStageBadge stage={task.workStage} />}
                    </div>
                    {task.latestRemark && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                        {task.latestRemark}
                      </p>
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

                  <td className="py-3.5 px-4 align-top">
                    <CategoryBadge category={task.category} />
                  </td>

                  <td className="py-3.5 px-4 align-top">
                    <PriorityBadge priority={task.priority} />
                  </td>

                  <td className="py-3.5 px-4 align-top whitespace-nowrap">
                    {isPendingView ? (
                      isTaskOverdue(task.dueDate, task.workflowStatus) ? (
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-xs font-semibold text-rose-600">
                            {formatShortDate(task.dueDate)}
                          </span>
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Overdue
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-slate-800">
                          {formatShortDate(task.dueDate)}
                        </span>
                      )
                    ) : (
                      <div>
                        <div className="text-xs font-semibold text-emerald-700">
                          {formatShortDate(task.completedAt)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Due: {formatShortDate(task.dueDate)}
                        </div>
                      </div>
                    )}
                  </td>

                  <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setDetailTaskId(task.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Details
                    </button>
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
    </div>
  );
}
