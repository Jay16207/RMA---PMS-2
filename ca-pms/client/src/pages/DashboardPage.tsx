import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  ListTodo,
  MessageSquare,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { http, ApiRequestError } from '../api/http';
import { CategoryBadge, PriorityBadge, RoleBadge } from '../components/common/Badges';
import { AddNoteModal } from '../components/modals/AddNoteModal';
import { AddReminderModal } from '../components/modals/AddReminderModal';
import { MessageReaderModal } from '../components/modals/MessageReaderModal';
import { SubmitTaskModal } from '../components/modals/SubmitTaskModal';
import { TaskDetailModal } from '../components/modals/TaskDetailModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DashboardPayload, MessageItem, NoteItem, TaskItem } from '../types/api';
import {
  formatRelativeTime,
  formatShortDate,
  getGreeting,
} from '../utils/format';

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [msgFilter, setMsgFilter] = useState<'all' | 'unread'>('all');
  const [activeMessage, setActiveMessage] = useState<MessageItem | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [submitTask, setSubmitTask] = useState<TaskItem | null>(null);
  const [isAddReminderOpen, setIsAddReminderOpen] = useState(false);
  const [isAddNoteOpen, setIsAddNoteOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);

  const { data, isLoading } = useQuery<DashboardPayload>({
    queryKey: ['dashboard'],
    queryFn: () => http.get<DashboardPayload>('/api/v1/dashboard'),
  });

  const toggleReminderMutation = useMutation({
    mutationFn: ({ id, isDone }: { id: string; isDone: boolean }) =>
      http.patch(`/api/v1/reminders/${id}`, { isDone }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      showToast(
        err instanceof ApiRequestError ? err.message : 'Could not update reminder',
        'error',
      );
    },
  });

  const deleteReminderMutation = useMutation({
    mutationFn: (id: string) => http.delete(`/api/v1/reminders/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Reminder removed');
    },
    onError: (err) => {
      showToast(
        err instanceof ApiRequestError ? err.message : 'Could not delete reminder',
        'error',
      );
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (id: string) => http.delete(`/api/v1/notes/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Note removed');
    },
    onError: (err) => {
      showToast(
        err instanceof ApiRequestError ? err.message : 'Could not delete note',
        'error',
      );
    },
  });

  const firstName = user?.fullName.split(' ')[0] ?? 'Team Member';
  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const allMessages = data?.recentMessages ?? [];
  const filteredMessages =
    msgFilter === 'unread'
      ? allMessages.filter((m) => !m.isRead)
      : allMessages;

  return (
    <div className="space-y-6">
      {/* Top Row: Greeting + Quick New Task */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {todayFormatted} •{' '}
            <span className="font-semibold text-[#1e3a5f]">
              {data?.tabCounts.myWorkPending ?? 0} pending task(s)
            </span>{' '}
            in your queue
            {(user?.role === 'PRINCIPAL' || user?.role === 'MANAGER') &&
              typeof data?.firmPendingCount === 'number' && (
                <>
                  {' '}
                  •{' '}
                  <span className="font-semibold text-amber-700">
                    {data.firmPendingCount} total pending across the firm
                  </span>
                </>
              )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/my-work/new/clients')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] text-white text-sm font-semibold shadow-sm transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Quick New Task
        </button>
      </div>

      {/* Strict Side-by-Side 12-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch min-w-0">
        {/* Left: Full-height Message Notifications Card */}
        <section className="lg:col-span-4 min-w-0 rounded-2xl bg-white border border-slate-200 flex flex-col overflow-hidden min-h-[610px]">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#eef4fa] text-[#1e3a5f] flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Message Notifications
                </h2>
                <p className="text-[11px] text-slate-500">
                  {data?.unreadMessageCount ?? 0} unread message(s)
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setMsgFilter('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  msgFilter === 'all'
                    ? 'bg-white text-[#1e3a5f] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setMsgFilter('unread')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  msgFilter === 'unread'
                    ? 'bg-white text-[#1e3a5f] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Unread
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-slate-100">
            {isLoading && (
              <div className="p-6 text-center text-xs text-slate-400">
                Loading messages...
              </div>
            )}

            {!isLoading && filteredMessages.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-400">
                {msgFilter === 'unread'
                  ? 'No unread messages.'
                  : 'No recent messages.'}
              </div>
            )}

            {filteredMessages.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() => setActiveMessage(msg)}
                className={`w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors ${
                  !msg.isRead ? 'bg-[#eef4fa]/45' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {!msg.isRead && (
                      <span
                        className="w-2 h-2 rounded-full bg-blue-600 shrink-0"
                        title="Unread"
                      />
                    )}
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {msg.sender.fullName}
                    </span>
                    <RoleBadge role={msg.sender.role} />
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {formatRelativeTime(msg.createdAt)}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[#1e3a5f] mt-1.5 truncate">
                  {msg.subject}
                </div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                  {msg.body}
                </p>
              </button>
            ))}
          </div>

          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70">
            <button
              type="button"
              onClick={() => navigate('/messages')}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1e3a5f] hover:text-[#152b47]"
            >
              Open Full Messages Inbox
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Right: 2x2 Grid of 4 Big Rectangular Boxes */}
        <div className="lg:col-span-8 min-w-0 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Box 1: Reminders */}
          <section className="min-w-0 rounded-2xl bg-white border border-slate-200 flex flex-col min-h-[295px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Bell className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">Reminders</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsAddReminderOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#eef4fa] hover:bg-[#dce8f5] text-[#1e3a5f] text-xs font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto custom-scrollbar space-y-2.5 max-h-[245px]">
              {(data?.reminders ?? []).length === 0 && (
                <div className="h-full flex items-center justify-center text-xs text-slate-400 py-8">
                  No reminders yet. Add a quick follow-up reminder.
                </div>
              )}

              {(data?.reminders ?? []).map((rem) => (
                <div
                  key={rem.id}
                  className="flex items-start justify-between gap-2.5 p-2.5 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-slate-50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() =>
                      toggleReminderMutation.mutate({
                        id: rem.id,
                        isDone: !rem.isDone,
                      })
                    }
                    className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        rem.isDone
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {rem.isDone && <Check className="w-3 h-3" />}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-medium leading-snug ${
                          rem.isDone ? 'line-through text-slate-400' : 'text-slate-800'
                        }`}
                      >
                        {rem.text}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {rem.dueLabel}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteReminderMutation.mutate(rem.id)}
                    aria-label="Delete reminder"
                    className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Box 2: Notes */}
          <section className="rounded-2xl bg-white border border-slate-200 flex flex-col min-h-[295px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <StickyNote className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">Notes</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsAddNoteOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#eef4fa] hover:bg-[#dce8f5] text-[#1e3a5f] text-xs font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New Note
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto custom-scrollbar space-y-2.5 max-h-[245px]">
              {(data?.notes ?? []).length === 0 && (
                <div className="h-full flex items-center justify-center text-xs text-slate-400 py-8">
                  No notes yet. Save tax checkpoints or working scratchpad notes.
                </div>
              )}

              {(data?.notes ?? []).map((note) => (
                <div
                  key={note.id}
                  className="p-3 rounded-xl bg-amber-50/75 border border-amber-200/80 space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900">{note.title}</h3>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNote(note);
                          setIsAddNoteOpen(true);
                        }}
                        aria-label="Edit note"
                        className="p-1 rounded text-amber-700/60 hover:text-[#1e3a5f] hover:bg-amber-100/80 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNoteMutation.mutate(note.id)}
                        aria-label="Delete note"
                        className="p-1 rounded text-amber-700/60 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {note.body}
                  </p>
                  <div className="text-[10px] text-amber-800/70 pt-0.5">
                    Updated {formatRelativeTime(note.updatedAt)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Box 3: Pending Work List */}
          <section className="rounded-2xl bg-white border border-slate-200 flex flex-col min-h-[295px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
                  <ListTodo className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">Pending Work List</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/my-work')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e3a5f] hover:text-[#152b47]"
              >
                View All
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-3 flex-1 overflow-y-auto custom-scrollbar divide-y divide-slate-100 max-h-[245px]">
              {(data?.pendingTasksPreview ?? []).length === 0 && (
                <div className="h-full flex items-center justify-center text-xs text-slate-400 py-8">
                  All caught up! No pending tasks.
                </div>
              )}

              {(data?.pendingTasksPreview ?? []).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => setDetailTaskId(task.id)}
                  className="w-full text-left px-2.5 py-2.5 hover:bg-slate-50 rounded-xl transition-colors flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <PriorityBadge priority={task.priority} />
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {task.client.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-1 truncate">
                      {task.title} • {task.period}
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 shrink-0 mt-0.5">
                    Due {formatShortDate(task.dueDate)}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Box 4: Completed Work (This Month) */}
          <section className="rounded-2xl bg-white border border-slate-200 flex flex-col min-h-[295px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">
                  Completed Work (This Month)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/completed')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e3a5f] hover:text-[#152b47]"
              >
                View All
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-3 flex-1 overflow-y-auto custom-scrollbar divide-y divide-slate-100 max-h-[245px]">
              {(data?.completedThisMonth ?? []).length === 0 && (
                <div className="h-full flex items-center justify-center text-xs text-slate-400 py-8">
                  No tasks completed yet this month.
                </div>
              )}

              {(data?.completedThisMonth ?? []).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => setDetailTaskId(task.id)}
                  className="w-full text-left px-2.5 py-2.5 hover:bg-slate-50 rounded-xl transition-colors flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <CategoryBadge category={task.category} />
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {task.client.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-1 truncate">
                      {task.title} • {task.period}
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-emerald-700 shrink-0 mt-0.5">
                    {formatShortDate(task.completedAt)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Modals */}
      <MessageReaderModal
        message={activeMessage}
        onClose={() => setActiveMessage(null)}
        onUpdated={(updated) => setActiveMessage(updated)}
      />

      <TaskDetailModal
        taskId={detailTaskId}
        onClose={() => setDetailTaskId(null)}
        onRequestSubmit={(task) => {
          setDetailTaskId(null);
          setSubmitTask(task);
        }}
      />

      <SubmitTaskModal
        task={submitTask}
        onClose={() => setSubmitTask(null)}
      />

      <AddReminderModal
        isOpen={isAddReminderOpen}
        onClose={() => setIsAddReminderOpen(false)}
      />

      <AddNoteModal
        isOpen={isAddNoteOpen}
        editingNote={editingNote}
        onClose={() => {
          setIsAddNoteOpen(false);
          setEditingNote(null);
        }}
      />
    </div>
  );
}
