import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, RotateCcw, Search } from 'lucide-react';
import { http } from '../api/http';
import { CategoryBadge, PriorityBadge } from '../components/common/Badges';
import { TaskReferencePills } from '../components/common/TaskReferencePills';
import { TaskDetailModal } from '../components/modals/TaskDetailModal';
import { TaskItem } from '../types/api';
import { formatShortDate } from '../utils/format';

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

function getRecentMonths(count = 12): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    options.push({
      value: `${y}-${m}`,
      label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    });
  }
  return options;
}

export function CompletedWorkPage() {
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('');
  const [priority, setPriority] = useState('');
  const [category, setCategory] = useState('All');
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  const monthOptions = useMemo(() => getRecentMonths(12), []);

  const queryParams = new URLSearchParams({ workflowStatus: 'COMPLETED' });
  if (search.trim()) queryParams.set('search', search.trim());
  if (month) queryParams.set('month', month);
  if (priority) queryParams.set('priority', priority);
  if (category !== 'All') queryParams.set('category', category);

  const { data, isLoading } = useQuery<{ tasks: TaskItem[] }>({
    queryKey: ['tasks', 'COMPLETED', search.trim(), month, priority, category],
    queryFn: () =>
      http.get<{ tasks: TaskItem[] }>(`/api/v1/tasks?${queryParams.toString()}`),
  });

  const tasks = data?.tasks ?? [];

  const resetFilters = () => {
    setSearch('');
    setMonth('');
    setPriority('');
    setCategory('All');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Completed Work
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Archive of approved and filed client deliverables with full audit trails
        </p>
      </div>

      {/* Filters & Work Type Chips */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by client name or work title..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label="Filter by completion month"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Months</option>
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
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

        {/* Work Type Filter Chips */}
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

      {/* Completed Tasks Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">Client Name</th>
                <th className="py-3.5 px-4">Work Completed</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Period</th>
                <th className="py-3.5 px-4">Completed On</th>
                <th className="py-3.5 px-4">Approved By</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                    Loading completed tasks...
                  </td>
                </tr>
              )}

              {!isLoading && tasks.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                    No completed work matches the selected filters.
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
                      {task.client.clientCode} • {task.client.entityType}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 align-top max-w-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {task.title}
                      </span>
                      <PriorityBadge priority={task.priority} />
                    </div>
                    {task.latestRemark && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                        {task.latestRemark}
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

                  <td className="py-3.5 px-4 align-top">
                    <CategoryBadge category={task.category} />
                  </td>

                  <td className="py-3.5 px-4 align-top text-xs font-medium text-slate-700 whitespace-nowrap">
                    {task.period}
                  </td>

                  <td className="py-3.5 px-4 align-top text-xs font-medium text-emerald-700 whitespace-nowrap">
                    {formatShortDate(task.completedAt)}
                  </td>

                  <td className="py-3.5 px-4 align-top text-xs font-medium text-slate-700 whitespace-nowrap">
                    {task.approver?.fullName ?? '—'}
                  </td>

                  <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setDetailTaskId(task.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View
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
