import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MailCheck, MailOpen, Send } from 'lucide-react';
import { http, ApiRequestError } from '../../api/http';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { MessageItem } from '../../types/api';
import { formatDateTime } from '../../utils/format';
import { RoleBadge } from '../common/Badges';
import { Modal } from '../common/Modal';

interface MessageReaderModalProps {
  message: MessageItem | null;
  onClose: () => void;
  onUpdated?: (updated: MessageItem) => void;
}

export function MessageReaderModal({
  message,
  onClose,
  onUpdated,
}: MessageReaderModalProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [localMessage, setLocalMessage] = useState<MessageItem | null>(message);
  const [replyBody, setReplyBody] = useState('');

  useEffect(() => {
    setLocalMessage(message);
    setReplyBody('');
  }, [message]);

  const invalidateMessages = () => {
    void queryClient.invalidateQueries({ queryKey: ['messages'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['tab-counts'] });
  };

  const readMutation = useMutation({
    mutationFn: (isRead: boolean) =>
      http.patch<{ message: MessageItem }>(
        `/api/v1/messages/${localMessage!.id}/read`,
        { isRead },
      ),
    onSuccess: (res) => {
      setLocalMessage(res.message);
      onUpdated?.(res.message);
      invalidateMessages();
      showToast(res.message.isRead ? 'Marked as read' : 'Marked as unread');
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to update read status';
      showToast(msg, 'error');
    },
  });

  const replyMutation = useMutation({
    mutationFn: (body: string) =>
      http.post<{ message: MessageItem }>(
        `/api/v1/messages/${localMessage!.id}/replies`,
        { body },
      ),
    onSuccess: (res) => {
      setReplyBody('');
      setLocalMessage(res.message);
      onUpdated?.(res.message);
      invalidateMessages();
      showToast('Reply sent');
    },
    onError: (err) => {
      const msg = err instanceof ApiRequestError ? err.message : 'Failed to send reply';
      showToast(msg, 'error');
    },
  });

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyBody.trim();
    if (!trimmed || !localMessage) return;
    replyMutation.mutate(trimmed);
  };

  const isRecipient = Boolean(localMessage && user && localMessage.recipientId === user.id);

  return (
    <Modal
      isOpen={Boolean(localMessage)}
      onClose={onClose}
      size="lg"
      title={localMessage?.subject ?? 'Message'}
      subtitle={
        localMessage
          ? `From ${localMessage.sender.fullName} to ${localMessage.recipient.fullName}`
          : undefined
      }
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium"
        >
          Close
        </button>
      }
    >
      {localMessage && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#1e3a5f] text-white text-xs font-bold flex items-center justify-center">
                {localMessage.sender.initials}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {localMessage.sender.fullName}
                  </span>
                  <RoleBadge role={localMessage.sender.role} />
                </div>
                <div className="text-[11px] text-slate-400">
                  {formatDateTime(localMessage.createdAt)}
                </div>
              </div>
            </div>

            {isRecipient && (
              <button
                type="button"
                disabled={readMutation.isPending}
                onClick={() => readMutation.mutate(!localMessage.isRead)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
              >
                {localMessage.isRead ? (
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

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
            {localMessage.body}
          </div>

          {localMessage.replies.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Replies ({localMessage.replies.length})
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                {localMessage.replies.map((reply) => (
                  <div
                    key={reply.id}
                    className="p-3 rounded-xl bg-[#eef4fa]/70 border border-[#c9d9eb]/70"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-[#1e3a5f]">
                        {reply.sender.fullName}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(reply.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">
                      {reply.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleReply} className="pt-2 border-t border-slate-200 space-y-2.5">
            <textarea
              rows={2}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder="Write a quick reply..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={replyMutation.isPending || !replyBody.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                {replyMutation.isPending ? 'Sending...' : 'Send Reply'}
              </button>
            </div>
          </form>
        </div>
      )}
    </Modal>
  );
}
