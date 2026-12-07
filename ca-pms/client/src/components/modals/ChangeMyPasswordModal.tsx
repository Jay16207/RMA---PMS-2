import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, Eye, EyeOff, KeyRound } from 'lucide-react';
import { ApiRequestError, http } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../common/Modal';

interface ChangeMyPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ChangeMyPasswordModal({
  isOpen,
  onClose,
}: ChangeMyPasswordModalProps) {
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswords(false);
      setValidationError(null);
    }
  }, [isOpen]);

  const mutation = useMutation({
    mutationFn: () =>
      http.post<{ changed: boolean }>('/api/v1/auth/change-password', {
        currentPassword,
        newPassword,
      }),
    onSuccess: () => {
      showToast('Password updated successfully');
      onClose();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to update password';
      setValidationError(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (newPassword.length < 8) {
      setValidationError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setValidationError('New password and confirmation do not match.');
      return;
    }

    mutation.mutate();
  };

  const inputType = showPasswords ? 'text' : 'password';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Change My Password"
      subtitle="Update your account password (other active sessions will be signed out)"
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
            form="change-my-password-form"
            disabled={
              mutation.isPending ||
              !currentPassword ||
              !newPassword ||
              !confirmPassword
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <KeyRound className="w-4 h-4" />
            {mutation.isPending ? 'Updating...' : 'Update Password'}
          </button>
        </>
      }
    >
      <form
        id="change-my-password-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {validationError && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{validationError}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="current-password"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Current Password
          </label>
          <input
            id="current-password"
            type={inputType}
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
          />
        </div>

        <div>
          <label
            htmlFor="new-password"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            New Password (min 8 characters)
          </label>
          <input
            id="new-password"
            type={inputType}
            required
            minLength={8}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
          />
        </div>

        <div>
          <label
            htmlFor="confirm-new-password"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Confirm New Password
          </label>
          <input
            id="confirm-new-password"
            type={inputType}
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowPasswords((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1e3a5f] hover:underline"
        >
          {showPasswords ? (
            <>
              <EyeOff className="w-3.5 h-3.5" />
              Hide passwords
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5" />
              Show passwords
            </>
          )}
        </button>
      </form>
    </Modal>
  );
}
