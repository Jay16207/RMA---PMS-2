import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BellPlus } from 'lucide-react';
import { http, ApiRequestError } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../common/Modal';

interface AddReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DUE_PRESETS = ['Today, 5:00 PM', 'Tomorrow, 10:30 AM', 'This Week'];

export function AddReminderModal({ isOpen, onClose }: AddReminderModalProps) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [dueLabel, setDueLabel] = useState('Today, 5:00 PM');

  useEffect(() => {
    if (!isOpen) {
      setText('');
      setDueLabel('Today, 5:00 PM');
    }
  }, [isOpen]);

  const mutation = useMutation({
    mutationFn: () =>
      http.post('/api/v1/reminders', {
        text: text.trim(),
        dueLabel: dueLabel.trim(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['reminders'] });
      showToast('Reminder added');
      onClose();
    },
    onError: (err) => {
      const msg = err instanceof ApiRequestError ? err.message : 'Failed to add reminder';
      showToast(msg, 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !dueLabel.trim()) return;
    mutation.mutate();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Add Reminder"
      subtitle="Personal follow-up reminder for your dashboard"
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
            form="add-reminder-form"
            disabled={mutation.isPending || !text.trim() || !dueLabel.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <BellPlus className="w-4 h-4" />
            {mutation.isPending ? 'Saving...' : 'Add Reminder'}
          </button>
        </>
      }
    >
      <form id="add-reminder-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="reminder-text"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Reminder Description
          </label>
          <input
            id="reminder-text"
            type="text"
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. Call Apex Precision for updated credit note PDF"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
          />
        </div>

        <div>
          <label
            htmlFor="reminder-due"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Due Time / Label
          </label>
          <input
            id="reminder-due"
            type="text"
            required
            value={dueLabel}
            onChange={(e) => setDueLabel(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
          />
          <div className="flex flex-wrap gap-2 mt-2">
            {DUE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDueLabel(preset)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  dueLabel === preset
                    ? 'bg-[#eef4fa] border-[#c9d9eb] text-[#1e3a5f]'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}
