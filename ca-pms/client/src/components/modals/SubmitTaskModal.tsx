import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { http, ApiRequestError } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { TaskItem, TeamMember } from '../../types/api';
import { formatRoleLabel } from '../../utils/format';
import { Modal } from '../common/Modal';

interface SubmitTaskModalProps {
  task: TaskItem | null;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function SubmitTaskModal({
  task,
  onClose,
  onSubmitted,
}: SubmitTaskModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [approverId, setApproverId] = useState('');
  const [submissionNote, setSubmissionNote] = useState('');
  const [filingReference, setFilingReference] = useState('');
  const [workingPaperUrl, setWorkingPaperUrl] = useState('');

  const { data: teamData } = useQuery<{ members: TeamMember[] }>({
    queryKey: ['team-members'],
    queryFn: () => http.get<{ members: TeamMember[] }>('/api/v1/users/team'),
    enabled: Boolean(task),
  });

  const approvers =
    teamData?.members.filter(
      (m) => m.role === 'PRINCIPAL' || m.role === 'MANAGER',
    ) ?? [];

  useEffect(() => {
    if (task && approvers.length > 0 && !approverId) {
      const principal = approvers.find((a) => a.role === 'PRINCIPAL');
      setApproverId(principal?.id ?? approvers[0]?.id ?? '');
    }
  }, [task, approvers, approverId]);

  useEffect(() => {
    if (!task) {
      setSubmissionNote('');
      setApproverId('');
      setFilingReference('');
      setWorkingPaperUrl('');
    } else {
      setFilingReference(task.filingReference ?? '');
      setWorkingPaperUrl(task.workingPaperUrl ?? '');
    }
  }, [task]);

  const submitMutation = useMutation({
    mutationFn: () =>
      http.post<{ task: TaskItem }>(`/api/v1/tasks/${task!.id}/submit`, {
        approverId,
        submissionNote: submissionNote.trim(),
        ...(filingReference.trim()
          ? { filingReference: filingReference.trim() }
          : {}),
        ...(workingPaperUrl.trim()
          ? { workingPaperUrl: workingPaperUrl.trim() }
          : {}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tab-counts'] });
      void queryClient.invalidateQueries({ queryKey: ['task-detail', task?.id] });
      showToast('Task submitted for approval');
      onClose();
      onSubmitted?.();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to submit task';
      showToast(msg, 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!approverId || !submissionNote.trim()) return;
    submitMutation.mutate();
  };

  return (
    <Modal
      isOpen={Boolean(task)}
      onClose={onClose}
      size="lg"
      title="Submit Task for Approval"
      subtitle={task ? `${task.client.name} • ${task.title}` : undefined}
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
            form="submit-task-form"
            disabled={submitMutation.isPending || !approverId || !submissionNote.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <Send className="w-4 h-4" />
            {submitMutation.isPending ? 'Submitting...' : 'Submit Task'}
          </button>
        </>
      }
    >
      <form id="submit-task-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="approver-select"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Send To (Principal / Manager)
          </label>
          <select
            id="approver-select"
            value={approverId}
            onChange={(e) => setApproverId(e.target.value)}
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800"
          >
            <option value="">Select approver...</option>
            {approvers.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName} — {formatRoleLabel(member.role)} ({member.userCode})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="submission-note"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Submission Summary & Remarks
          </label>
          <textarea
            id="submission-note"
            rows={4}
            required
            value={submissionNote}
            onChange={(e) => setSubmissionNote(e.target.value)}
            placeholder="Summarize completed checks, reconciliation results, or pending notes for the reviewer..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="submit-filing-ref"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Filing Reference (Optional)
            </label>
            <input
              id="submit-filing-ref"
              type="text"
              maxLength={120}
              value={filingReference}
              onChange={(e) => setFilingReference(e.target.value)}
              placeholder="ARN / SRN / UDIN / Ack No."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label
              htmlFor="submit-working-paper"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Working Paper URL / Folder (Optional)
            </label>
            <input
              id="submit-working-paper"
              type="text"
              maxLength={500}
              value={workingPaperUrl}
              onChange={(e) => setWorkingPaperUrl(e.target.value)}
              placeholder="https://drive.google.com/... or \\NAS\Clients\..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
