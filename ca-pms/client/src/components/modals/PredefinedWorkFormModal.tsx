import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ClipboardList } from 'lucide-react';
import { ApiRequestError, http } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { AdminPredefinedWorkItem, TaskPriority } from '../../types/api';
import { Modal } from '../common/Modal';

interface PredefinedWorkFormModalProps {
  isOpen: boolean;
  editingWork: AdminPredefinedWorkItem | null;
  onClose: () => void;
}

const CATEGORY_OPTIONS = [
  'GST',
  'TDS',
  'Income Tax',
  'Audit',
  'ROC',
  'Accounting',
];

export function PredefinedWorkFormModal({
  isOpen,
  editingWork,
  onClose,
}: PredefinedWorkFormModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('GST');
  const [defaultPriority, setDefaultPriority] = useState<TaskPriority>('REGULAR');
  const [estDays, setEstDays] = useState('3');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isEdit = Boolean(editingWork);

  useEffect(() => {
    if (isOpen) {
      if (editingWork) {
        setCode(editingWork.code);
        setTitle(editingWork.title);
        setCategory(editingWork.category);
        setDefaultPriority(editingWork.defaultPriority);
        setEstDays(String(editingWork.estDays));
      } else {
        setCode('');
        setTitle('');
        setCategory('GST');
        setDefaultPriority('REGULAR');
        setEstDays('3');
      }
      setErrorMsg(null);
    }
  }, [isOpen, editingWork]);

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        code: code.trim().toUpperCase(),
        title: title.trim(),
        category,
        defaultPriority,
        estDays: Number(estDays) || 3,
      };
      if (editingWork) {
        return http.patch(
          `/api/v1/admin/predefined-works/${editingWork.id}`,
          payload,
        );
      }
      return http.post('/api/v1/admin/predefined-works', payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-predefined-works'],
      });
      void queryClient.invalidateQueries({ queryKey: ['predefined-works'] });
      showToast(
        isEdit ? 'Predefined work updated' : 'Predefined work template added',
      );
      onClose();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to save predefined work';
      setErrorMsg(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    mutation.mutate();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Edit Predefined Work' : 'Add Predefined Work'}
      subtitle="Active work templates appear immediately in New Task Step 2"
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
            form="predefined-work-form"
            disabled={mutation.isPending || !code.trim() || title.trim().length < 3}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <ClipboardList className="w-4 h-4" />
            {mutation.isPending
              ? 'Saving...'
              : isEdit
                ? 'Save Template'
                : 'Add Template'}
          </button>
        </>
      }
    >
      <form id="predefined-work-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="pw-code"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Template Code
            </label>
            <input
              id="pw-code"
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. PW-11"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 uppercase"
            />
          </div>

          <div>
            <label
              htmlFor="pw-category"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Category
            </label>
            <select
              id="pw-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800"
            >
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="pw-title"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Work Template Title
          </label>
          <input
            id="pw-title"
            type="text"
            required
            minLength={3}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. GSTR-9 Annual Reconciliation & Return"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="pw-priority"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Default Priority
            </label>
            <select
              id="pw-priority"
              value={defaultPriority}
              onChange={(e) => setDefaultPriority(e.target.value as TaskPriority)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800"
            >
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High Priority</option>
              <option value="REGULAR">Regular</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pw-est-days"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Est. Days
            </label>
            <input
              id="pw-est-days"
              type="number"
              required
              min={1}
              max={365}
              value={estDays}
              onChange={(e) => setEstDays(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
