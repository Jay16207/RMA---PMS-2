import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { StickyNote } from 'lucide-react';
import { http, ApiRequestError } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { NoteItem } from '../../types/api';
import { Modal } from '../common/Modal';

interface AddNoteModalProps {
  isOpen: boolean;
  editingNote?: NoteItem | null;
  onClose: () => void;
}

export function AddNoteModal({ isOpen, editingNote, onClose }: AddNoteModalProps) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const isEditing = Boolean(editingNote);

  useEffect(() => {
    if (!isOpen) {
      setTitle('');
      setBody('');
    } else if (editingNote) {
      setTitle(editingNote.title);
      setBody(editingNote.body);
    } else {
      setTitle('');
      setBody('');
    }
  }, [isOpen, editingNote]);

  const mutation = useMutation({
    mutationFn: () =>
      editingNote
        ? http.patch(`/api/v1/notes/${editingNote.id}`, {
            title: title.trim(),
            body: body.trim(),
          })
        : http.post('/api/v1/notes', {
            title: title.trim(),
            body: body.trim(),
          }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['notes'] });
      showToast(isEditing ? 'Note updated' : 'Note saved');
      onClose();
    },
    onError: (err) => {
      const msg = err instanceof ApiRequestError ? err.message : 'Failed to save note';
      showToast(msg, 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    mutation.mutate();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEditing ? 'Edit Scratchpad Note' : 'New Scratchpad Note'}
      subtitle="Personal work note stored securely for your account"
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
            form="add-note-form"
            disabled={mutation.isPending || !title.trim() || !body.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <StickyNote className="w-4 h-4" />
            {mutation.isPending
              ? 'Saving...'
              : isEditing
                ? 'Update Note'
                : 'Save Note'}
          </button>
        </>
      }
    >
      <form id="add-note-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="note-title"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Note Title
          </label>
          <input
            id="note-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. GSTR-9 Annual Turnover Reconciliation Notes"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
          />
        </div>

        <div>
          <label
            htmlFor="note-body"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Content
          </label>
          <textarea
            id="note-body"
            rows={4}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write down working assumptions, client checkpoints, or tax section references..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
          />
        </div>
      </form>
    </Modal>
  );
}
