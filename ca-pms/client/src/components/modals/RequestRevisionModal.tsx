import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { ApiRequestError, http } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { TaskItem } from '../../types/api';
import { Modal } from '../common/Modal';

interface RequestRevisionModalProps {
  task: TaskItem | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export function RequestRevisionModal({
  task,
  onClose,
  onSuccess,
}: RequestRevisionModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!task) {
      setNote('');
    }
  }, [task]);

  const mutation = useMutation({
    mutationFn: () =>
      http.post<{ task: TaskItem }>(
        `/api/v1/approvals/${task!.id}/request-revision`,
        { note: note.trim() },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['firm-status-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['firm-status-tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tab-counts'] });
      void queryClient.invalidateQueries({ queryKey: ['task-detail', task?.id] });
      showToast('Revision instructions sent');
      onClose();
      onSuccess?.();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to request revision';
      showToast(msg, 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (note.trim().length < 3) return;
    mutation.mutate();
  };

  return (
    <Modal
      isOpen={Boolean(task)}
      onClose={onClose}
      size="lg"
      title="Request Revision"
      subtitle={
        task
          ? `${task.client.name} • ${task.title}`
          : undefined
      }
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
            form="request-revision-form"
            disabled={mutation.isPending || note.trim().length < 3}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            {mutation.isPending ? 'Sending...' : 'Request Revision'}
          </button>
        </>
      }
    >
      <form id="request-revision-form" onSubmit={handleSubmit} className="space-y-3">
        <p className="text-xs text-slate-500">
          Provide clear instructions for the team member. This note is recorded in
          the task&apos;s audit trail and marks the status as Revision Requested.
        </p>
        <div>
          <label
            htmlFor="revision-note"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Revision Instructions
          </label>
          <textarea
            id="revision-note"
            rows={4}
            required
            minLength={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Attach vendor confirmation for missing ITC invoice and recalculate net payable..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
          />
        </div>
      </form>
    </Modal>
  );
}
