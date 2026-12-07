import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCheck, Hourglass } from 'lucide-react';
import { http } from '../api/http';
import { FirmStatusSummaryPayload } from '../types/api';
import { formatRoleLabel, formatShortDate } from '../utils/format';

export function FirmStatusOverviewPage() {
  const navigate = useNavigate();

  const { data, isLoading } = useQuery<FirmStatusSummaryPayload>({
    queryKey: ['firm-status-summary'],
    queryFn: () =>
      http.get<FirmStatusSummaryPayload>('/api/v1/firm-status/summary'),
  });

  const pendingCount = data?.pendingCount ?? 0;
  const criticalPendingCount = data?.criticalPendingCount ?? 0;
  const completedCount = data?.completedCount ?? 0;
  const completedThisMonthCount = data?.completedThisMonthCount ?? 0;
  const pendingPreview = data?.pendingPreview ?? [];
  const completedPreview = data?.completedPreview ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Firm Status
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Firm-wide visibility into all ongoing client deliverables and completed engagements across every team member
        </p>
      </div>

      {/* Two Big Rectangular Boxes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Box 1: Pending Work */}
        <button
          type="button"
          onClick={() => navigate('/firm-status/pending')}
          className="group text-left rounded-2xl bg-white border-2 border-amber-200 hover:border-amber-400 shadow-xs hover:shadow-md transition-all overflow-hidden min-h-[340px] flex flex-col w-full"
        >
          {/* 10px Amber Accent Bar */}
          <div className="h-2.5 w-full bg-amber-500 shrink-0" />

          <div className="p-6 flex-1 flex flex-col w-full">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Pending Work</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Active client assignments across all staff
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <Hourglass className="w-6 h-6" />
              </div>
            </div>

            <div className="mt-5 mb-4 flex items-baseline gap-3">
              <span className="text-4xl font-bold text-slate-900 tracking-tight">
                {isLoading ? '—' : pendingCount}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c]">
                {criticalPendingCount} Critical
              </span>
            </div>

            <div className="flex-1 space-y-2 border-t border-slate-100 pt-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Upcoming Firm Deadlines
              </div>

              {pendingPreview.length === 0 && !isLoading && (
                <div className="text-xs text-slate-400 py-6 text-center">
                  No pending work across the firm.
                </div>
              )}

              {pendingPreview.map((task) => (
                <div
                  key={task.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {task.client.name} — {task.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      Taken by{' '}
                      {task.assignedTo
                        ? `${task.assignedTo.fullName} (${formatRoleLabel(task.assignedTo.role)})`
                        : 'Team Member'}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 border border-amber-200 text-amber-800 shrink-0">
                    Due {formatShortDate(task.dueDate)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="w-full px-6 py-3.5 bg-amber-50/70 border-t border-amber-100 flex items-center justify-between text-xs font-bold text-amber-900">
            <span>View All Firm Pending Work ({pendingCount})</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* Box 2: Completed Work */}
        <button
          type="button"
          onClick={() => navigate('/firm-status/completed')}
          className="group text-left rounded-2xl bg-white border-2 border-emerald-200 hover:border-emerald-400 shadow-xs hover:shadow-md transition-all overflow-hidden min-h-[340px] flex flex-col w-full"
        >
          {/* 10px Emerald Accent Bar */}
          <div className="h-2.5 w-full bg-emerald-600 shrink-0" />

          <div className="p-6 flex-1 flex flex-col w-full">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Completed Work</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Finished & signed-off client deliverables
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCheck className="w-6 h-6" />
              </div>
            </div>

            <div className="mt-5 mb-4 flex items-baseline gap-3">
              <span className="text-4xl font-bold text-slate-900 tracking-tight">
                {isLoading ? '—' : completedCount}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-700">
                {completedThisMonthCount} This Month
              </span>
            </div>

            <div className="flex-1 space-y-2 border-t border-slate-100 pt-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Recently Completed in Firm
              </div>

              {completedPreview.length === 0 && !isLoading && (
                <div className="text-xs text-slate-400 py-6 text-center">
                  No completed work recorded yet.
                </div>
              )}

              {completedPreview.map((task) => (
                <div
                  key={task.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {task.client.name} — {task.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      Completed by{' '}
                      {task.assignedTo
                        ? `${task.assignedTo.fullName} (${formatRoleLabel(task.assignedTo.role)})`
                        : 'Team Member'}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700 shrink-0">
                    {formatShortDate(task.completedAt)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="w-full px-6 py-3.5 bg-emerald-50/70 border-t border-emerald-100 flex items-center justify-between text-xs font-bold text-emerald-900">
            <span>View All Firm Completed Work ({completedCount})</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>
      </div>
    </div>
  );
}
