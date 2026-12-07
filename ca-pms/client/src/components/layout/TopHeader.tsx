import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Send,
  Settings,
  ShieldCheck,
  Stamp,
  X,
} from 'lucide-react';
import { http } from '../../api/http';
import { useAuth } from '../../context/AuthContext';
import { TabCounts } from '../../types/api';
import { formatRoleLabel } from '../../utils/format';
import { ChangeMyPasswordModal } from '../modals/ChangeMyPasswordModal';

export function TopHeader() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  const { data: counts } = useQuery<TabCounts>({
    queryKey: ['tab-counts'],
    queryFn: () => http.get<TabCounts>('/api/v1/dashboard/counts'),
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  if (!user) return null;

  const isPrincipal = user.role === 'PRINCIPAL';
  const isManager = user.role === 'MANAGER';
  const isLead = isPrincipal || isManager;
  const BrandIcon = isLead ? ShieldCheck : Briefcase;
  const portalSubtitle = isPrincipal
    ? 'Principal Portal'
    : isManager
      ? 'Manager Portal'
      : 'Internal Work Portal';

  const navItems = isLead
    ? [
        {
          key: 'dashboard',
          label: 'Dashboard',
          path: '/dashboard',
          matchPrefix: '/dashboard',
          icon: LayoutDashboard,
          badge: null as number | null,
          badgeTone: 'neutral' as const,
        },
        {
          key: 'my-work',
          label: 'My Work',
          path: '/my-work',
          matchPrefix: '/my-work',
          icon: ClipboardList,
          badge: counts?.myWorkPending ?? null,
          badgeTone: 'navy' as const,
        },
        {
          key: 'completed',
          label: 'Completed Work',
          path: '/completed',
          matchPrefix: '/completed',
          icon: CheckCircle2,
          badge: counts?.completedTotal ?? null,
          badgeTone: 'emerald' as const,
        },
        {
          key: 'firm-status',
          label: 'Firm Status',
          path: '/firm-status',
          matchPrefix: '/firm-status',
          icon: Building2,
          badge: counts?.firmPendingCount ?? null,
          badgeTone: 'amber' as const,
        },
        {
          key: 'approvals',
          label: 'Approvals',
          path: '/approvals',
          matchPrefix: '/approvals',
          icon: Stamp,
          badge: counts?.approvalsCount ?? null,
          badgeTone: 'navy' as const,
        },
        {
          key: 'messages',
          label: 'Messages',
          path: '/messages',
          matchPrefix: '/messages',
          icon: MessageSquare,
          badge: counts && counts.unreadMessages > 0 ? counts.unreadMessages : null,
          badgeTone: 'red' as const,
        },
        ...(isPrincipal
          ? [
              {
                key: 'firm-admin',
                label: 'Firm Admin',
                path: '/firm-admin',
                matchPrefix: '/firm-admin',
                icon: Settings,
                badge: null as number | null,
                badgeTone: 'neutral' as const,
              },
            ]
          : []),
      ]
    : [
        {
          key: 'dashboard',
          label: 'Dashboard',
          path: '/dashboard',
          matchPrefix: '/dashboard',
          icon: LayoutDashboard,
          badge: null as number | null,
          badgeTone: 'neutral' as const,
        },
        {
          key: 'my-work',
          label: 'My Work',
          path: '/my-work',
          matchPrefix: '/my-work',
          icon: ClipboardList,
          badge: counts?.myWorkPending ?? null,
          badgeTone: 'navy' as const,
        },
        {
          key: 'completed',
          label: 'Completed Work',
          path: '/completed',
          matchPrefix: '/completed',
          icon: CheckCircle2,
          badge: counts?.completedTotal ?? null,
          badgeTone: 'emerald' as const,
        },
        {
          key: 'submitted',
          label: 'Submitted Work',
          path: '/submitted',
          matchPrefix: '/submitted',
          icon: Send,
          badge: counts?.submittedTotal ?? null,
          badgeTone: 'amber' as const,
        },
        {
          key: 'messages',
          label: 'Messages',
          path: '/messages',
          matchPrefix: '/messages',
          icon: MessageSquare,
          badge: counts && counts.unreadMessages > 0 ? counts.unreadMessages : null,
          badgeTone: 'red' as const,
        },
      ];

  const handleNav = (path: string) => {
    navigate(path);
    setMobileMenuOpen(false);
  };

  const getBadgeClasses = (tone: 'neutral' | 'navy' | 'emerald' | 'amber' | 'red', active: boolean) => {
    if (tone === 'red') {
      return 'bg-red-600 text-white';
    }
    if (active) {
      return 'bg-[#1e3a5f] text-white';
    }
    switch (tone) {
      case 'navy':
        return 'bg-slate-200/80 text-slate-700';
      case 'emerald':
        return 'bg-emerald-100 text-emerald-800';
      case 'amber':
        return 'bg-amber-100 text-amber-800';
      default:
        return 'bg-slate-100 text-slate-600';
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs w-full">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 xl:gap-3">
        {/* Left: Brand */}
        <button
          type="button"
          onClick={() => handleNav('/dashboard')}
          className="flex items-center gap-2 text-left shrink-0 group"
        >
          <div className="w-9 h-9 rounded-xl bg-[#1e3a5f] flex items-center justify-center text-white shadow-sm group-hover:bg-[#152b47] transition-colors shrink-0">
            <BrandIcon className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold text-slate-900 tracking-tight whitespace-nowrap">
              CA Practice Desk
            </div>
            <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap hidden sm:block">
              {portalSubtitle}
            </div>
          </div>
        </button>

        {/* Center: Navigation Tabs */}
        <nav
          className={`${isLead ? 'hidden xl:flex' : 'hidden lg:flex'} items-center h-full gap-0.5 shrink-0`}
          aria-label="Main navigation"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.matchPrefix);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`relative h-full ${isLead ? 'px-0.5 2xl:px-1.5 text-[11.5px] 2xl:text-[13px]' : 'px-1.5 xl:px-3 text-[13px]'} flex items-center whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-[#1e3a5f] font-semibold'
                    : 'text-slate-600 font-medium hover:text-slate-900'
                }`}
              >
                <span
                  className={`inline-flex items-center ${isLead ? 'gap-1 2xl:gap-1.5 px-1.5 2xl:px-2.5 py-1.5' : 'gap-1.5 px-2.5 py-1.5'} rounded-lg transition-colors ${
                    isActive ? 'bg-[#eef4fa]' : 'hover:bg-slate-100'
                  }`}
                >
                  <Icon
                    className={`${isLead ? 'w-3.5 h-3.5 2xl:w-4 2xl:h-4' : 'w-4 h-4'} shrink-0`}
                  />
                  <span>{item.label}</span>
                  {item.badge !== null && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] 2xl:text-[11px] font-bold leading-none ${getBadgeClasses(
                        item.badgeTone,
                        isActive,
                      )}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </span>
                {isActive && (
                  <span className="absolute bottom-0 left-1.5 right-1.5 h-[3px] bg-[#1e3a5f] rounded-t-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Clickable User Profile Pill (Change My Password) + Logout */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsChangePasswordOpen(true)}
            title="Click to change your password"
            aria-label="Profile and change password"
            className="hidden sm:flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-slate-50 hover:bg-[#eef4fa] border border-slate-200 hover:border-[#c9d9eb] transition-colors text-left"
          >
            <div className="w-7 h-7 rounded-full bg-[#1e3a5f] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {user.initials}
            </div>
            <div className="leading-tight">
              <div className="text-xs font-semibold text-slate-900 whitespace-nowrap flex items-center gap-1">
                <span>{user.fullName}</span>
                <KeyRound
                  className={`w-3 h-3 text-slate-400 ${isLead ? 'hidden 2xl:inline' : ''}`}
                />
              </div>
              <div
                className={`text-[11px] text-slate-500 whitespace-nowrap ${
                  isLead ? 'hidden 2xl:block' : 'hidden xl:block'
                }`}
              >
                {formatRoleLabel(user.role)} • {user.userCode}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              void logout().then(() => navigate('/', { replace: true }));
            }}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-2 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className={`${isLead ? 'xl:hidden' : 'lg:hidden'} p-2 rounded-lg text-slate-600 hover:bg-slate-100`}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div
          className={`${isLead ? 'xl:hidden' : 'lg:hidden'} border-t border-slate-200 bg-white px-4 py-3 space-y-1`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.matchPrefix);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm ${
                  isActive
                    ? 'bg-[#eef4fa] text-[#1e3a5f] font-semibold'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== null && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold ${getBadgeClasses(
                      item.badgeTone,
                      isActive,
                    )}`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setIsChangePasswordOpen(true);
            }}
            className="w-full pt-2 mt-2 border-t border-slate-100 flex items-center justify-between gap-2.5 px-2 py-2 rounded-xl hover:bg-slate-50 text-left"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-[#1e3a5f] text-white text-xs font-bold flex items-center justify-center">
                {user.initials}
              </div>
              <div className="text-xs">
                <div className="font-semibold text-slate-900">{user.fullName}</div>
                <div className="text-slate-500">
                  {formatRoleLabel(user.role)} • {user.userCode}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e3a5f]">
              <KeyRound className="w-3.5 h-3.5" />
              Change Password
            </span>
          </button>
        </div>
      )}

      <ChangeMyPasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </header>
  );
}
