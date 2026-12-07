import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Eye, EyeOff, UserPlus, UserCheck } from 'lucide-react';
import { ApiRequestError, http } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { AdminUserItem, UserRole } from '../../types/api';
import { Modal } from '../common/Modal';

interface TeamMemberModalProps {
  isOpen: boolean;
  editingUser: AdminUserItem | null;
  onClose: () => void;
}

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'ARTICLE_ASSISTANT', label: 'Article Assistant' },
  { value: 'ACCOUNTANT', label: 'Accountant' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'PRINCIPAL', label: 'Principal' },
];

export function TeamMemberModal({
  isOpen,
  editingUser,
  onClose,
}: TeamMemberModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [userCode, setUserCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('ARTICLE_ASSISTANT');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isEdit = Boolean(editingUser);

  useEffect(() => {
    if (isOpen) {
      if (editingUser) {
        setUserCode(editingUser.userCode);
        setFullName(editingUser.fullName);
        setRole(editingUser.role);
        setPassword('');
      } else {
        setUserCode('');
        setFullName('');
        setRole('ARTICLE_ASSISTANT');
        setPassword('');
      }
      setShowPassword(false);
      setErrorMsg(null);
    }
  }, [isOpen, editingUser]);

  const mutation = useMutation({
    mutationFn: () => {
      if (editingUser) {
        return http.patch(`/api/v1/admin/users/${editingUser.id}`, {
          userCode: userCode.trim().toUpperCase(),
          fullName: fullName.trim(),
          role,
        });
      }
      return http.post('/api/v1/admin/users', {
        userCode: userCode.trim().toUpperCase(),
        fullName: fullName.trim(),
        role,
        password,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      void queryClient.invalidateQueries({ queryKey: ['team-members'] });
      showToast(isEdit ? 'Team member profile updated' : 'Team member added');
      onClose();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to save team member';
      setErrorMsg(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isEdit && password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    mutation.mutate();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Edit Team Member Profile' : 'Add Team Member'}
      subtitle={
        isEdit
          ? `Updating profile for ${editingUser?.fullName}`
          : 'Create a new staff login (counted toward 10-user active firm cap)'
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
            form="team-member-form"
            disabled={
              mutation.isPending ||
              !userCode.trim() ||
              !fullName.trim() ||
              (!isEdit && password.length < 8)
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            {isEdit ? (
              <UserCheck className="w-4 h-4" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            {mutation.isPending
              ? 'Saving...'
              : isEdit
                ? 'Save Changes'
                : 'Create User'}
          </button>
        </>
      }
    >
      <form id="team-member-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="member-code"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            User ID
          </label>
          <input
            id="member-code"
            type="text"
            required
            value={userCode}
            onChange={(e) => setUserCode(e.target.value)}
            placeholder="e.g. AA-03 or ACC-03"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 uppercase"
          />
        </div>

        <div>
          <label
            htmlFor="member-name"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Full Name
          </label>
          <input
            id="member-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Riya Kapoor"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800"
          />
        </div>

        <div>
          <label
            htmlFor="member-role"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Role
          </label>
          <select
            id="member-role"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800"
          >
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {!isEdit && (
          <div>
            <label
              htmlFor="member-password"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Initial Password (min 8 characters)
            </label>
            <div className="relative">
              <input
                id="member-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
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
        )}
      </form>
    </Modal>
  );
}
