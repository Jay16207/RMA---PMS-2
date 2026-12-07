import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Edit3,
  KeyRound,
  Plus,
  RotateCcw,
  ScrollText,
  Search,
  Upload,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { ApiRequestError, http } from '../api/http';
import {
  CategoryBadge,
  PriorityBadge,
  RoleBadge,
} from '../components/common/Badges';
import { ClientFormModal } from '../components/modals/ClientFormModal';
import { CsvImportModal } from '../components/modals/CsvImportModal';
import { PredefinedWorkFormModal } from '../components/modals/PredefinedWorkFormModal';
import { ResetPasswordModal } from '../components/modals/ResetPasswordModal';
import { TeamMemberModal } from '../components/modals/TeamMemberModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  AdminClientItem,
  AdminPredefinedWorkItem,
  AdminUserItem,
  AdminUsersPayload,
  AuditLogsPayload,
} from '../types/api';
import { formatDateTime } from '../utils/format';

type AdminSubTab = 'team' | 'clients' | 'works' | 'audit';

const ENTITY_FILTER_OPTIONS = [
  'All',
  'Pvt. Ltd.',
  'LLP',
  'Partnership',
  'Proprietorship',
];

const WORK_CATEGORY_CHIPS = [
  'All',
  'GST',
  'TDS',
  'Income Tax',
  'Audit',
  'ROC',
  'Accounting',
];

