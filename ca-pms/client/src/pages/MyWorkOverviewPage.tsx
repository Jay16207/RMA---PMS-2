import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Layers,
  Plus,
} from 'lucide-react';
import { http } from '../api/http';
import { TaskPriority, TasksSummaryPayload } from '../types/api';
import { formatShortDate } from '../utils/format';

interface PriorityBoxConfig {
  key: TaskPriority;
  title: string;
  subtitle: string;
  barColor: string;
  iconBg: string;
  iconColor: string;
  footerColor: string;
  footerLabel: string;
  hoverBorder: string;
  icon: typeof AlertTriangle;
}

const PRIORITY_BOXES: PriorityBoxConfig[] = [
  {
    key: 'CRITICAL',
    title: 'Critical',
    subtitle: 'Urgent statutory & imminent compliance deadlines',
    barColor: 'bg-[#dc2626]',
    iconBg: 'bg-[#fef2f2] border-[#fecaca]',
    iconColor: 'text-[#dc2626]',
    footerColor: 'text-[#b91c1c]',
    footerLabel: 'Open Critical Tasks',
    hoverBorder: 'hover:border-[#fecaca]',
    icon: AlertTriangle,
  },
  {
    key: 'HIGH',
    title: 'High Priority',
    subtitle: 'Active deliverables requiring near-term review',
    barColor: 'bg-[#f59e0b]',
    iconBg: 'bg-[#fffbeb] border-[#fde68a]',
    iconColor: 'text-[#f59e0b]',
    footerColor: 'text-[#92400e]',
    footerLabel: 'Open High Priority Tasks',
    hoverBorder: 'hover:border-[#fde68a]',
    icon: Clock,
  },
  {
    key: 'REGULAR',
    title: 'Regular',
    subtitle: 'Routine audits, books finalization & recurring work',
    barColor: 'bg-[#0284c7]',
    iconBg: 'bg-[#f0f9ff] border-[#bae6fd]',
    iconColor: 'text-[#0284c7]',
    footerColor: 'text-[#0369a1]',
    footerLabel: 'Open Regular Tasks',
    hoverBorder: 'hover:border-[#bae6fd]',
    icon: Layers,
  },
];

export function MyWorkOverviewPage() {
  const navigate = useNavigate();

  const { data, isLoading } = useQuery<TasksSummaryPayload>({
    queryKey: ['tasks-summary'],
    queryFn: () => http.get<TasksSummaryPayload>('/api/v1/tasks/summary'),
  });

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Work</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Select a priority bucket to manage your allotted tasks, update progress stages, or submit for review
          </p>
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

      {/* 3 Large Clickable Priority Boxes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {PRIORITY_BOXES.map((box) => {
          const Icon = box.icon;
          const count = data?.counts[box.key] ?? 0;
          const previews = data?.previews[box.key] ?? [];

          return (
            <button
              key={box.key}
              type="button"
              onClick={() => navigate(`/my-work/priority/${box.key}`)}
              className={`group text-left rounded-2xl bg-white border border-slate-200 ${box.hoverBorder} shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col`}
            >
              {/* 8px Top Color Bar */}
              <div className={`h-2 w-full ${box.barColor}`} />

              <div className="p-6 flex-1 flex flex-col w-full">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-base font-bold text-slate-900">{box.title}</div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {box.subtitle}
                    </p>
                  </div>
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${box.iconBg} ${box.iconColor}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                </div>

                <div className="mt-5 mb-4 flex items-baseline gap-2">
                  <span className="text-4xl font-bold text-slate-900 tracking-tight">
                    {isLoading ? '—' : count}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    pending task{count === 1 ? '' : 's'}
                  </span>
                </div>

                {/* Top 3 Preview Items */}
                <div className="flex-1 space-y-2 border-t border-slate-100 pt-4">
                  {previews.length === 0 && (
                    <div className="text-xs text-slate-400 py-4 text-center">
                      No pending tasks in {box.title}.
                    </div>
                  )}

                  {previews.map((task) => (
                    <div
                      key={task.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-800 truncate">
                          {task.client.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {task.title}
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 shrink-0">
                        {formatShortDate(task.dueDate)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Colored Footer Link */}
                <div
                  className={`mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold ${box.footerColor}`}
                >
                  <span>{box.footerLabel}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
