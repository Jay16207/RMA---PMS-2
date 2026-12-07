import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { http, ApiRequestError } from '../../api/http';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { MessageItem, TeamMember } from '../../types/api';
import { formatRoleLabel } from '../../utils/format';
import { Modal } from '../common/Modal';

interface ComposeMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSent?: (message: MessageItem) => void;
}

export function ComposeMessageModal({
  isOpen,
  onClose,
  onSent,
}: ComposeMessageModalProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [recipientId, setRecipientId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const { data: teamData } = useQuery<{ members: TeamMember[] }>({
    queryKey: ['team-members'],
    queryFn: () => http.get<{ members: TeamMember[] }>('/api/v1/users/team'),
    enabled: isOpen,
  });

  const recipients =
    teamData?.members.filter((m) => m.id !== user?.id) ?? [];

  useEffect(() => {
    if (isOpen && recipients.length > 0 && !recipientId) {
      setRecipientId(recipients[0]!.id);
    }
    if (!isOpen) {
      setSubject('');
      setBody('');
      setRecipientId('');
    }
  }, [isOpen, recipients, recipientId]);

  const sendMutation = useMutation({
    mutationFn: () =>
      http.post<{ message: MessageItem }>('/api/v1/messages', {
        recipientId,
        subject: subject.trim(),
        body: body.trim(),
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['messages'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tab-counts'] });
      showToast('Message sent');
      onClose();
      onSent?.(res.message);
    },
    onError: (err) => {
      const msg = err instanceof ApiRequestError ? err.message : 'Failed to send message';
      showToast(msg, 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientId || !subject.trim() || !body.trim()) return;
    sendMutation.mutate();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="New Internal Message"
      subtitle="Send a message to a team member"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="compose-message-form"
            disabled={
              sendMutation.isPending ||
              !recipientId ||
              !subject.trim() ||
              !body.trim()
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <Send className="w-4 h-4" />
            {sendMutation.isPending ? 'Sending...' : 'Send Message'}
          </button>
        </>
      }
    >
      <form id="compose-message-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="msg-recipient"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Recipient
          </label>
          <select
            id="msg-recipient"
            value={recipientId}
            onChange={(e) => setRecipientId(e.target.value)}
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800"
          >
            <option value="">Select team member...</option>
            {recipients.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName} — {formatRoleLabel(member.role)} ({member.userCode})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="msg-subject"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Subject
          </label>
          <input
            id="msg-subject"
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. GSTR-2B discrepancy query for Surya Agro"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
          />
        </div>

        <div>
          <label
            htmlFor="msg-body"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Message
          </label>
          <textarea
            id="msg-body"
            rows={5}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your message..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
          />
        </div>
      </form>
    </Modal>
  );
}
