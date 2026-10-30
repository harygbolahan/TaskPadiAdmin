import { useEffect, useState, useMemo } from 'react';
import {
  Search,
  X,
  Loader2,
  LayoutGrid,
  List,
  UserX,
  UserCheck,
  Ban,
  Gauge,
  Lock,
  Unlock,
  Wallet,
  Landmark,
  Share2,
  Smartphone,
  ClipboardList,
  FileCheck2,
  Banknote,
  AlertTriangle,
  CheckCircle2,
  Mail,
  KeyRound,
  Users,
  Copy,
  Check,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ArrowUpRight,
  Edit2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { toast } from '../lib/ToastManager';
import { Pagination } from '@/components/Pagination';
import {
  workerApi,
  type WorkerListItem,
  type WorkerDetail,
  type WorkerAssignment,
  type WorkerSubmission,
  type WorkerWithdrawal,
  type WorkerRiskEvent,
  type WorkerDevice,
  type WorkerBankAccount,
  type WorkerSocialAccount,
  type WorkerWalletDetail,
  type AccountStatus,
  type WorkerStanding,
  type PageInfo
} from '../lib/api/worker';

interface WorkerManagementProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

function formatDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
}

function statusBadgeClasses(status: AccountStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/40';
    case 'SUSPENDED':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/40';
    case 'BANNED':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/40';
    case 'PENDING_DELETION':
      return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/50 dark:border-slate-700/40';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

function standingBadgeClasses(standing: WorkerStanding): string {
  switch (standing) {
    case 'GOOD':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/40';
    case 'WATCHLISTED':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/40';
    case 'RESTRICTED':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/40';
  }
}

const TABS = [
  { key: 'overview', label: 'Overview', icon: Gauge },
  { key: 'assignments', label: 'Assignments', icon: ClipboardList },
  { key: 'submissions', label: 'Submissions', icon: FileCheck2 },
  { key: 'withdrawals', label: 'Withdrawals', icon: Banknote },
  { key: 'risk-events', label: 'Risk Events', icon: AlertTriangle },
  { key: 'devices', label: 'Devices', icon: Smartphone },
  { key: 'bank', label: 'Bank Accounts', icon: Landmark },
  { key: 'social', label: 'Social Accounts', icon: Share2 },
  { key: 'wallet', label: 'Wallet', icon: Wallet },
] as const;

type TabKey = (typeof TABS)[number]['key'];
type AccountAction = 'suspend' | 'reactivate' | 'ban' | 'freeze' | 'unfreeze';

const ACTION_META: Record<AccountAction, { label: string; requireReason: boolean; variant: 'danger' | 'warning' | 'emerald' | 'primary' }> = {
  suspend: { label: 'Suspend Account', requireReason: true, variant: 'warning' },
  reactivate: { label: 'Reactivate Account', requireReason: false, variant: 'emerald' },
  ban: { label: 'Ban Account', requireReason: true, variant: 'danger' },
  freeze: { label: 'Freeze Wallet', requireReason: true, variant: 'warning' },
  unfreeze: { label: 'Unfreeze Wallet', requireReason: false, variant: 'emerald' },
};

export default function WorkerManagement({ onAddAuditLog }: WorkerManagementProps) {
  // Directory state
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [standingFilter, setStandingFilter] = useState<WorkerStanding | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<AccountStatus | 'All'>('All');
  const [levelFilter, setLevelFilter] = useState('All');
  const [page, setPage] = useState(1);
  const perPage = 12;
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [workers, setWorkers] = useState<WorkerListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedWorkers, setSelectedWorkers] = useState<string[]>([]);
  const [bulkPrompt, setBulkPrompt] = useState<'Suspend' | 'Reactivate' | 'Resend Password Reset' | null>(null);
  const [bulkReason, setBulkReason] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMessage, setBulkMessage] = useState('');

  // Drawer state
  const [activeWorkerUuid, setActiveWorkerUuid] = useState<string | null>(null);
  const [activeWorker, setActiveWorker] = useState<WorkerDetail | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerError, setDrawerError] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [tabCache, setTabCache] = useState<Partial<Record<TabKey, unknown>>>({});
  const [tabLoading, setTabLoading] = useState(false);
  const [tabError, setTabError] = useState('');
  const [copiedUuid, setCopiedUuid] = useState(false);

  // Account-level action prompt
  const [actionPrompt, setActionPrompt] = useState<AccountAction | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  // Adjust risk form
  const [showAdjustRisk, setShowAdjustRisk] = useState(false);
  const [riskDelta, setRiskDelta] = useState('');
  const [riskReason, setRiskReason] = useState('');
  const [riskStanding, setRiskStanding] = useState<WorkerStanding | ''>('');
  const [riskBusy, setRiskBusy] = useState(false);
  const [riskError, setRiskError] = useState('');

  // Resend verification / password reset
  const [resendBusy, setResendBusy] = useState<'verification' | 'password' | null>(null);

  // Edit profile form
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [profileFirstName, setProfileFirstName] = useState('');
  const [profileLastName, setProfileLastName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileState, setProfileState] = useState('');
  const [profileGender, setProfileGender] = useState('');
  const [profileDob, setProfileDob] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Set password (reveal-once)
  const [showSetPassword, setShowSetPassword] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [revealedPassword, setRevealedPassword] = useState<string | null>(null);
  const [copiedPassword, setCopiedPassword] = useState(false);

  // Social verify / bank override busy state
  const [socialBusyUuid, setSocialBusyUuid] = useState<string | null>(null);
  const [bankOverridePrompt, setBankOverridePrompt] = useState<string | null>(null);
  const [bankOverrideReason, setBankOverrideReason] = useState('');
  const [bankOverrideBusy, setBankOverrideBusy] = useState(false);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const [refreshKey, setRefreshKey] = useState(0);

  // Fetch workers list
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const level = levelFilter === 'All' ? undefined : Number(levelFilter);
        const result = await workerApi.list({
          search: debouncedSearch || undefined,
          standing: standingFilter === 'All' ? undefined : standingFilter,
          account_status: statusFilter === 'All' ? undefined : statusFilter,
          level_min: level,
          level_max: level,
          page,
          per_page: perPage,
          sort: '-created_at',
        });
        if (!cancelled) {
          setWorkers(result.data);
          setPageInfo(result.pageInfo);
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, standingFilter, statusFilter, levelFilter, page, refreshKey]);

  // Fetch worker overview when drawer opens
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!activeWorkerUuid) {
        setActiveWorker(null);
        return;
      }
      setDrawerLoading(true);
      setDrawerError('');
      setActiveTab('overview');
      setTabCache({});
      try {
        const w = await workerApi.show(activeWorkerUuid);
        if (!cancelled) setActiveWorker(w);
      } catch (err) {
        if (!cancelled) setDrawerError(errorMessage(err));
      } finally {
        if (!cancelled) setDrawerLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [activeWorkerUuid]);

  // Lazy fetch per tab
  useEffect(() => {
    if (!activeWorkerUuid || activeTab === 'overview' || tabCache[activeTab] !== undefined) return;
    let cancelled = false;
    async function load() {
      setTabLoading(true);
      setTabError('');
      try {
        let data: unknown;
        switch (activeTab) {
          case 'assignments':
            data = (await workerApi.assignments(activeWorkerUuid!)).data;
            break;
          case 'submissions':
            data = (await workerApi.submissions(activeWorkerUuid!)).data;
            break;
          case 'withdrawals':
            data = (await workerApi.withdrawals(activeWorkerUuid!)).data;
            break;
          case 'risk-events':
            data = (await workerApi.riskEvents(activeWorkerUuid!)).data;
            break;
          case 'devices':
            data = await workerApi.devices(activeWorkerUuid!);
            break;
          case 'bank':
            data = await workerApi.bankAccounts(activeWorkerUuid!);
            break;
          case 'social':
            data = await workerApi.socialAccounts(activeWorkerUuid!);
            break;
          case 'wallet':
            data = await workerApi.wallet(activeWorkerUuid!);
            break;
        }
        if (!cancelled) setTabCache((prev) => ({ ...prev, [activeTab]: data }));
      } catch (err) {
        if (!cancelled) setTabError(errorMessage(err));
      } finally {
        if (!cancelled) setTabLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [activeWorkerUuid, activeTab, tabCache]);

  function closeDrawer() {
    setActiveWorkerUuid(null);
    setActionPrompt(null);
    setActionReason('');
    setActionError('');
    setShowAdjustRisk(false);
    setShowEditProfile(false);
    closeSetPassword();
  }

  function syncListFromDetail(detail: WorkerDetail) {
    setWorkers((prev) =>
      prev.map((w) =>
        w.uuid === detail.uuid
          ? {
              ...w,
              account_status: detail.account_status,
              standing: detail.standing,
              risk_score: detail.risk_score,
              level: detail.level,
            }
          : w
      )
    );
  }

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedWorkers(e.target.checked ? workers.map((w) => w.uuid) : []);
  };

  const handleSelectWorker = (uuid: string, checked: boolean) => {
    setSelectedWorkers((prev) => (checked ? [...prev, uuid] : prev.filter((id) => id !== uuid)));
  };

  const isAnyFilterActive = useMemo(() => {
    return searchTerm !== '' || standingFilter !== 'All' || statusFilter !== 'All' || levelFilter !== 'All';
  }, [searchTerm, standingFilter, statusFilter, levelFilter]);

  function clearAllFilters() {
    setSearchTerm('');
    setStandingFilter('All');
    setStatusFilter('All');
    setLevelFilter('All');
    setPage(1);
  }

  // Summary Metrics computed from loaded workers or page info
  const metrics = useMemo(() => {
    const total = pageInfo?.total ?? workers.length;
    const active = workers.filter((w) => w.account_status === 'ACTIVE').length;
    const flagged = workers.filter((w) => w.standing === 'WATCHLISTED' || w.standing === 'RESTRICTED').length;
    const avgRisk = workers.length > 0 ? Math.round(workers.reduce((acc, w) => acc + w.risk_score, 0) / workers.length) : 0;
    return { total, active, flagged, avgRisk };
  }, [workers, pageInfo]);

  async function executeBulk(action: 'Suspend' | 'Reactivate' | 'Resend Password Reset') {
    if (selectedWorkers.length === 0) return;
    if (action === 'Suspend' && !bulkReason.trim()) {
      setBulkMessage('A reason is required for bulk suspension.');
      return;
    }
    setBulkBusy(true);
    let succeeded = 0;
    let failed = 0;
    for (const uuid of selectedWorkers) {
      try {
        if (action === 'Suspend') await workerApi.suspend(uuid, bulkReason.trim());
        else if (action === 'Reactivate') await workerApi.reactivate(uuid);
        else await workerApi.resendPasswordReset(uuid);
        succeeded++;
      } catch {
        failed++;
      }
    }
    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: `Bulk ${action}`,
      details: `${action} attempted on ${selectedWorkers.length} workers: ${succeeded} succeeded, ${failed} failed.`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: failed === 0 ? 'Success' : 'Warning',
    });
    setBulkMessage(`${action}: ${succeeded} succeeded${failed ? `, ${failed} failed` : ''}.`);
    if (failed === 0) {
      toast.success(`${action}: ${succeeded} worker${succeeded === 1 ? '' : 's'} succeeded`);
    } else {
      toast.warning(`${action}: ${succeeded} succeeded, ${failed} failed`, {
        description: 'Check the affected workers and retry the failed ones individually.',
      });
    }
    setSelectedWorkers([]);
    setBulkPrompt(null);
    setBulkReason('');
    setBulkBusy(false);
    setRefreshKey((k) => k + 1);
    setTimeout(() => setBulkMessage(''), 4000);
  }

  async function runAccountAction(kind: AccountAction) {
    if (!activeWorkerUuid) return;
    const meta = ACTION_META[kind];
    if (meta.requireReason && !actionReason.trim()) {
      setActionError('A reason is required.');
      return;
    }
    setActionBusy(true);
    setActionError('');
    try {
      switch (kind) {
        case 'suspend': {
          const updated = await workerApi.suspend(activeWorkerUuid, actionReason.trim());
          setActiveWorker(updated);
          syncListFromDetail(updated);
          break;
        }
        case 'reactivate': {
          const updated = await workerApi.reactivate(activeWorkerUuid, actionReason.trim() || undefined);
          setActiveWorker(updated);
          syncListFromDetail(updated);
          break;
        }
        case 'ban': {
          const updated = await workerApi.ban(activeWorkerUuid, actionReason.trim());
          setActiveWorker(updated);
          syncListFromDetail(updated);
          break;
        }
        case 'freeze': {
          const res = await workerApi.freezeWallet(activeWorkerUuid, actionReason.trim());
          setActiveWorker((prev) => (prev && prev.wallet ? { ...prev, wallet: { ...prev.wallet, status: res.status } } : prev));
          break;
        }
        case 'unfreeze': {
          const res = await workerApi.unfreezeWallet(activeWorkerUuid, actionReason.trim() || undefined);
          setActiveWorker((prev) => (prev && prev.wallet ? { ...prev, wallet: { ...prev.wallet, status: res.status } } : prev));
          break;
        }
      }
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: meta.label,
        details: `${meta.label} on worker ${activeWorkerUuid}${actionReason.trim() ? `. Reason: ${actionReason.trim()}` : ''}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      toast.success(`${meta.label} succeeded`);
      setActionPrompt(null);
      setActionReason('');
    } catch (err) {
      const msg = errorMessage(err);
      setActionError(msg);
      toast.error(`${meta.label} failed`, { description: msg });
    } finally {
      setActionBusy(false);
    }
  }

  async function submitAdjustRisk() {
    if (!activeWorkerUuid) return;
    const delta = parseInt(riskDelta, 10);
    if (!Number.isFinite(delta) || delta === 0) {
      setRiskError('Enter a non-zero whole number delta.');
      return;
    }
    if (!riskReason.trim()) {
      setRiskError('A reason is required.');
      return;
    }
    setRiskBusy(true);
    setRiskError('');
    try {
      const updated = await workerApi.adjustRisk(activeWorkerUuid, {
        score_delta: delta,
        reason: riskReason.trim(),
        standing: riskStanding || undefined,
      });
      setActiveWorker(updated);
      syncListFromDetail(updated);
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Adjust Worker Risk Score',
        details: `Risk score delta ${delta > 0 ? '+' : ''}${delta} on worker ${activeWorkerUuid}. Reason: ${riskReason.trim()}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      toast.success('Risk score adjusted');
      setShowAdjustRisk(false);
      setRiskDelta('');
      setRiskReason('');
      setRiskStanding('');
    } catch (err) {
      const msg = errorMessage(err);
      setRiskError(msg);
      toast.error('Failed to adjust risk score', { description: msg });
    } finally {
      setRiskBusy(false);
    }
  }

  function openEditProfile() {
    if (!activeWorker) return;
    setProfileFirstName(activeWorker.first_name);
    setProfileLastName(activeWorker.last_name);
    setProfileEmail(activeWorker.email);
    setProfilePhone(activeWorker.phone ?? '');
    setProfileState(activeWorker.state ?? '');
    setProfileGender(activeWorker.gender ?? '');
    setProfileDob(activeWorker.date_of_birth ?? '');
    setProfileError('');
    setShowEditProfile(true);
  }

  async function submitEditProfile() {
    if (!activeWorkerUuid) return;
    if (!profileFirstName.trim() || !profileLastName.trim() || !profileEmail.trim()) {
      setProfileError('First name, last name, and email are required.');
      return;
    }
    setProfileBusy(true);
    setProfileError('');
    try {
      const updated = await workerApi.updateProfile(activeWorkerUuid, {
        first_name: profileFirstName.trim(),
        last_name: profileLastName.trim(),
        email: profileEmail.trim(),
        phone: profilePhone.trim() || null,
        state: profileState.trim() || null,
        gender: profileGender.trim() || null,
        date_of_birth: profileDob || null,
      });
      setActiveWorker(updated);
      syncListFromDetail(updated);
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update Worker Profile',
        details: `Updated profile details for worker ${activeWorkerUuid}.`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      toast.success('Worker profile updated');
      setShowEditProfile(false);
    } catch (err) {
      const msg = errorMessage(err);
      setProfileError(msg);
      toast.error('Failed to update worker profile', { description: msg });
    } finally {
      setProfileBusy(false);
    }
  }

  async function submitResetPassword() {
    if (!activeWorkerUuid) return;
    setPasswordBusy(true);
    setPasswordError('');
    try {
      const { password } = await workerApi.resetPasswordManual(activeWorkerUuid);
      setRevealedPassword(password);
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Reset Worker Password',
        details: `Set a new password for worker ${activeWorkerUuid}.`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
      // Deliberately not including the password itself in the toast (avoids leaking it into notification history/screenshots) —
      // it is already shown in the modal.
      toast.success('Password reset');
    } catch (err) {
      const msg = errorMessage(err);
      setPasswordError(msg);
      toast.error('Failed to reset password', { description: msg });
    } finally {
      setPasswordBusy(false);
    }
  }

  function closeSetPassword() {
    setShowSetPassword(false);
    setRevealedPassword(null);
    setPasswordError('');
  }

  async function handleResend(kind: 'verification' | 'password') {
    if (!activeWorkerUuid) return;
    setResendBusy(kind);
    try {
      if (kind === 'verification') await workerApi.resendVerification(activeWorkerUuid);
      else await workerApi.resendPasswordReset(activeWorkerUuid);
      toast.success(kind === 'verification' ? 'Verification prompt resent' : 'Password reset link sent');
    } catch (err) {
      toast.error(kind === 'verification' ? 'Failed to resend verification prompt' : 'Failed to send password reset link', {
        description: errorMessage(err),
      });
    } finally {
      setResendBusy(null);
    }
  }

  async function handleVerifySocial(accountUuid: string) {
    if (!activeWorkerUuid) return;
    setSocialBusyUuid(accountUuid);
    try {
      await workerApi.verifySocialAccount(activeWorkerUuid, accountUuid);
      setTabCache((prev) => {
        const list = (prev.social as WorkerSocialAccount[] | undefined) ?? [];
        return { ...prev, social: list.map((a) => (a.uuid === accountUuid ? { ...a, status: 'VERIFIED' } : a)) };
      });
      toast.success('Social account verified');
    } catch (err) {
      const msg = errorMessage(err);
      setTabError(msg);
      toast.error('Failed to verify social account', { description: msg });
    } finally {
      setSocialBusyUuid(null);
    }
  }

  async function handleOverrideBankMismatch(accountUuid: string) {
    if (!activeWorkerUuid || !bankOverrideReason.trim()) return;
    setBankOverrideBusy(true);
    try {
      await workerApi.overrideBankMismatch(activeWorkerUuid, accountUuid, bankOverrideReason.trim());
      setTabCache((prev) => {
        const list = (prev.bank as WorkerBankAccount[] | undefined) ?? [];
        return { ...prev, bank: list.map((a) => (a.uuid === accountUuid ? { ...a, status: 'VERIFIED' } : a)) };
      });
      toast.success('Bank mismatch override applied');
      setBankOverridePrompt(null);
      setBankOverrideReason('');
    } catch (err) {
      const msg = errorMessage(err);
      setTabError(msg);
      toast.error('Failed to override bank mismatch', { description: msg });
    } finally {
      setBankOverrideBusy(false);
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedUuid(true);
    setTimeout(() => setCopiedUuid(false), 2000);
  };

  return (
    <div className="space-y-6 relative font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header Section */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">Worker Directory & Management</h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20">
              {metrics.total} Registered
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Monitor earner accounts, track activity levels, manage risk scores, and audit worker wallets in real time.
          </p>
        </div>

        {/* View Mode Switcher */}
        <div className="flex bg-muted/60 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 shrink-0 self-stretch sm:self-auto justify-center">
          <button
            onClick={() => setViewMode('cards')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'cards' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <LayoutGrid className="size-4" />
            Cards
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'table' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <List className="size-4" />
            Table
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Users className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Workers</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Active Workers</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.active}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ShieldAlert className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Flagged / Restricted</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.flagged}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Gauge className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Avg Risk Score</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.avgRisk}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search worker by name, email, phone number, or ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all border-none"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-md transition-colors"
                title="Clear search"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {/* Filter Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as AccountStatus | 'All');
                setPage(1);
              }}
              className="text-sm bg-muted/40 rounded-xl px-3.5 py-2.5 font-medium focus:outline-none text-foreground border-none cursor-pointer hover:bg-muted/60 transition-colors"
            >
              <option value="All">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="BANNED">Banned</option>
              <option value="PENDING_DELETION">Pending Deletion</option>
            </select>

            <select
              value={standingFilter}
              onChange={(e) => {
                setStandingFilter(e.target.value as WorkerStanding | 'All');
                setPage(1);
              }}
              className="text-sm bg-muted/40 rounded-xl px-3.5 py-2.5 font-medium focus:outline-none text-foreground border-none cursor-pointer hover:bg-muted/60 transition-colors"
            >
              <option value="All">All Standings</option>
              <option value="GOOD">Healthy (Good)</option>
              <option value="WATCHLISTED">Under Watch (Watchlisted)</option>
              <option value="RESTRICTED">Restricted</option>
            </select>

            <select
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value);
                setPage(1);
              }}
              className="text-sm bg-muted/40 rounded-xl px-3.5 py-2.5 font-medium focus:outline-none text-foreground border-none cursor-pointer hover:bg-muted/60 transition-colors"
            >
              <option value="All">All Levels</option>
              {[1, 2, 3, 4, 5].map((l) => (
                <option key={l} value={l}>
                  Level {l}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filters Pill */}
          {isAnyFilterActive && (
            <button
              onClick={clearAllFilters}
              className="text-xs font-semibold text-primary hover:text-primary/80 bg-primary/10 hover:bg-primary/20 px-3.5 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 shrink-0 border-none cursor-pointer"
            >
              <RotateCcw className="size-3.5" />
              Reset Filters
            </button>
          )}
        </div>

        {/* Bulk Selection Actions Banner */}
        {selectedWorkers.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-primary/10 border border-primary/20 rounded-2xl px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-primary animate-pulse" />
              <span className="text-sm font-semibold text-foreground">
                <strong className="text-primary">{selectedWorkers.length}</strong> worker{selectedWorkers.length > 1 ? 's' : ''} selected
              </span>
            </div>

            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <button
                onClick={() => setBulkPrompt('Suspend')}
                className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 border-none cursor-pointer"
              >
                <UserX className="size-3.5" />
                Suspend
              </button>
              <button
                onClick={() => void executeBulk('Reactivate')}
                disabled={bulkBusy}
                className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 border-none cursor-pointer disabled:opacity-40"
              >
                <UserCheck className="size-3.5" />
                Reactivate
              </button>
              <button
                onClick={() => void executeBulk('Resend Password Reset')}
                disabled={bulkBusy}
                className="bg-card hover:bg-muted text-foreground text-xs font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 border border-border/60 cursor-pointer disabled:opacity-40"
              >
                <KeyRound className="size-3.5" />
                Resend Password Reset
              </button>
              <button
                onClick={() => setSelectedWorkers([])}
                className="text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 transition-colors cursor-pointer"
              >
                Deselect All
              </button>
            </div>

            {/* Bulk Suspend Reason Form */}
            {bulkPrompt === 'Suspend' && (
              <div className="w-full bg-card rounded-xl p-3 flex flex-col sm:flex-row gap-2 border border-border/60 mt-2">
                <input
                  type="text"
                  placeholder="Reason for bulk suspension (required)..."
                  value={bulkReason}
                  onChange={(e) => setBulkReason(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => {
                      setBulkPrompt(null);
                      setBulkReason('');
                    }}
                    className="bg-muted hover:bg-muted/80 text-foreground text-xs font-medium px-3 py-1.5 rounded-lg border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => void executeBulk('Suspend')}
                    disabled={bulkBusy}
                    className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold px-3 py-1.5 rounded-lg border-none cursor-pointer flex items-center gap-1.5"
                  >
                    {bulkBusy && <Loader2 className="size-3.5 animate-spin" />}
                    Confirm Suspend
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {bulkMessage && (
          <div className="bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-400 rounded-xl p-3 text-xs font-semibold">
            {bulkMessage}
          </div>
        )}
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 p-4 rounded-2xl text-sm font-semibold border border-rose-200 dark:border-rose-800/40">
          {error}
        </div>
      )}

      {/* Directory Contents */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Loading worker directory...</span>
        </div>
      ) : viewMode === 'cards' ? (
        /* Cards View */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
            {workers.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-card rounded-2xl border border-border/40 shadow-sm space-y-3">
                <Users className="size-10 text-muted-foreground/40 mx-auto" />
                <div className="text-base font-semibold text-foreground">No matching earners found</div>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try refining your search terms or clearing status and level filters.
                </p>
                {isAnyFilterActive && (
                  <button
                    onClick={clearAllFilters}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 px-3.5 py-2 rounded-xl transition-all cursor-pointer border-none"
                  >
                    <RotateCcw className="size-3.5" /> Clear Filters
                  </button>
                )}
              </div>
            ) : (
              workers.map((worker) => {
                const isSelected = selectedWorkers.includes(worker.uuid);
                return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -10 }}
                    whileHover={{ y: -3 }}
                    transition={{ duration: 0.2 }}
                    key={worker.uuid}
                    className={`bg-card rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 border flex flex-col justify-between cursor-pointer overflow-hidden ${
                      isSelected ? 'border-primary ring-1 ring-primary/30' : 'border-border/40'
                    }`}
                    onClick={() => setActiveWorkerUuid(worker.uuid)}
                  >
                    <div className="p-5 space-y-4">
                      {/* Top Row: Avatar & Name */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            <div className="size-11 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary font-bold text-base flex items-center justify-center border border-primary/20">
                              {initials(worker.full_name)}
                            </div>
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-card ${
                                worker.account_status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                              title={`Status: ${worker.account_status}`}
                            />
                          </div>

                          <div className="min-w-0">
                            <h3 className="font-heading font-bold text-sm sm:text-base text-foreground leading-snug hover:text-primary transition-colors truncate">
                              {worker.full_name}
                            </h3>
                            <span className="text-xs text-muted-foreground block font-mono truncate">
                              {worker.username ? `@${worker.username}` : worker.email}
                            </span>
                          </div>
                        </div>

                        <span className="bg-primary/10 text-primary text-xs font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                          Lvl {worker.level}
                        </span>
                      </div>

                      {/* Performance Indicators */}
                      <div className="grid grid-cols-2 gap-2 bg-muted/20 p-2.5 rounded-xl text-xs">
                        <div>
                          <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Tasks Completed</span>
                          <span className="font-bold font-mono text-foreground text-sm">{worker.tasks_completed_count}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Approval Rate</span>
                          <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                            {Math.round(worker.approval_rate)}%
                          </span>
                        </div>
                      </div>

                      {/* Badges */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${standingBadgeClasses(worker.standing)}`}>
                          {worker.standing}
                        </span>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-muted/60 text-muted-foreground border border-border/30">
                          Risk {worker.risk_score}
                        </span>
                        {worker.state && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-muted/40 text-muted-foreground truncate max-w-28">
                            📍 {worker.state}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="mt-auto border-t border-border/30">
                      <div
                        className="px-4 py-3 flex items-center justify-between bg-muted/20 text-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <label className="flex items-center gap-2 cursor-pointer select-none text-muted-foreground hover:text-foreground">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => handleSelectWorker(worker.uuid, e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary size-4 cursor-pointer"
                          />
                          <span className="font-medium">Select</span>
                        </label>

                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${statusBadgeClasses(worker.account_status)}`}>
                            {worker.account_status}
                          </span>
                          <button
                            onClick={() => setActiveWorkerUuid(worker.uuid)}
                            className="bg-card hover:bg-muted text-foreground font-bold rounded-lg text-xs px-2.5 py-1.5 border border-border/50 shadow-xs transition-all cursor-pointer flex items-center gap-1"
                          >
                            Manage
                            <ArrowUpRight className="size-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        /* Table View */
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4 w-10">
                    <input
                      type="checkbox"
                      checked={selectedWorkers.length === workers.length && workers.length > 0}
                      onChange={handleSelectAll}
                      className="rounded border-border text-primary focus:ring-primary size-4 cursor-pointer"
                    />
                  </th>
                  <th className="p-4">Earner</th>
                  <th className="p-4">Location</th>
                  <th className="p-4 text-center">Level</th>
                  <th className="p-4 text-center">Tasks / Approval</th>
                  <th className="p-4 text-center">Risk Score</th>
                  <th className="p-4">Standing</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {workers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-12 text-center text-muted-foreground">
                      No matching earners found. Adjust your search keywords or filters.
                    </td>
                  </tr>
                ) : (
                  workers.map((worker) => {
                    const isSelected = selectedWorkers.includes(worker.uuid);
                    return (
                      <tr
                        key={worker.uuid}
                        className={`hover:bg-muted/30 transition-all cursor-pointer ${isSelected ? 'bg-primary/5' : ''}`}
                        onClick={() => setActiveWorkerUuid(worker.uuid)}
                      >
                        <td className="p-4" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => handleSelectWorker(worker.uuid, e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary size-4 cursor-pointer"
                          />
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="size-9 rounded-xl bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                              {initials(worker.full_name)}
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-foreground block truncate">{worker.full_name}</span>
                              <span className="text-xs text-muted-foreground font-mono block truncate">
                                {worker.username ? `@${worker.username}` : worker.email}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-muted-foreground">{worker.state ?? worker.country_code ?? '—'}</td>
                        <td className="p-4 text-center font-bold">
                          <span className="bg-primary/10 text-primary rounded px-2 py-0.5 text-xs">Lvl {worker.level}</span>
                        </td>
                        <td className="p-4 text-center font-mono">
                          <span className="font-bold text-foreground">{worker.tasks_completed_count}</span>
                          <span className="text-muted-foreground text-xs ml-1">({Math.round(worker.approval_rate)}%)</span>
                        </td>
                        <td className="p-4 text-center font-mono font-bold text-foreground">{worker.risk_score}</td>
                        <td className="p-4">
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${standingBadgeClasses(worker.standing)}`}>
                            {worker.standing}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(worker.account_status)}`}>
                            {worker.account_status}
                          </span>
                        </td>
                        <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setActiveWorkerUuid(worker.uuid)}
                            className="bg-card hover:bg-muted text-foreground font-bold rounded-lg text-xs px-2.5 py-1.5 border border-border/50 shadow-xs cursor-pointer inline-flex items-center gap-1"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Footer */}
      <Pagination pageInfo={pageInfo} page={page} onPageChange={setPage} label="earners" />

      {/* Slide-out Details Drawer */}
      <AnimatePresence>
        {activeWorkerUuid && (
          <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={closeDrawer}
            />

            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-0 sm:pl-6">
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                className="pointer-events-auto w-screen max-w-full sm:max-w-3xl md:max-w-4xl lg:max-w-[850px] xl:max-w-[950px] bg-card shadow-2xl flex flex-col justify-between sm:rounded-l-3xl border-l border-border/40 overflow-hidden"
              >
                {/* Drawer Header */}
                <div className="px-5 sm:px-6 py-4 bg-muted/30 flex items-center justify-between border-b border-border/30">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-11 rounded-2xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0 border border-primary/20">
                      {activeWorker ? initials(activeWorker.first_name + ' ' + activeWorker.last_name) : '…'}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-heading font-bold text-foreground truncate">
                        {activeWorker ? `${activeWorker.first_name} ${activeWorker.last_name}` : 'Loading Earner…'}
                      </h2>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                        <span className="truncate">{activeWorkerUuid}</span>
                        <button
                          onClick={() => copyToClipboard(activeWorkerUuid)}
                          className="hover:text-foreground p-0.5 rounded cursor-pointer transition-colors"
                          title="Copy UUID"
                        >
                          {copiedUuid ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={closeDrawer}
                    className="p-2 text-muted-foreground hover:text-foreground rounded-xl hover:bg-muted transition-all border-none shrink-0 cursor-pointer"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {/* Drawer Navigation Tabs */}
                <div className="px-4 sm:px-6 py-3 bg-muted/10 border-b border-border/30">
                  <div className="flex flex-wrap gap-1.5">
                    {TABS.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = activeTab === tab.key;
                      let count: number | string | undefined;
                      if (activeWorker) {
                        switch (tab.key) {
                          case 'assignments': count = activeWorker.counts?.assignments; break;
                          case 'submissions': count = activeWorker.counts?.submissions; break;
                          case 'withdrawals': count = activeWorker.counts?.withdrawal_requests; break;
                          case 'risk-events': count = activeWorker.recent_risk_events?.length; break;
                          case 'devices': count = activeWorker.counts?.devices; break;
                          case 'bank': count = activeWorker.counts?.bank_accounts; break;
                          case 'social': count = activeWorker.counts?.social_accounts; break;
                        }
                      }
                      return (
                        <button
                          key={tab.key}
                          onClick={() => setActiveTab(tab.key)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer border ${
                            isActive
                              ? 'bg-card text-primary border-primary/30 shadow-xs'
                              : 'text-muted-foreground hover:text-foreground border-transparent hover:bg-muted/40'
                          }`}
                        >
                          <Icon className={`size-3.5 ${isActive ? 'text-primary' : ''}`} />
                          {tab.label}
                          {count !== undefined && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${isActive ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}`}>
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Drawer Content Scroll Container */}
                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
                  {drawerLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                      <Loader2 className="size-8 animate-spin text-primary" />
                      <span className="text-sm text-muted-foreground font-medium">Fetching earner profiles...</span>
                    </div>
                  ) : drawerError ? (
                    <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl text-sm font-semibold">{drawerError}</div>
                  ) : !activeWorker ? null : activeTab === 'overview' ? (
                    /* OVERVIEW TAB */
                    <div className="space-y-5">
                      {/* Top Status Cards */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl p-3.5 bg-muted/20 space-y-1 border border-border/30">
                          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                            Account Status
                          </span>
                          <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(activeWorker.account_status)}`}>
                            {activeWorker.account_status}
                          </span>
                        </div>
                        <div className="rounded-2xl p-3.5 bg-muted/20 space-y-1 border border-border/30">
                          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                            Standing Status
                          </span>
                          <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full ${standingBadgeClasses(activeWorker.standing)}`}>
                            {activeWorker.standing}
                          </span>
                        </div>
                      </div>

                      {/* Profile Information Grid */}
                      <div className="rounded-2xl p-4 sm:p-5 bg-card border border-border/40 shadow-xs space-y-4">
                        <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider">
                          Earner Profile Details
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Email Address</span>
                            <span className="font-semibold text-foreground flex items-center gap-1 truncate mt-0.5">
                              {activeWorker.email}{' '}
                              {activeWorker.email_verified_at && <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />}
                            </span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Phone Number</span>
                            <span className="font-semibold text-foreground flex items-center gap-1 truncate mt-0.5">
                              {activeWorker.phone ?? '—'}{' '}
                              {activeWorker.phone_verified_at && <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />}
                            </span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Level & XP</span>
                            <span className="font-bold font-mono text-primary mt-0.5 block">
                              Level {activeWorker.level} ({activeWorker.xp_total.toLocaleString()} XP)
                            </span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Risk Score</span>
                            <span className="font-bold font-mono text-foreground mt-0.5 block">{activeWorker.risk_score}</span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Approval Rate</span>
                            <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                              {Math.round(activeWorker.approval_rate)}%
                            </span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Tasks Completed</span>
                            <span className="font-bold font-mono text-foreground mt-0.5 block">
                              {activeWorker.tasks_completed_count}
                            </span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Current Streak</span>
                            <span className="font-bold font-mono text-amber-600 dark:text-amber-400 mt-0.5 block">
                              🔥 {activeWorker.current_streak_days} days
                            </span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Location</span>
                            <span className="font-semibold text-foreground mt-0.5 block">
                              {activeWorker.state ?? '—'} {activeWorker.country_code ?? ''}
                            </span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Referral Code</span>
                            <span className="font-mono font-semibold text-foreground mt-0.5 block">
                              {activeWorker.referral_code ?? '—'}
                            </span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Onboarded On</span>
                            <span className="font-semibold text-foreground mt-0.5 block">{formatDate(activeWorker.onboarded_at)}</span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Gender</span>
                            <span className="font-semibold text-foreground mt-0.5 block">{activeWorker.gender ?? '—'}</span>
                          </div>

                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Date of Birth</span>
                            <span className="font-semibold text-foreground mt-0.5 block">{formatDate(activeWorker.date_of_birth)}</span>
                          </div>
                        </div>

                        {/* Quick Resend Actions */}
                        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border/30">
                          <button
                            onClick={() => void handleResend('verification')}
                            disabled={resendBusy !== null}
                            className="flex-1 bg-muted/60 hover:bg-muted text-foreground text-xs font-bold py-2 rounded-xl border border-border/40 cursor-pointer flex items-center justify-center gap-1.5 transition-all disabled:opacity-40"
                          >
                            {resendBusy === 'verification' ? <Loader2 className="size-3.5 animate-spin" /> : <Mail className="size-3.5" />}
                            Resend Verification Email
                          </button>
                          <button
                            onClick={() => void handleResend('password')}
                            disabled={resendBusy !== null}
                            className="flex-1 bg-muted/60 hover:bg-muted text-foreground text-xs font-bold py-2 rounded-xl border border-border/40 cursor-pointer flex items-center justify-center gap-1.5 transition-all disabled:opacity-40"
                          >
                            {resendBusy === 'password' ? <Loader2 className="size-3.5 animate-spin" /> : <KeyRound className="size-3.5" />}
                            Resend Password Reset Link
                          </button>
                        </div>
                      </div>

                      {/* Wallet Quick Overview */}
                      {activeWorker.wallet && (
                        <div className="rounded-2xl p-4 sm:p-5 bg-card border border-border/40 shadow-xs space-y-3">
                          <div className="flex items-center justify-between">
                            <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider">
                              Wallet Summary
                            </h3>
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                activeWorker.wallet.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                              }`}
                            >
                              {activeWorker.wallet.status}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 bg-muted/20 p-3 rounded-xl text-xs sm:text-sm">
                            <div>
                              <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Available</span>
                              <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400">
                                {activeWorker.wallet.available.formatted}
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Pending</span>
                              <span className="font-bold font-mono text-amber-600 dark:text-amber-400">
                                {activeWorker.wallet.pending.formatted}
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Bonus</span>
                              <span className="font-bold font-mono text-primary">{activeWorker.wallet.bonus.formatted}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Risk Events History */}
                      {activeWorker.recent_risk_events.length > 0 && (
                        <div className="rounded-2xl p-4 sm:p-5 bg-card border border-border/40 shadow-xs space-y-3">
                          <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider">
                            Recent Risk Events
                          </h3>
                          <div className="space-y-2">
                            {activeWorker.recent_risk_events.map((ev, idx) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between text-xs sm:text-sm bg-muted/20 rounded-xl p-2.5"
                              >
                                <div>
                                  <span className="font-bold text-foreground block">{ev.rule_code}</span>
                                  <span className="text-[10px] text-muted-foreground uppercase font-semibold">{ev.severity}</span>
                                </div>
                                <span
                                  className={`font-mono font-bold px-2 py-0.5 rounded-lg ${
                                    ev.score_delta > 0
                                      ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                                      : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                                  }`}
                                >
                                  {ev.score_delta > 0 ? '+' : ''}
                                  {ev.score_delta}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Adjust Risk Score Section */}
                      {showAdjustRisk && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="rounded-2xl p-4 sm:p-5 bg-card border border-primary/30 shadow-sm space-y-3"
                        >
                          <h3 className="font-heading font-bold text-xs text-primary uppercase tracking-wider flex items-center gap-1.5">
                            <Gauge className="size-4" /> Adjust Worker Risk Telemetry
                          </h3>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="text-[10px] font-semibold text-muted-foreground uppercase block mb-1">
                                Score Delta (+ or -)
                              </label>
                              <input
                                type="number"
                                placeholder="e.g. -5 or 10"
                                value={riskDelta}
                                onChange={(e) => setRiskDelta(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-semibold text-muted-foreground uppercase block mb-1">
                                Update Standing
                              </label>
                              <select
                                value={riskStanding}
                                onChange={(e) => setRiskStanding(e.target.value as WorkerStanding | '')}
                                className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none border-none cursor-pointer"
                              >
                                <option value="">Keep current standing</option>
                                <option value="GOOD">Good</option>
                                <option value="WATCHLISTED">Watchlisted</option>
                                <option value="RESTRICTED">Restricted</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="text-[10px] font-semibold text-muted-foreground uppercase block mb-1">
                              Reason for Adjustment
                            </label>
                            <input
                              type="text"
                              placeholder="Describe justification (required)..."
                              value={riskReason}
                              onChange={(e) => setRiskReason(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                            />
                          </div>

                          {riskError && <div className="text-xs text-rose-500 font-bold">{riskError}</div>}

                          <div className="flex gap-2 pt-1">
                            <button
                              onClick={() => setShowAdjustRisk(false)}
                              className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2 rounded-xl border-none cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => void submitAdjustRisk()}
                              disabled={riskBusy}
                              className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2 rounded-xl border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                            >
                              {riskBusy && <Loader2 className="size-3.5 animate-spin" />}
                              Apply Score Adjustment
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  ) : (
                    /* OTHER LAZY TABS */
                    <div className="space-y-4">
                      {tabLoading ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-3">
                          <Loader2 className="size-8 animate-spin text-primary" />
                          <span className="text-xs text-muted-foreground font-medium">Loading data...</span>
                        </div>
                      ) : tabError ? (
                        <div className="text-xs text-rose-500 font-bold p-4 bg-rose-50 rounded-2xl">{tabError}</div>
                      ) : activeTab === 'assignments' ? (
                        <div className="space-y-2">
                          {((tabCache.assignments as WorkerAssignment[] | undefined) ?? []).length === 0 ? (
                            <div className="p-8 text-center bg-card rounded-2xl border border-border/40 space-y-2">
                              <ClipboardList className="size-8 text-muted-foreground/40 mx-auto" />
                              <div className="text-sm font-semibold text-foreground">No Assignments</div>
                              <p className="text-xs text-muted-foreground">This earner has not accepted any tasks yet.</p>
                            </div>
                          ) : (
                            (tabCache.assignments as WorkerAssignment[]).map((a) => (
                              <div
                                key={a.uuid}
                                className="p-3.5 bg-card rounded-2xl border border-border/40 flex items-center justify-between text-xs sm:text-sm hover:border-border transition-colors"
                              >
                                <div className="min-w-0">
                                  <span className="font-bold text-foreground block truncate">{a.task.title}</span>
                                  <span className="text-[11px] text-muted-foreground font-mono block">
                                    Accepted: {formatDateTime(a.accepted_at)}
                                  </span>
                                </div>
                                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-muted text-muted-foreground shrink-0">
                                  {a.status}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      ) : activeTab === 'submissions' ? (
                        <div className="space-y-2">
                          {((tabCache.submissions as WorkerSubmission[] | undefined) ?? []).length === 0 ? (
                            <div className="p-8 text-center bg-card rounded-2xl border border-border/40 space-y-2">
                              <FileCheck2 className="size-8 text-muted-foreground/40 mx-auto" />
                              <div className="text-sm font-semibold text-foreground">No Submissions</div>
                              <p className="text-xs text-muted-foreground">No task submissions recorded for this earner.</p>
                            </div>
                          ) : (
                            (tabCache.submissions as WorkerSubmission[]).map((s) => (
                              <div
                                key={s.uuid}
                                className="p-3.5 bg-card rounded-2xl border border-border/40 flex items-center justify-between text-xs sm:text-sm hover:border-border transition-colors"
                              >
                                <div className="min-w-0">
                                  <span className="font-bold text-foreground block truncate">{s.task.title}</span>
                                  <span className="text-[11px] text-muted-foreground font-mono block">
                                    Attempt #{s.attempt_number} — {formatDateTime(s.submitted_at)}
                                  </span>
                                </div>
                                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-muted text-muted-foreground shrink-0">
                                  {s.status}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      ) : activeTab === 'withdrawals' ? (
                        <div className="space-y-2">
                          {((tabCache.withdrawals as WorkerWithdrawal[] | undefined) ?? []).length === 0 ? (
                            <div className="p-8 text-center bg-card rounded-2xl border border-border/40 space-y-2">
                              <Banknote className="size-8 text-muted-foreground/40 mx-auto" />
                              <div className="text-sm font-semibold text-foreground">No Withdrawals</div>
                              <p className="text-xs text-muted-foreground">No withdrawal request history.</p>
                            </div>
                          ) : (
                            (tabCache.withdrawals as WorkerWithdrawal[]).map((w) => (
                              <div
                                key={w.uuid}
                                className="p-3.5 bg-card rounded-2xl border border-border/40 flex items-center justify-between text-xs sm:text-sm hover:border-border transition-colors"
                              >
                                <div className="min-w-0">
                                  <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400 block">
                                    {w.net_amount.formatted}
                                  </span>
                                  <span className="text-[11px] text-muted-foreground font-mono block">
                                    Requested: {formatDateTime(w.created_at)}
                                  </span>
                                </div>
                                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-muted text-muted-foreground shrink-0">
                                  {w.status}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      ) : activeTab === 'risk-events' ? (
                        <div className="space-y-2">
                          {((tabCache['risk-events'] as WorkerRiskEvent[] | undefined) ?? []).length === 0 ? (
                            <div className="p-8 text-center bg-card rounded-2xl border border-border/40 space-y-2">
                              <AlertTriangle className="size-8 text-muted-foreground/40 mx-auto" />
                              <div className="text-sm font-semibold text-foreground">No Risk Events</div>
                              <p className="text-xs text-muted-foreground">No security or risk incidents logged.</p>
                            </div>
                          ) : (
                            (tabCache['risk-events'] as WorkerRiskEvent[]).map((ev) => (
                              <div
                                key={ev.uuid}
                                className="p-3.5 bg-card rounded-2xl border border-border/40 flex items-center justify-between text-xs sm:text-sm hover:border-border transition-colors"
                              >
                                <div className="min-w-0">
                                  <span className="font-bold text-foreground block">{ev.rule_code}</span>
                                  <span className="text-[11px] text-muted-foreground font-mono block">
                                    Severity: {ev.severity} — {formatDateTime(ev.created_at)}
                                  </span>
                                </div>
                                <span
                                  className={`font-mono font-bold text-xs px-2.5 py-1 rounded-lg shrink-0 ${
                                    ev.score_delta > 0
                                      ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                                      : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                                  }`}
                                >
                                  {ev.score_delta > 0 ? '+' : ''}
                                  {ev.score_delta}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      ) : activeTab === 'devices' ? (
                        <div className="space-y-2">
                          {((tabCache.devices as WorkerDevice[] | undefined) ?? []).length === 0 ? (
                            <div className="p-8 text-center bg-card rounded-2xl border border-border/40 space-y-2">
                              <Smartphone className="size-8 text-muted-foreground/40 mx-auto" />
                              <div className="text-sm font-semibold text-foreground">No Registered Devices</div>
                              <p className="text-xs text-muted-foreground">No registered devices found.</p>
                            </div>
                          ) : (
                            (tabCache.devices as WorkerDevice[]).map((d) => (
                              <div
                                key={d.uuid}
                                className="p-3.5 bg-card rounded-2xl border border-border/40 flex items-center justify-between text-xs sm:text-sm hover:border-border transition-colors"
                              >
                                <div className="min-w-0">
                                  <span className="font-bold text-foreground block truncate">
                                    {d.name ?? d.platform ?? 'Unknown device'}
                                  </span>
                                  <span className="text-[11px] text-muted-foreground font-mono block">
                                    IP: {d.last_ip} — Last active: {formatDateTime(d.last_used_at)}
                                  </span>
                                </div>
                                <div className="shrink-0">
                                  {d.revoked_at ? (
                                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
                                      Revoked
                                    </span>
                                  ) : d.trusted_at ? (
                                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                                      Trusted
                                    </span>
                                  ) : (
                                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-muted text-muted-foreground">Standard</span>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      ) : activeTab === 'bank' ? (
                        <div className="space-y-3">
                          {((tabCache.bank as WorkerBankAccount[] | undefined) ?? []).length === 0 ? (
                            <div className="p-8 text-center bg-card rounded-2xl border border-border/40 space-y-2">
                              <Landmark className="size-8 text-muted-foreground/40 mx-auto" />
                              <div className="text-sm font-semibold text-foreground">No Bank Accounts</div>
                              <p className="text-xs text-muted-foreground">No linked bank accounts on file.</p>
                            </div>
                          ) : (
                            (tabCache.bank as WorkerBankAccount[]).map((b) => (
                              <div key={b.uuid} className="p-4 bg-card rounded-2xl border border-border/40 space-y-3">
                                <div className="flex justify-between items-start">
                                  <div>
                                    <span className="font-bold text-foreground block text-sm sm:text-base">
                                      {b.bank_name}{' '}
                                      {b.is_primary && <span className="text-xs text-primary font-extrabold ml-1">(Primary)</span>}
                                    </span>
                                    <span className="text-xs text-muted-foreground font-mono block mt-0.5">
                                      {b.account_name} — {b.masked_number}
                                    </span>
                                  </div>
                                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-muted text-muted-foreground">
                                    {b.status}
                                  </span>
                                </div>

                                {b.status !== 'VERIFIED' &&
                                  (bankOverridePrompt === b.uuid ? (
                                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border/30">
                                      <input
                                        type="text"
                                        placeholder="Reason for name mismatch override..."
                                        value={bankOverrideReason}
                                        onChange={(e) => setBankOverrideReason(e.target.value)}
                                        className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-muted/40 text-foreground focus:outline-none border-none"
                                      />
                                      <div className="flex gap-2 justify-end">
                                        <button
                                          onClick={() => {
                                            setBankOverridePrompt(null);
                                            setBankOverrideReason('');
                                          }}
                                          className="bg-muted text-foreground text-xs font-medium px-3 py-1.5 rounded-lg border-none cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                        <button
                                          onClick={() => void handleOverrideBankMismatch(b.uuid)}
                                          disabled={bankOverrideBusy || !bankOverrideReason.trim()}
                                          className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground text-xs font-bold px-3 py-1.5 rounded-lg border-none cursor-pointer"
                                        >
                                          Confirm Override
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => setBankOverridePrompt(b.uuid)}
                                      className="text-xs font-bold text-primary hover:underline cursor-pointer"
                                    >
                                      Override Bank Mismatch
                                    </button>
                                  ))}
                              </div>
                            ))
                          )}
                        </div>
                      ) : activeTab === 'social' ? (
                        <div className="space-y-3">
                          {((tabCache.social as WorkerSocialAccount[] | undefined) ?? []).length === 0 ? (
                            <div className="p-8 text-center bg-card rounded-2xl border border-border/40 space-y-2">
                              <Share2 className="size-8 text-muted-foreground/40 mx-auto" />
                              <div className="text-sm font-semibold text-foreground">No Social Accounts</div>
                              <p className="text-xs text-muted-foreground">No connected social media accounts.</p>
                            </div>
                          ) : (
                            (tabCache.social as WorkerSocialAccount[]).map((s) => (
                              <div
                                key={s.uuid}
                                className="p-3.5 bg-card rounded-2xl border border-border/40 flex items-center justify-between text-xs sm:text-sm"
                              >
                                <div>
                                  <span className="font-bold text-foreground block">{s.platform}</span>
                                  <span className="text-xs text-muted-foreground font-mono">@{s.handle}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-muted text-muted-foreground">
                                    {s.status}
                                  </span>
                                  {s.status !== 'VERIFIED' && (
                                    <button
                                      onClick={() => void handleVerifySocial(s.uuid)}
                                      disabled={socialBusyUuid === s.uuid}
                                      className="text-xs font-bold text-primary hover:underline cursor-pointer disabled:opacity-40 flex items-center gap-1"
                                    >
                                      {socialBusyUuid === s.uuid && <Loader2 className="size-3 animate-spin" />}
                                      Verify
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      ) : activeTab === 'wallet' ? (
                        (() => {
                          const wd = tabCache.wallet as WorkerWalletDetail | undefined;
                          if (!wd)
                            return (
                              <div className="p-8 text-center bg-card rounded-2xl border border-border/40 text-muted-foreground text-xs">
                                No wallet data found.
                              </div>
                            );
                          return (
                            <div className="space-y-4">
                              <div className="rounded-2xl p-4 sm:p-5 bg-card border border-border/40 space-y-3">
                                <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Balances</h4>
                                <div className="grid grid-cols-3 gap-2 bg-muted/20 p-3 rounded-xl text-xs sm:text-sm">
                                  <div>
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Available</span>
                                    <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400">
                                      {wd.wallet.available.formatted}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Pending</span>
                                    <span className="font-bold font-mono text-amber-600 dark:text-amber-400">
                                      {wd.wallet.pending.formatted}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Bonus</span>
                                    <span className="font-bold font-mono text-primary">{wd.wallet.bonus.formatted}</span>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-xs sm:text-sm pt-2">
                                  <div className="bg-muted/20 p-2.5 rounded-xl">
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Lifetime Earned</span>
                                    <span className="font-bold font-mono text-foreground">
                                      ₦{(wd.wallet.lifetime_earned_kobo / 100).toLocaleString()}
                                    </span>
                                  </div>
                                  <div className="bg-muted/20 p-2.5 rounded-xl">
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Lifetime Withdrawn</span>
                                    <span className="font-bold font-mono text-foreground">
                                      ₦{(wd.wallet.lifetime_withdrawn_kobo / 100).toLocaleString()}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-2">
                                <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Recent Transactions</h4>
                                <div className="space-y-2">
                                  {wd.recent_transactions.length === 0 ? (
                                    <div className="p-6 text-center text-xs text-muted-foreground bg-card rounded-2xl border border-border/40">
                                      No recent transactions.
                                    </div>
                                  ) : (
                                    wd.recent_transactions.map((t) => (
                                      <div
                                        key={t.uuid}
                                        className="p-3.5 bg-card rounded-2xl border border-border/40 flex items-center justify-between text-xs sm:text-sm"
                                      >
                                        <span className="font-bold text-foreground">{t.description ?? t.type}</span>
                                        <span className="text-xs text-muted-foreground font-mono">{formatDateTime(t.created_at)}</span>
                                      </div>
                                    ))
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })()
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Drawer Footer Actions */}
                {activeWorker && (
                  <div className="px-4 sm:px-6 py-4 bg-muted/30 border-t border-border/30 space-y-3">
                    {actionPrompt && (
                      <div className="bg-card rounded-2xl p-4 space-y-3 border border-border/60 shadow-sm">
                        <span className="text-sm font-bold text-foreground block">{ACTION_META[actionPrompt].label}</span>
                        <input
                          type="text"
                          placeholder={ACTION_META[actionPrompt].requireReason ? 'Reason (required)...' : 'Reason (optional)...'}
                          value={actionReason}
                          onChange={(e) => setActionReason(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                        />
                        {actionError && <div className="text-xs font-bold text-rose-500">{actionError}</div>}
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => {
                              setActionPrompt(null);
                              setActionReason('');
                              setActionError('');
                            }}
                            className="bg-muted hover:bg-muted/80 text-foreground text-xs font-medium px-3.5 py-1.5 rounded-xl border-none cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => void runAccountAction(actionPrompt)}
                            disabled={actionBusy}
                            className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground text-xs font-bold px-3.5 py-1.5 rounded-xl border-none cursor-pointer flex items-center gap-1.5"
                          >
                            {actionBusy && <Loader2 className="size-3.5 animate-spin" />}
                            Confirm Action
                          </button>
                        </div>
                      </div>
                    )}

                    {showEditProfile && (
                      <div className="bg-card rounded-2xl p-4 space-y-3 border border-border/60 shadow-sm">
                        <span className="text-sm font-bold text-foreground block">Edit Profile</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            placeholder="First name"
                            value={profileFirstName}
                            onChange={(e) => setProfileFirstName(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                          />
                          <input
                            type="text"
                            placeholder="Last name"
                            value={profileLastName}
                            onChange={(e) => setProfileLastName(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                          />
                          <input
                            type="email"
                            placeholder="Email address"
                            value={profileEmail}
                            onChange={(e) => setProfileEmail(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                          />
                          <input
                            type="text"
                            placeholder="Phone number"
                            value={profilePhone}
                            onChange={(e) => setProfilePhone(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                          />
                          <input
                            type="text"
                            placeholder="State"
                            value={profileState}
                            onChange={(e) => setProfileState(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                          />
                          <input
                            type="text"
                            placeholder="Gender"
                            value={profileGender}
                            onChange={(e) => setProfileGender(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                          />
                          <input
                            type="date"
                            placeholder="Date of birth"
                            value={profileDob}
                            onChange={(e) => setProfileDob(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                          />
                        </div>
                        {profileError && <div className="text-xs font-bold text-rose-500">{profileError}</div>}
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => setShowEditProfile(false)}
                            className="bg-muted hover:bg-muted/80 text-foreground text-xs font-medium px-3.5 py-1.5 rounded-xl border-none cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => void submitEditProfile()}
                            disabled={profileBusy}
                            className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground text-xs font-bold px-3.5 py-1.5 rounded-xl border-none cursor-pointer flex items-center gap-1.5"
                          >
                            {profileBusy && <Loader2 className="size-3.5 animate-spin" />}
                            Save Changes
                          </button>
                        </div>
                      </div>
                    )}

                    {showSetPassword && (
                      <div className="bg-card rounded-2xl p-4 space-y-3 border border-border/60 shadow-sm">
                        <span className="text-sm font-bold text-foreground block">Set New Password</span>
                        {revealedPassword ? (
                          <>
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 px-3.5 py-2.5">
                              <span className="font-mono text-sm font-bold tracking-wide text-foreground">{revealedPassword}</span>
                              <button
                                onClick={() => {
                                  copyToClipboard(revealedPassword);
                                  setCopiedPassword(true);
                                  setTimeout(() => setCopiedPassword(false), 2000);
                                }}
                                className="hover:text-foreground text-muted-foreground p-1 rounded cursor-pointer transition-colors shrink-0"
                                title="Copy password"
                              >
                                {copiedPassword ? <Check className="size-4 text-emerald-500" /> : <Copy className="size-4" />}
                              </button>
                            </div>
                            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                              This password won't be shown again — copy it now and relay it to the worker directly.
                            </p>
                            <div className="flex justify-end">
                              <button
                                onClick={closeSetPassword}
                                className="bg-muted hover:bg-muted/80 text-foreground text-xs font-medium px-3.5 py-1.5 rounded-xl border-none cursor-pointer"
                              >
                                Done
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <p className="text-xs text-muted-foreground">
                              Generates a new random password for this worker's account, replacing the old one immediately. You'll need to relay it to them yourself.
                            </p>
                            {passwordError && <div className="text-xs font-bold text-rose-500">{passwordError}</div>}
                            <div className="flex gap-2 justify-end">
                              <button
                                onClick={closeSetPassword}
                                className="bg-muted hover:bg-muted/80 text-foreground text-xs font-medium px-3.5 py-1.5 rounded-xl border-none cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => void submitResetPassword()}
                                disabled={passwordBusy}
                                className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground text-xs font-bold px-3.5 py-1.5 rounded-xl border-none cursor-pointer flex items-center gap-1.5"
                              >
                                {passwordBusy && <Loader2 className="size-3.5 animate-spin" />}
                                Generate & Set New Password
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {activeWorker.account_status === 'ACTIVE' ? (
                        <button
                          onClick={() => setActionPrompt('suspend')}
                          className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-center py-2.5 text-xs font-bold rounded-xl border border-amber-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <UserX className="size-3.5" /> Suspend
                        </button>
                      ) : (
                        <button
                          onClick={() => setActionPrompt('reactivate')}
                          className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-center py-2.5 text-xs font-bold rounded-xl border border-emerald-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <UserCheck className="size-3.5" /> Reactivate
                        </button>
                      )}

                      {activeWorker.account_status !== 'BANNED' && (
                        <button
                          onClick={() => setActionPrompt('ban')}
                          className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-center py-2.5 text-xs font-bold rounded-xl border border-rose-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Ban className="size-3.5" /> Ban
                        </button>
                      )}

                      <button
                        onClick={() => setShowAdjustRisk((v) => !v)}
                        className="bg-card hover:bg-muted text-foreground text-center py-2.5 text-xs font-bold rounded-xl border border-border/50 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Gauge className="size-3.5" /> Adjust Risk
                      </button>

                      <button
                        onClick={() => (showEditProfile ? setShowEditProfile(false) : openEditProfile())}
                        className="bg-card hover:bg-muted text-foreground text-center py-2.5 text-xs font-bold rounded-xl border border-border/50 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Edit2 className="size-3.5" /> Edit Profile
                      </button>

                      <button
                        onClick={() => (showSetPassword ? closeSetPassword() : setShowSetPassword(true))}
                        className="bg-card hover:bg-muted text-foreground text-center py-2.5 text-xs font-bold rounded-xl border border-border/50 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <KeyRound className="size-3.5" /> Set Password
                      </button>

                      {activeWorker.wallet &&
                        (activeWorker.wallet.status === 'ACTIVE' ? (
                          <button
                            onClick={() => setActionPrompt('freeze')}
                            className="bg-card hover:bg-muted text-foreground text-center py-2.5 text-xs font-bold rounded-xl border border-border/50 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                          >
                            <Lock className="size-3.5" /> Freeze Wallet
                          </button>
                        ) : (
                          <button
                            onClick={() => setActionPrompt('unfreeze')}
                            className="bg-card hover:bg-muted text-foreground text-center py-2.5 text-xs font-bold rounded-xl border border-border/50 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                          >
                            <Unlock className="size-3.5" /> Unfreeze
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
