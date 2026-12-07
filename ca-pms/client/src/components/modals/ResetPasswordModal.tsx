import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Eye, EyeOff, KeyRound } from 'lucide-react';
import { ApiRequestError, http } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { AdminUserItem } from '../../types/api';
import { Modal } from '../common/Modal';

interface ResetPasswordModalProps {
  targetUser: AdminUserItem | null;
  onClose: () => void;
}

export function ResetPasswordModal({
  targetUser,
  onClose,
}: ResetPasswordModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!targetUser) {
      setNewPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setErrorMsg(null);
    }
  }, [targetUser]);

  const mutation = useMutation({
    mutationFn: () =>
      http.post(`/api/v1/admin/users/${targetUser!.id}/reset-password`, {
        newPassword,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      showToast(`Password reset for ${targetUser?.userCode}`);
      onClose();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to reset password';
      setErrorMsg(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    mutation.mutate();
  };

  return (
    <Modal
      isOpen={Boolean(targetUser)}
      onClose={onClose}
      size="lg"
      title="Reset Team Member Password"
      subtitle={
        targetUser
          ? `${targetUser.fullName} (${targetUser.userCode}) — clears lockouts & revokes active sessions`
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
            form="reset-user-password-form"
            disabled={mutation.isPending || !newPassword || !confirmPassword}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <KeyRound className="w-4 h-4" />
            {mutation.isPending ? 'Resetting...' : 'Reset Password'}
          </button>
        </>
      }
    >
      <form
        id="reset-user-password-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {errorMsg && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="admin-reset-new-pw"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            New Password (min 8 characters)
          </label>
          <div className="relative">
            <input
              id="admin-reset-new-pw"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 pr-10 py-2.5 text-sm text-slate-800"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-reset-confirm-pw"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Confirm New Password
          </label>
          <input
            id="admin-reset-confirm-pw"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
          />
        </div>
      </form>
    </Modal>
  );
}
