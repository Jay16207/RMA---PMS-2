import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Building2 } from 'lucide-react';
import { ApiRequestError, http } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { AdminClientItem } from '../../types/api';
import { Modal } from '../common/Modal';

interface ClientFormModalProps {
  isOpen: boolean;
  editingClient: AdminClientItem | null;
  onClose: () => void;
}

const ENTITY_OPTIONS = ['Pvt. Ltd.', 'LLP', 'Partnership', 'Proprietorship'];

export function ClientFormModal({
  isOpen,
  editingClient,
  onClose,
}: ClientFormModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [clientCode, setClientCode] = useState('');
  const [name, setName] = useState('');
  const [entityType, setEntityType] = useState('Pvt. Ltd.');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isEdit = Boolean(editingClient);

  useEffect(() => {
    if (isOpen) {
      if (editingClient) {
        setClientCode(editingClient.clientCode);
        setName(editingClient.name);
        setEntityType(editingClient.entityType);
        setGstin(editingClient.gstin ?? '');
        setPan(editingClient.pan ?? '');
      } else {
        setClientCode('');
        setName('');
        setEntityType('Pvt. Ltd.');
        setGstin('');
        setPan('');
      }
      setErrorMsg(null);
    }
  }, [isOpen, editingClient]);

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        clientCode: clientCode.trim().toUpperCase(),
        name: name.trim(),
        entityType,
        gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
        pan: pan.trim() ? pan.trim().toUpperCase() : null,
      };
      if (editingClient) {
        return http.patch(`/api/v1/admin/clients/${editingClient.id}`, payload);
      }
      return http.post('/api/v1/admin/clients', payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
      void queryClient.invalidateQueries({ queryKey: ['clients'] });
      showToast(isEdit ? 'Client updated' : 'Client added to Client Master');
      onClose();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to save client';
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
      title={isEdit ? 'Edit Client' : 'Add Client'}
      subtitle="Clients added here appear immediately in New Task Step 1"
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
            form="client-form"
            disabled={mutation.isPending || !clientCode.trim() || !name.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <Building2 className="w-4 h-4" />
            {mutation.isPending ? 'Saving...' : isEdit ? 'Save Client' : 'Add Client'}
          </button>
        </>
      }
    >
      <form id="client-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="client-code"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Client Code
            </label>
            <input
              id="client-code"
              type="text"
              required
              value={clientCode}
              onChange={(e) => setClientCode(e.target.value)}
              placeholder="e.g. CL-109"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 uppercase"
            />
          </div>

          <div>
            <label
              htmlFor="client-entity"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Entity Type
            </label>
            <select
              id="client-entity"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800"
            >
              {ENTITY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="client-name"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Client Name
          </label>
          <input
            id="client-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Horizon Fintech Pvt. Ltd."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="client-gstin"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              GSTIN (Optional)
            </label>
            <input
              id="client-gstin"
              type="text"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              placeholder="27AABCH1234F1Z5"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 uppercase font-mono"
            />
          </div>

          <div>
            <label
              htmlFor="client-pan"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              PAN (Optional)
            </label>
            <input
              id="client-pan"
              type="text"
              value={pan}
              onChange={(e) => setPan(e.target.value)}
              placeholder="AABCH1234F"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 uppercase font-mono"
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
