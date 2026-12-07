import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  X,
} from 'lucide-react';
import { http, ApiRequestError } from '../api/http';
import { CategoryBadge, PriorityBadge } from '../components/common/Badges';
import { useAuth } from '../context/AuthContext';
import { useNewTaskDraft } from '../context/NewTaskDraftContext';
import { useToast } from '../context/ToastContext';
import { PredefinedWorkItem, TaskPriority, TeamMember } from '../types/api';
import { formatRoleLabel, toInputDateValue } from '../utils/format';

const WORK_CATEGORIES = [
  'All',
  'GST',
  'TDS',
  'Income Tax',
  'Audit',
  'ROC',
  'Accounting',
];

const CUSTOM_CATEGORIES = [
  'One-Time',
  'GST',
  'TDS',
  'Income Tax',
  'Audit',
  'ROC',
  'Accounting',
];

function defaultDueDate(daysAhead = 3): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return toInputDateValue(d);
}

export function NewTaskStep2WorkPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isLead = user?.role === 'PRINCIPAL' || user?.role === 'MANAGER';
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { selectedClients, setSelectedClients, clearDraft } = useNewTaskDraft();

  const [mode, setMode] = useState<'predefined' | 'custom'>('predefined');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [selectedWorkId, setSelectedWorkId] = useState<string>('');
  const [customTitle, setCustomTitle] = useState('');
  const [customCategory, setCustomCategory] = useState('One-Time');

  const [assignedToId, setAssignedToId] = useState<string>(() => user?.id ?? '');
  const [priority, setPriority] = useState<TaskPriority>('HIGH');
  const [dueDate, setDueDate] = useState(() => defaultDueDate(3));
  const [period, setPeriod] = useState('Dec 2026');
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (user?.id && !assignedToId) {
      setAssignedToId(user.id);
    }
  }, [user?.id, assignedToId]);

  const { data: teamData } = useQuery<{ members: TeamMember[] }>({
    queryKey: ['team-members'],
    queryFn: () => http.get<{ members: TeamMember[] }>('/api/v1/users/team'),
    enabled: isLead,
  });

  const teamMembers = teamData?.members ?? [];

  const { data: worksData, isLoading } = useQuery<{ works: PredefinedWorkItem[] }>({
    queryKey: ['predefined-works'],
    queryFn: () =>
      http.get<{ works: PredefinedWorkItem[] }>('/api/v1/predefined-works'),
  });

  const filteredWorks = useMemo(() => {
    const all = worksData?.works ?? [];
    if (categoryFilter === 'All') return all;
    return all.filter((w) => w.category === categoryFilter);
  }, [worksData, categoryFilter]);

  const handleSelectPredefined = (work: PredefinedWorkItem) => {
    setSelectedWorkId(work.id);
    setPriority(work.defaultPriority);
    setDueDate(defaultDueDate(work.estDays));
  };

  const createMutation = useMutation({
    mutationFn: () =>
      http.post<{ count: number }>('/api/v1/tasks/batch', {
        clientIds: selectedClients.map((c) => c.id),
        ...(isLead && assignedToId ? { assignedToId } : {}),
        mode,
        ...(mode === 'predefined'
          ? { predefinedWorkId: selectedWorkId }
          : {
              customTitle: customTitle.trim(),
              customCategory,
            }),
        priority,
        dueDate: new Date(`${dueDate}T18:00:00`).toISOString(),
        period: period.trim(),
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['firm-status'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tab-counts'] });
      clearDraft();
      const allottedOther =
        isLead && assignedToId && user?.id && assignedToId !== user.id;
      const targetMember = teamMembers.find((m) => m.id === assignedToId);
      showToast(
        allottedOther && targetMember
          ? `Allotted ${res.count} task(s) to ${targetMember.fullName}`
          : `Created ${res.count} task(s) successfully`,
      );
      navigate(allottedOther ? '/firm-status/pending' : `/my-work/priority/${priority}`);
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to create tasks';
      showToast(msg, 'error');
    },
  });

  if (selectedClients.length === 0) {
    return (
      <div className="max-w-[720px] mx-auto rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4">
        <h1 className="text-lg font-bold text-slate-900">No Clients Selected</h1>
        <p className="text-sm text-slate-500">
          Please select at least one client in Step 1 before configuring work details.
        </p>
        <button
          type="button"
          onClick={() => navigate('/my-work/new/clients')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] text-white text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Go to Step 1: Select Client(s)
        </button>
      </div>
    );
  }

  const canSubmit =
    selectedClients.length > 0 &&
    Boolean(dueDate) &&
    period.trim().length > 0 &&
    (mode === 'predefined'
      ? Boolean(selectedWorkId)
      : customTitle.trim().length >= 3);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    createMutation.mutate();
  };

  return (
    <div className="max-w-[1150px] mx-auto space-y-6">
      {/* Header + Step Indicator */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Configure Work & Settings
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Choose a predefined CA compliance template or enter a custom one-time work item
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => navigate('/my-work/new/clients')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            1. Client(s) ({selectedClients.length})
          </button>
          <span className="w-6 h-0.5 bg-[#1e3a5f]" />
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1e3a5f] text-white font-semibold">
            <span className="w-4 h-4 rounded-full bg-white text-[#1e3a5f] text-[10px] font-bold flex items-center justify-center">
              2
            </span>
            Choose Work
          </span>
        </div>
      </div>

      {/* Selected Clients Chips */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4">
        <div className="text-xs font-semibold text-slate-500 mb-2">
          Selected Clients ({selectedClients.length})
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedClients.map((client) => (
            <span
              key={client.id}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eef4fa] border border-[#c9d9eb] text-[#1e3a5f] text-xs font-semibold"
            >
              <span>
                {client.clientCode} • {client.name}
              </span>
              {selectedClients.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedClients((prev) =>
                      prev.filter((c) => c.id !== client.id),
                    )
                  }
                  aria-label={`Remove ${client.name}`}
                  className="p-0.5 rounded-full hover:bg-[#c9d9eb]/60"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      </div>

      {/* Main 12-Col Grid */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Mode Toggle + Work Selector */}
        <div className="lg:col-span-8 space-y-5">
          {/* 2-Card Mode Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setMode('predefined')}
              className={`text-left p-4 rounded-2xl border transition-all flex items-start gap-3 ${
                mode === 'predefined'
                  ? 'bg-[#eef4fa] border-[#1e3a5f] ring-2 ring-[#c9d9eb]'
                  : 'bg-white border-slate-200 hover:border-[#c9d9eb]'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  mode === 'predefined'
                    ? 'bg-[#1e3a5f] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Choose Predefined Work
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Standard GST, TDS, ITR, Audit, ROC & Accounting templates
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`text-left p-4 rounded-2xl border transition-all flex items-start gap-3 ${
                mode === 'custom'
                  ? 'bg-[#eef4fa] border-[#1e3a5f] ring-2 ring-[#c9d9eb]'
                  : 'bg-white border-slate-200 hover:border-[#c9d9eb]'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  mode === 'custom'
                    ? 'bg-[#1e3a5f] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <FilePlus2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Create New Work (One-Time)
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Custom assignment like CMA report, certification, or advisory
                </p>
              </div>
            </button>
          </div>

          {mode === 'predefined' ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap gap-2">
                {WORK_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                      categoryFilter === cat
                        ? 'bg-[#1e3a5f] border-[#1e3a5f] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {isLoading && (
                <div className="py-8 text-center text-xs text-slate-400">
                  Loading predefined works...
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredWorks.map((work) => {
                  const selected = selectedWorkId === work.id;
                  return (
                    <button
                      key={work.id}
                      type="button"
                      onClick={() => handleSelectPredefined(work)}
                      className={`text-left p-4 rounded-xl border transition-all space-y-2 ${
                        selected
                          ? 'bg-[#eef4fa] border-[#1e3a5f] ring-2 ring-[#c9d9eb]'
                          : 'bg-white border-slate-200 hover:border-[#c9d9eb] hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#1e3a5f]">
                          {work.code}
                        </span>
                        <CategoryBadge category={work.category} />
                      </div>
                      <div className="text-sm font-bold text-slate-900">
                        {work.title}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <PriorityBadge priority={work.defaultPriority} />
                        <span className="text-[11px] text-slate-500">
                          Est. {work.estDays} day(s)
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div>
                <label
                  htmlFor="custom-work-title"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Custom Work Title
                </label>
                <input
                  id="custom-work-title"
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g. Net Worth Certificate for Bank Loan Renewal"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
                />
              </div>

              <div>
                <label
                  htmlFor="custom-work-category"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Work Category
                </label>
                <select
                  id="custom-work-category"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800"
                >
                  {CUSTOM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Right 4 Cols: Task Settings Card */}
        <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
            Task Settings
          </h2>

          {isLead && (
            <div>
              <label
                htmlFor="task-allot-to"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Allot To
              </label>
              <select
                id="task-allot-to"
                value={assignedToId}
                onChange={(e) => setAssignedToId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800"
              >
                {teamMembers.length === 0 && user && (
                  <option value={user.id}>
                    {user.fullName} — {formatRoleLabel(user.role)} ({user.userCode})
                  </option>
                )}
                {teamMembers.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.fullName} — {formatRoleLabel(member.role)} ({member.userCode})
                    {member.id === user?.id ? ' (Myself)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="task-priority"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800"
            >
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High Priority</option>
              <option value="REGULAR">Regular</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="task-due-date"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Due Date
            </label>
            <input
              id="task-due-date"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
            />
          </div>

          <div>
            <label
              htmlFor="task-period"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Period / Financial Year
            </label>
            <input
              id="task-period"
              type="text"
              required
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              placeholder="e.g. Dec 2026 or Q3 FY26-27"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
            />
          </div>

          <div>
            <label
              htmlFor="task-remarks"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Initial Remarks (Optional)
            </label>
            <textarea
              id="task-remarks"
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Add initial instructions or starting notes..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div className="pt-2 space-y-2.5">
            <button
              type="submit"
              disabled={!canSubmit || createMutation.isPending}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              {createMutation.isPending
                ? 'Creating Tasks...'
                : `Create ${selectedClients.length} Task${
                    selectedClients.length === 1 ? '' : 's'
                  }`}
            </button>

            <button
              type="button"
              onClick={() => navigate('/my-work/new/clients')}
              className="w-full py-2 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Client Selection
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
