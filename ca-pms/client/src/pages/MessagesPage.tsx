import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MailCheck,
  MailOpen,
  MessageSquare,
  Plus,
  Search,
  Send,
} from 'lucide-react';
import { http, ApiRequestError } from '../api/http';
import { RoleBadge } from '../components/common/Badges';
import { ComposeMessageModal } from '../components/modals/ComposeMessageModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MessageItem } from '../types/api';
import { formatDateTime, formatRelativeTime } from '../utils/format';

export function MessagesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [isComposeOpen, setIsComposeOpen] = useState(false);

  const queryParams = new URLSearchParams({ filter });
  if (search.trim()) queryParams.set('search', search.trim());

  const { data, isLoading } = useQuery<{
    messages: MessageItem[];
    unreadCount: number;
  }>({
    queryKey: ['messages', filter, search.trim()],
    queryFn: () =>
      http.get<{ messages: MessageItem[]; unreadCount: number }>(
        `/api/v1/messages?${queryParams.toString()}`,
      ),
  });

  const messages = data?.messages ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  useEffect(() => {
    if (messages.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !messages.some((m) => m.id === selectedId)) {
      setSelectedId(messages[0]!.id);
    }
  }, [messages, selectedId]);

  const activeMessage = messages.find((m) => m.id === selectedId) ?? null;

  const invalidateMessages = () => {
    void queryClient.invalidateQueries({ queryKey: ['messages'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['tab-counts'] });
  };

  const readMutation = useMutation({
    mutationFn: ({ id, isRead }: { id: string; isRead: boolean }) =>
      http.patch<{ message: MessageItem }>(`/api/v1/messages/${id}/read`, {
        isRead,
      }),
    onSuccess: (res) => {
      invalidateMessages();
      showToast(res.message.isRead ? 'Marked as read' : 'Marked as unread');
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to update read status';
      showToast(msg, 'error');
    },
  });

  const replyMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      http.post<{ message: MessageItem }>(`/api/v1/messages/${id}/replies`, {
        body,
      }),
    onSuccess: () => {
      setReplyBody('');
      invalidateMessages();
      showToast('Reply sent');
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to send reply';
      showToast(msg, 'error');
    },
  });

  const handleReplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMessage || !replyBody.trim()) return;
    replyMutation.mutate({ id: activeMessage.id, body: replyBody.trim() });
  };

  const isRecipientOfActive = Boolean(
    activeMessage && user && activeMessage.recipientId === user.id,
  );

  return (
    <div className="space-y-5">
      {/* Top Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Messages
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {unreadCount} unread internal message{unreadCount === 1 ? '' : 's'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsComposeOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] text-white text-sm font-semibold shadow-sm transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          New Message
        </button>
      </div>

      {/* Two-Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Pane: Thread List */}
        <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 flex flex-col overflow-hidden min-h-[560px]">
          <div className="p-4 border-b border-slate-200 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search messages or team member..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder:text-slate-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === 'all'
                    ? 'bg-white text-[#1e3a5f] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Messages
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === 'unread'
                    ? 'bg-white text-[#1e3a5f] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-slate-100 max-h-[520px]">
            {isLoading && (
              <div className="p-6 text-center text-xs text-slate-400">
                Loading conversations...
              </div>
            )}

            {!isLoading && messages.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-400">
                No messages found.
              </div>
            )}

            {messages.map((msg) => {
              const selected = msg.id === activeMessage?.id;
              const isIncomingUnread =
                user && msg.recipientId === user.id && !msg.isRead;
              const counterparty =
                user && msg.senderId === user.id ? msg.recipient : msg.sender;
              const isSentByMe = user && msg.senderId === user.id;

              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => setSelectedId(msg.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    selected
                      ? 'bg-[#eef4fa] border-l-4 border-l-[#1e3a5f]'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isIncomingUnread && (
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                      )}
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {isSentByMe ? `To: ${counterparty.fullName}` : counterparty.fullName}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatRelativeTime(msg.createdAt)}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#1e3a5f] mt-1 truncate">
                    {msg.subject}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {msg.body}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Pane: Active Thread */}
        <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 flex flex-col overflow-hidden min-h-[560px]">
          {!activeMessage ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-400">
              <MessageSquare className="w-10 h-10 mb-3 text-slate-300" />
              <p className="text-sm font-medium text-slate-500">
                Select a conversation to read or send a reply
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900">
                    {activeMessage.subject}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {activeMessage.sender.fullName}
                    </span>
                    <RoleBadge role={activeMessage.sender.role} />
                    <span>→</span>
                    <span className="font-semibold text-slate-800">
                      {activeMessage.recipient.fullName}
                    </span>
                    <span>•</span>
                    <span>{formatDateTime(activeMessage.createdAt)}</span>
                  </div>
                </div>

                {isRecipientOfActive && (
                  <button
                    type="button"
                    disabled={readMutation.isPending}
                    onClick={() =>
                      readMutation.mutate({
                        id: activeMessage.id,
                        isRead: !activeMessage.isRead,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors shrink-0"
                  >
                    {activeMessage.isRead ? (
                      <>
                        <MailOpen className="w-3.5 h-3.5" />
                        Mark as Unread
                      </>
                    ) : (
                      <>
                        <MailCheck className="w-3.5 h-3.5 text-[#1e3a5f]" />
                        Mark as Read
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Message & Replies Scroll Area */}
              <div className="flex-1 p-6 overflow-y-auto custom-scrollbar space-y-4 max-h-[380px]">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {activeMessage.body}
                </div>

                {activeMessage.replies.map((reply) => {
                  const isMine = user && reply.senderId === user.id;
                  return (
                    <div
                      key={reply.id}
                      className={`p-4 rounded-xl border ${
                        isMine
                          ? 'bg-[#eef4fa] border-[#c9d9eb] ml-6'
                          : 'bg-white border-slate-200 mr-6'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-[#1e3a5f] text-white text-[10px] font-bold flex items-center justify-center">
                            {reply.sender.initials}
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {reply.sender.fullName}
                          </span>
                          <RoleBadge role={reply.sender.role} />
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(reply.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 pl-8 whitespace-pre-wrap">
                        {reply.body}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Reply Input */}
              <form
                onSubmit={handleReplySubmit}
                className="p-4 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
              >
                <textarea
                  rows={2}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write a reply to this thread..."
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={replyMutation.isPending || !replyBody.trim()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" />
                  {replyMutation.isPending ? 'Sending...' : 'Send Reply'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      <ComposeMessageModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onSent={(created) => {
          setFilter('all');
          setSelectedId(created.id);
        }}
      />
    </div>
  );
}