export function FirmAdminPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [subTab, setSubTab] = useState<AdminSubTab>('team');

  // Team & Passwords state
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<AdminUserItem | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUserItem | null>(null);

  // Client Master state
  const [clientSearch, setClientSearch] = useState('');
  const [clientEntity, setClientEntity] = useState('All');
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<AdminClientItem | null>(null);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  // Predefined Works state
  const [workCategory, setWorkCategory] = useState('All');
  const [workModalOpen, setWorkModalOpen] = useState(false);
  const [editingWork, setEditingWork] = useState<AdminPredefinedWorkItem | null>(
    null,
  );

  // Audit Logs state
  const [auditPage, setAuditPage] = useState(1);
  const [auditAction, setAuditAction] = useState('ALL');

  // Queries
  const { data: usersData, isLoading: usersLoading } = useQuery<AdminUsersPayload>({
    queryKey: ['admin-users'],
    queryFn: () => http.get<AdminUsersPayload>('/api/v1/admin/users'),
  });

  const clientQueryParams = new URLSearchParams();
  if (clientSearch.trim()) clientQueryParams.set('search', clientSearch.trim());
  if (clientEntity !== 'All') clientQueryParams.set('entityType', clientEntity);

  const { data: clientsData, isLoading: clientsLoading } = useQuery<{
    clients: AdminClientItem[];
  }>({
    queryKey: ['admin-clients', clientSearch.trim(), clientEntity],
    queryFn: () =>
      http.get<{ clients: AdminClientItem[] }>(
        `/api/v1/admin/clients${
          clientQueryParams.toString() ? `?${clientQueryParams.toString()}` : ''
        }`,
      ),
    enabled: subTab === 'clients',
  });

  const workQueryParams = new URLSearchParams();
  if (workCategory !== 'All') workQueryParams.set('category', workCategory);

  const { data: worksData, isLoading: worksLoading } = useQuery<{
    works: AdminPredefinedWorkItem[];
  }>({
    queryKey: ['admin-predefined-works', workCategory],
    queryFn: () =>
      http.get<{ works: AdminPredefinedWorkItem[] }>(
        `/api/v1/admin/predefined-works${
          workQueryParams.toString() ? `?${workQueryParams.toString()}` : ''
        }`,
      ),
    enabled: subTab === 'works',
  });

  const auditQueryParams = new URLSearchParams({
    page: String(auditPage),
    limit: '50',
  });
  if (auditAction !== 'ALL') {
    auditQueryParams.set('action', auditAction);
  }

  const { data: auditData, isLoading: auditLoading } = useQuery<AuditLogsPayload>({
    queryKey: ['admin-audit-logs', auditPage, auditAction],
    queryFn: () =>
      http.get<AuditLogsPayload>(
        `/api/v1/admin/audit-logs?${auditQueryParams.toString()}`,
      ),
    enabled: subTab === 'audit',
  });

  // Mutations
  const toggleUserStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      http.patch(`/api/v1/admin/users/${id}/status`, { isActive }),
    onSuccess: (_res, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      void queryClient.invalidateQueries({ queryKey: ['team-members'] });
      showToast(
        vars.isActive ? 'Team member activated' : 'Team member deactivated',
      );
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to update member status';
      showToast(msg, 'error');
    },
  });

  const toggleClientArchiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      http.patch(`/api/v1/admin/clients/${id}`, { isActive }),
    onSuccess: (_res, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
      void queryClient.invalidateQueries({ queryKey: ['clients'] });
      showToast(vars.isActive ? 'Client restored' : 'Client archived');
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to update client status';
      showToast(msg, 'error');
    },
  });

  const toggleWorkStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      http.patch(`/api/v1/admin/predefined-works/${id}`, { isActive }),
    onSuccess: (_res, vars) => {
      void queryClient.invalidateQueries({
        queryKey: ['admin-predefined-works'],
      });
      void queryClient.invalidateQueries({ queryKey: ['predefined-works'] });
      showToast(
        vars.isActive ? 'Work template enabled' : 'Work template disabled',
      );
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to update template status';
      showToast(msg, 'error');
    },
  });

  const activeCount = usersData?.activeCount ?? 0;
  const maxUsers = usersData?.maxUsers ?? 10;
  const capacityPercent = Math.min(100, Math.round((activeCount / maxUsers) * 100));

  return (
    <div className="space-y-6">
      {/* Header + Segmented Sub-Tab Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Firm Admin & Settings
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage team seats & credentials, client master records, and standardized CA work templates
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 p-1.5 rounded-2xl shadow-xs self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('team')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              subTab === 'team'
                ? 'bg-[#1e3a5f] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              Team & Passwords ({activeCount}/{maxUsers})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('clients')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              subTab === 'clients'
                ? 'bg-[#1e3a5f] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Client Master</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('works')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              subTab === 'works'
                ? 'bg-[#1e3a5f] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Predefined Works</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              subTab === 'audit'
                ? 'bg-[#1e3a5f] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            <span>Audit Logs</span>
          </button>
        </div>
      </div>

      {/* Sub-Tab 1: Team & Passwords */}
      {subTab === 'team' && (
        <div className="space-y-5">
          {/* Seat Capacity Bar Card */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1 max-w-xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">
                  {activeCount} of {maxUsers} Active Team Members
                </span>
                <span className="font-semibold text-[#1e3a5f]">
                  {maxUsers - activeCount} seat(s) available
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-[#1e3a5f] rounded-full transition-all"
                  style={{ width: `${capacityPercent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              disabled={activeCount >= maxUsers}
              onClick={() => {
                setEditingMember(null);
                setTeamModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors self-start sm:self-auto"
            >
              <UserPlus className="w-4 h-4" />
              Add Team Member
            </button>
          </div>

          {/* Team Table */}
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-4">User ID</th>
                    <th className="py-3.5 px-4">Full Name</th>
                    <th className="py-3.5 px-4">Role</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Last Login</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {usersLoading && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-xs text-slate-400">
                        Loading team directory...
                      </td>
                    </tr>
                  )}

                  {(usersData?.users ?? []).map((member) => {
                    const isSelf = member.id === currentUser?.id;
                    return (
                      <tr key={member.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-[#1e3a5f] text-xs whitespace-nowrap">
                          {member.userCode}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <span className="w-7 h-7 rounded-full bg-[#1e3a5f] text-white text-xs font-bold flex items-center justify-center shrink-0">
                              {member.initials}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {member.fullName}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <RoleBadge role={member.role} />
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              member.isActive
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-slate-100 border-slate-200 text-slate-500'
                            }`}
                          >
                            {member.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(member.lastLoginAt)}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMember(member);
                                setTeamModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit Profile
                            </button>
                            <button
                              type="button"
                              onClick={() => setResetTarget(member)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#c9d9eb] bg-[#eef4fa] hover:bg-[#dce8f5] text-xs font-semibold text-[#1e3a5f]"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              Reset Password
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                disabled={toggleUserStatusMutation.isPending}
                                onClick={() =>
                                  toggleUserStatusMutation.mutate({
                                    id: member.id,
                                    isActive: !member.isActive,
                                  })
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                                  member.isActive
                                    ? 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700'
                                    : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                                }`}
                              >
                                {member.isActive ? (
                                  <>
                                    <UserX className="w-3.5 h-3.5" />
                                    Deactivate
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5" />
                                    Activate
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 2: Client Master */}
      {subTab === 'clients' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Search client code, name, GSTIN, or PAN..."
                  className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder:text-slate-400"
                />
              </div>

              <select
                value={clientEntity}
                onChange={(e) => setClientEntity(e.target.value)}
                aria-label="Filter by Entity Type"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
              >
                {ENTITY_FILTER_OPTIONS.map((et) => (
                  <option key={et} value={et}>
                    {et === 'All' ? 'All Entity Types' : et}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setCsvImportOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#c9d9eb] bg-[#eef4fa] hover:bg-[#dce8f5] text-[#1e3a5f] text-sm font-semibold transition-colors"
              >
                <Upload className="w-4 h-4" />
                Import CSV
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingClient(null);
                  setClientModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] text-white text-sm font-semibold shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Client
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Code</th>
                    <th className="py-3.5 px-4">Client Name</th>
                    <th className="py-3.5 px-4">Entity</th>
                    <th className="py-3.5 px-4">GSTIN</th>
                    <th className="py-3.5 px-4">PAN</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {clientsLoading && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                        Loading clients...
                      </td>
                    </tr>
                  )}

                  {!clientsLoading && (clientsData?.clients ?? []).length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                        No clients match your search.
                      </td>
                    </tr>
                  )}

                  {(clientsData?.clients ?? []).map((client) => (
                    <tr key={client.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-[#1e3a5f] text-xs whitespace-nowrap">
                        {client.clientCode}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {client.name}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {client.entityType}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-slate-600 whitespace-nowrap">
                        {client.gstin ?? '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-slate-600 whitespace-nowrap">
                        {client.pan ?? '—'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            client.isActive
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-slate-100 border-slate-200 text-slate-500'
                          }`}
                        >
                          {client.isActive ? 'Active' : 'Archived'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClient(client);
                              setClientModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={toggleClientArchiveMutation.isPending}
                            onClick={() =>
                              toggleClientArchiveMutation.mutate({
                                id: client.id,
                                isActive: !client.isActive,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                              client.isActive
                                ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800'
                                : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {client.isActive ? (
                              <>
                                <Archive className="w-3.5 h-3.5" />
                                Archive
                              </>
                            ) : (
                              <>
                                <RotateCcw className="w-3.5 h-3.5" />
                                Restore
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Predefined Works */}
      {subTab === 'works' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {WORK_CATEGORY_CHIPS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setWorkCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    workCategory === cat
                      ? 'bg-[#1e3a5f] border-[#1e3a5f] text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingWork(null);
                setWorkModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] text-white text-sm font-semibold shadow-sm transition-colors self-start md:self-auto"
            >
              <Plus className="w-4 h-4" />
              Add Predefined Work
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Code</th>
                    <th className="py-3.5 px-4">Work Template Title</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Default Priority</th>
                    <th className="py-3.5 px-4">Est. Days</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {worksLoading && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                        Loading predefined work templates...
                      </td>
                    </tr>
                  )}

                  {!worksLoading && (worksData?.works ?? []).length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                        No predefined work templates in this category.
                      </td>
                    </tr>
                  )}

                  {(worksData?.works ?? []).map((work) => (
                    <tr key={work.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-[#1e3a5f] text-xs whitespace-nowrap">
                        {work.code}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {work.title}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <CategoryBadge category={work.category} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <PriorityBadge priority={work.defaultPriority} />
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {work.estDays} day(s)
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            work.isActive
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-slate-100 border-slate-200 text-slate-500'
                          }`}
                        >
                          {work.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingWork(work);
                              setWorkModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={toggleWorkStatusMutation.isPending}
                            onClick={() =>
                              toggleWorkStatusMutation.mutate({
                                id: work.id,
                                isActive: !work.isActive,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                              work.isActive
                                ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800'
                                : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {work.isActive ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {subTab === 'audit' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="audit-action-filter"
                className="text-xs font-semibold text-slate-600"
              >
                Filter by Action:
              </label>
              <select
                id="audit-action-filter"
                value={auditAction}
                onChange={(e) => {
                  setAuditAction(e.target.value);
                  setAuditPage(1);
                }}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
              >
                <option value="ALL">All Actions</option>
                {(auditData?.actions ?? []).map((action) => (
                  <option key={action} value={action}>
                    {action}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs text-slate-500 font-medium">
              {auditData ? `${auditData.total} recorded event(s)` : 'Loading...'}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Timestamp</th>
                    <th className="py-3.5 px-4">Actor</th>
                    <th className="py-3.5 px-4">Action</th>
                    <th className="py-3.5 px-4">Entity</th>
                    <th className="py-3.5 px-4">IP Address</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {auditLoading && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-10 text-center text-xs text-slate-400"
                      >
                        Loading audit logs...
                      </td>
                    </tr>
                  )}
                  {!auditLoading && (auditData?.logs ?? []).length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-10 text-center text-xs text-slate-400"
                      >
                        No audit events recorded for this filter.
                      </td>
                    </tr>
                  )}
                  {(auditData?.logs ?? []).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {log.actor ? (
                          <div>
                            <div className="text-xs font-semibold text-slate-900">
                              {log.actor.fullName}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {log.actor.userCode}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">System</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#eef4fa] text-[#1e3a5f] border border-[#c9d9eb] font-mono">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        <span className="font-semibold">{log.entityType}</span>
                        {log.entityId && (
                          <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                            {log.entityId.slice(0, 10)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                        {log.ipAddress || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {auditData && auditData.totalPages > 1 && (
              <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Page {auditData.page} of {auditData.totalPages}
                </span>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    disabled={auditData.page <= 1}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 font-medium"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={auditData.page >= auditData.totalPages}
                    onClick={() =>
                      setAuditPage((p) => Math.min(auditData.totalPages, p + 1))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 font-medium"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <CsvImportModal
        isOpen={csvImportOpen}
        onClose={() => setCsvImportOpen(false)}
      />

      <TeamMemberModal
        isOpen={teamModalOpen}
        editingUser={editingMember}
        onClose={() => {
          setTeamModalOpen(false);
          setEditingMember(null);
        }}
      />

      <ResetPasswordModal
        targetUser={resetTarget}
        onClose={() => setResetTarget(null)}
      />

      <ClientFormModal
        isOpen={clientModalOpen}
        editingClient={editingClient}
        onClose={() => {
          setClientModalOpen(false);
          setEditingClient(null);
        }}
      />

      <PredefinedWorkFormModal
        isOpen={workModalOpen}
        editingWork={editingWork}
        onClose={() => {
          setWorkModalOpen(false);
          setEditingWork(null);
        }}
      />
    </div>
  );
}
