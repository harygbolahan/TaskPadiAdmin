import { useEffect, useState } from 'react';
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
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Mail,
  KeyRound
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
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
  return iso ? new Date(iso).toLocaleDateString() : '—';
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

function statusBadgeClasses(status: AccountStatus): string {
  switch (status) {
    case 'ACTIVE': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400';
    case 'SUSPENDED': return 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400';
    case 'BANNED': return 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400';
    default: return 'bg-muted text-muted-foreground';
  }
}

function standingBadgeClasses(standing: WorkerStanding): string {
  switch (standing) {
    case 'GOOD': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400';
    case 'WATCHLISTED': return 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400';
    case 'RESTRICTED': return 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400';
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

type TabKey = typeof TABS[number]['key'];
type AccountAction = 'suspend' | 'reactivate' | 'ban' | 'freeze' | 'unfreeze';

const ACTION_META: Record<AccountAction, { label: string; requireReason: boolean }> = {
  suspend: { label: 'Suspend Account', requireReason: true },
  reactivate: { label: 'Reactivate Account', requireReason: false },
  ban: { label: 'Ban Account', requireReason: true },
  freeze: { label: 'Freeze Wallet', requireReason: true },
  unfreeze: { label: 'Unfreeze Wallet', requireReason: false },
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

  // Account-level action prompt (suspend/reactivate/ban/freeze/unfreeze)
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
  const [resendMessage, setResendMessage] = useState('');

  // Social verify / bank override busy state
  const [socialBusyUuid, setSocialBusyUuid] = useState<string | null>(null);
  const [bankOverridePrompt, setBankOverridePrompt] = useState<string | null>(null);
  const [bankOverrideReason, setBankOverrideReason] = useState('');
  const [bankOverrideBusy, setBankOverrideBusy] = useState(false);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(searchTerm); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const [refreshKey, setRefreshKey] = useState(0);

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
    return () => { cancelled = true; };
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
    return () => { cancelled = true; };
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
          case 'assignments': data = (await workerApi.assignments(activeWorkerUuid!)).data; break;
          case 'submissions': data = (await workerApi.submissions(activeWorkerUuid!)).data; break;
          case 'withdrawals': data = (await workerApi.withdrawals(activeWorkerUuid!)).data; break;
          case 'risk-events': data = (await workerApi.riskEvents(activeWorkerUuid!)).data; break;
          case 'devices': data = await workerApi.devices(activeWorkerUuid!); break;
          case 'bank': data = await workerApi.bankAccounts(activeWorkerUuid!); break;
          case 'social': data = await workerApi.socialAccounts(activeWorkerUuid!); break;
          case 'wallet': data = await workerApi.wallet(activeWorkerUuid!); break;
        }
        if (!cancelled) setTabCache(prev => ({ ...prev, [activeTab]: data }));
      } catch (err) {
        if (!cancelled) setTabError(errorMessage(err));
      } finally {
        if (!cancelled) setTabLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [activeWorkerUuid, activeTab, tabCache]);

  function closeDrawer() {
    setActiveWorkerUuid(null);
    setActionPrompt(null);
    setActionReason('');
    setActionError('');
    setShowAdjustRisk(false);
  }

  function syncListFromDetail(detail: WorkerDetail) {
    setWorkers(prev => prev.map(w => w.uuid === detail.uuid
      ? { ...w, account_status: detail.account_status, standing: detail.standing, risk_score: detail.risk_score, level: detail.level }
      : w));
  }

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedWorkers(e.target.checked ? workers.map(w => w.uuid) : []);
  };

  const handleSelectWorker = (uuid: string, checked: boolean) => {
    setSelectedWorkers(prev => checked ? [...prev, uuid] : prev.filter(id => id !== uuid));
  };

  async function executeBulk(action: 'Suspend' | 'Reactivate' | 'Resend Password Reset') {
    if (selectedWorkers.length === 0) return;
    if (action === 'Suspend' && !bulkReason.trim()) {
      setBulkMessage('A reason is required for bulk suspend.');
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
      status: failed === 0 ? 'Success' : 'Warning'
    });
    setBulkMessage(`${action}: ${succeeded} succeeded${failed ? `, ${failed} failed` : ''}.`);
    setSelectedWorkers([]);
    setBulkPrompt(null);
    setBulkReason('');
    setBulkBusy(false);
    setRefreshKey(k => k + 1);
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
          setActiveWorker(prev => prev && prev.wallet ? { ...prev, wallet: { ...prev.wallet, status: res.status } } : prev);
          break;
        }
        case 'unfreeze': {
          const res = await workerApi.unfreezeWallet(activeWorkerUuid, actionReason.trim() || undefined);
          setActiveWorker(prev => prev && prev.wallet ? { ...prev, wallet: { ...prev.wallet, status: res.status } } : prev);
          break;
        }
      }
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: meta.label,
        details: `${meta.label} on worker ${activeWorkerUuid}${actionReason.trim() ? `. Reason: ${actionReason.trim()}` : ''}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
      setActionPrompt(null);
      setActionReason('');
    } catch (err) {
      setActionError(errorMessage(err));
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
        status: 'Success'
      });
      setShowAdjustRisk(false);
      setRiskDelta('');
      setRiskReason('');
      setRiskStanding('');
    } catch (err) {
      setRiskError(errorMessage(err));
    } finally {
      setRiskBusy(false);
    }
  }

  async function handleResend(kind: 'verification' | 'password') {
    if (!activeWorkerUuid) return;
    setResendBusy(kind);
    try {
      if (kind === 'verification') await workerApi.resendVerification(activeWorkerUuid);
      else await workerApi.resendPasswordReset(activeWorkerUuid);
      setResendMessage(kind === 'verification' ? 'Verification prompt resent.' : 'Password reset link resent.');
    } catch (err) {
      setResendMessage(errorMessage(err));
    } finally {
      setResendBusy(null);
      setTimeout(() => setResendMessage(''), 3000);
    }
  }

  async function handleVerifySocial(accountUuid: string) {
    if (!activeWorkerUuid) return;
    setSocialBusyUuid(accountUuid);
    try {
      await workerApi.verifySocialAccount(activeWorkerUuid, accountUuid);
      setTabCache(prev => {
        const list = (prev.social as WorkerSocialAccount[] | undefined) ?? [];
        return { ...prev, social: list.map(a => a.uuid === accountUuid ? { ...a, status: 'VERIFIED' } : a) };
      });
    } catch (err) {
      setTabError(errorMessage(err));
    } finally {
      setSocialBusyUuid(null);
    }
  }

  async function handleOverrideBankMismatch(accountUuid: string) {
    if (!activeWorkerUuid || !bankOverrideReason.trim()) return;
    setBankOverrideBusy(true);
    try {
      await workerApi.overrideBankMismatch(activeWorkerUuid, accountUuid, bankOverrideReason.trim());
      setTabCache(prev => {
        const list = (prev.bank as WorkerBankAccount[] | undefined) ?? [];
        return { ...prev, bank: list.map(a => a.uuid === accountUuid ? { ...a, status: 'VERIFIED' } : a) };
      });
      setBankOverridePrompt(null);
      setBankOverrideReason('');
    } catch (err) {
      setTabError(errorMessage(err));
    } finally {
      setBankOverrideBusy(false);
    }
  }

  return (
    <div className="space-y-6 relative font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Directory</h1>
          <p className="text-sm text-muted-foreground">Manage active earners, standing, risk, and account status.</p>
        </div>
        <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold gap-1 shrink-0">
          <button
            onClick={() => setViewMode('cards')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${viewMode === 'cards' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <LayoutGrid className="size-3.5" />
            Cards
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${viewMode === 'table' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <List className="size-3.5" />
            Table
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card rounded-2xl p-6 shadow-md space-y-4 border-none">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by name, username, email, or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all border-none"
            />
          </div>

          <div className="grid grid-cols-2 md:flex md:items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as AccountStatus | 'All'); setPage(1); }}
              className="text-sm bg-muted/40 rounded-xl px-3 py-2.5 font-semibold focus:outline-none text-foreground border-none cursor-pointer"
            >
              <option value="All">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="BANNED">Banned</option>
              <option value="PENDING_DELETION">Pending Deletion</option>
            </select>

            <select
              value={standingFilter}
              onChange={(e) => { setStandingFilter(e.target.value as WorkerStanding | 'All'); setPage(1); }}
              className="text-sm bg-muted/40 rounded-xl px-3 py-2.5 font-semibold focus:outline-none text-foreground border-none cursor-pointer"
            >
              <option value="All">All Standings</option>
              <option value="GOOD">Good</option>
              <option value="WATCHLISTED">Watchlisted</option>
              <option value="RESTRICTED">Restricted</option>
            </select>

            <select
              value={levelFilter}
              onChange={(e) => { setLevelFilter(e.target.value); setPage(1); }}
              className="text-sm bg-muted/40 rounded-xl px-3 py-2.5 font-semibold focus:outline-none text-foreground border-none cursor-pointer"
            >
              <option value="All">All Levels</option>
              {[1, 2, 3, 4, 5].map(l => <option key={l} value={l}>Level {l}</option>)}
            </select>
          </div>
        </div>

        {selectedWorkers.length > 0 && (
          <div className="bg-secondary/40 text-secondary-foreground rounded-2xl px-5 py-3.5 flex flex-col gap-3 animate-fade-in border-none shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">
                {selectedWorkers.length} worker{selectedWorkers.length > 1 ? 's' : ''} selected
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setBulkPrompt('Suspend')}
                  className="bg-card rounded-xl px-3 py-1.5 text-sm text-rose-500 hover:bg-rose-500 hover:text-white dark:hover:bg-rose-950/40 transition-all font-semibold flex items-center gap-1 border-none shadow-sm cursor-pointer"
                >
                  <UserX className="size-3.5" />
                  Suspend
                </button>
                <button
                  onClick={() => void executeBulk('Reactivate')}
                  disabled={bulkBusy}
                  className="bg-card rounded-xl px-3 py-1.5 text-sm text-emerald-500 hover:bg-emerald-500 hover:text-white dark:hover:bg-emerald-950/40 transition-all font-semibold flex items-center gap-1 border-none shadow-sm cursor-pointer disabled:opacity-40"
                >
                  <UserCheck className="size-3.5" />
                  Reactivate
                </button>
                <button
                  onClick={() => void executeBulk('Resend Password Reset')}
                  disabled={bulkBusy}
                  className="bg-card rounded-xl px-3 py-1.5 text-sm text-foreground hover:bg-muted transition-all font-semibold flex items-center gap-1 border-none shadow-sm cursor-pointer disabled:opacity-40"
                >
                  <KeyRound className="size-3.5" />
                  Resend Password Reset
                </button>
              </div>
            </div>

            {bulkPrompt === 'Suspend' && (
              <div className="bg-card rounded-xl p-3 flex flex-col sm:flex-row gap-2 border-none shadow-sm">
                <input
                  type="text"
                  placeholder="Reason for bulk suspension (required)..."
                  value={bulkReason}
                  onChange={(e) => setBulkReason(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => { setBulkPrompt(null); setBulkReason(''); }}
                    className="bg-muted hover:bg-muted/80 text-foreground text-sm font-semibold px-3 py-2 rounded-lg border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => void executeBulk('Suspend')}
                    disabled={bulkBusy}
                    className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-sm font-bold px-3 py-2 rounded-lg border-none cursor-pointer flex items-center gap-1.5"
                  >
                    {bulkBusy && <Loader2 className="size-3.5 animate-spin" />}
                    Confirm Suspend
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {bulkMessage && (
          <div className="bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-400 rounded-xl p-3 text-sm font-semibold">
            {bulkMessage}
          </div>
        )}
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      {/* Directory contents */}
      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="size-6 animate-spin text-primary" /></div>
      ) : viewMode === 'cards' ? (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {workers.length === 0 ? (
              <div className="col-span-full py-16 text-center text-sm text-muted-foreground bg-card rounded-2xl shadow-md border-none">
                No matching earners found. Adjust your search keywords or filters.
              </div>
            ) : (
              workers.map(worker => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.95, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -15 }}
                  whileHover={{ y: -4, scale: 1.01 }}
                  transition={{ duration: 0.25 }}
                  key={worker.uuid}
                  className="bg-card rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col justify-between cursor-pointer border-none"
                  onClick={() => setActiveWorkerUuid(worker.uuid)}
                >
                  <div className="p-5 space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <div className="size-11 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center">
                            {initials(worker.full_name)}
                          </div>
                          <span className={`absolute bottom-0 right-0 size-3 rounded-full border-2 border-card ${worker.account_status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-heading font-bold text-base text-foreground leading-tight hover:text-primary transition-colors truncate">{worker.full_name}</h3>
                          <span className="text-sm text-muted-foreground block font-mono mt-0.5 truncate">{worker.username ?? worker.email}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-sm text-muted-foreground bg-muted/20 px-3 py-1.5 rounded-xl">
                      <span>Location</span>
                      <span className="font-semibold text-foreground">{worker.state ?? worker.country_code ?? '—'}</span>
                    </div>

                    <div className="flex justify-between items-center text-sm">
                      <span className="bg-primary/10 text-primary border-none rounded px-1.5 py-0.5 font-bold uppercase tracking-wider">
                        Level {worker.level}
                      </span>
                      <span className="font-mono text-muted-foreground font-bold">{worker.tasks_completed_count} tasks</span>
                    </div>

                    <div className="flex gap-1.5 pt-1">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${standingBadgeClasses(worker.standing)}`}>
                        {worker.standing}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                        Risk {worker.risk_score}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                        {Math.round(worker.approval_rate)}% approved
                      </span>
                    </div>
                  </div>

                  <div className="mt-auto">
                    <div className="px-5 py-3 flex gap-2 justify-between bg-muted/30 rounded-b-2xl" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          checked={selectedWorkers.includes(worker.uuid)}
                          onChange={(e) => handleSelectWorker(worker.uuid, e.target.checked)}
                          className="rounded border-none bg-muted focus:ring-primary size-4"
                        />
                        <span className="text-sm ml-1.5 text-muted-foreground font-semibold">Select</span>
                      </div>
                      <div className="flex gap-1.5 items-center">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadgeClasses(worker.account_status)}`}>
                          {worker.account_status}
                        </span>
                        <button
                          onClick={() => setActiveWorkerUuid(worker.uuid)}
                          className="bg-card text-foreground hover:bg-muted font-bold rounded-lg text-sm px-2.5 py-1.5 shadow-sm transition-all border-none cursor-pointer"
                        >
                          Manage
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="bg-card rounded-2xl shadow-md overflow-hidden border-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4 w-10">
                    <input
                      type="checkbox"
                      checked={selectedWorkers.length === workers.length && workers.length > 0}
                      onChange={handleSelectAll}
                      className="rounded border-none bg-muted focus:ring-primary size-4"
                    />
                  </th>
                  <th className="p-4">Worker</th>
                  <th className="p-4">Location</th>
                  <th className="p-4 text-center">Level</th>
                  <th className="p-4 text-center">Risk / Approval</th>
                  <th className="p-4">Standing</th>
                  <th className="p-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-muted/10">
                {workers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground border-none">
                      No matching earners found. Adjust your search keywords or filters.
                    </td>
                  </tr>
                ) : (
                  workers.map(worker => (
                    <tr
                      key={worker.uuid}
                      className="hover:bg-muted/30 group transition-all cursor-pointer border-none"
                      onClick={() => setActiveWorkerUuid(worker.uuid)}
                    >
                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedWorkers.includes(worker.uuid)}
                          onChange={(e) => handleSelectWorker(worker.uuid, e.target.checked)}
                          className="rounded border-none bg-muted focus:ring-primary size-4"
                        />
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="size-8 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                            {initials(worker.full_name)}
                          </div>
                          <div>
                            <span className="font-semibold text-sm text-foreground block">{worker.full_name}</span>
                            <span className="text-sm text-muted-foreground block font-mono">{worker.username ?? worker.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-sm text-muted-foreground">{worker.state ?? worker.country_code ?? '—'}</td>
                      <td className="p-4 text-center">
                        <span className="bg-primary/10 text-primary border-none rounded text-sm px-1.5 font-bold">Lvl {worker.level}</span>
                      </td>
                      <td className="p-4 text-center text-sm text-muted-foreground font-mono">
                        {worker.risk_score} / {Math.round(worker.approval_rate)}%
                      </td>
                      <td className="p-4">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${standingBadgeClasses(worker.standing)}`}>{worker.standing}</span>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadgeClasses(worker.account_status)}`}>
                          <span className={`size-1.5 rounded-full ${worker.account_status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                          {worker.account_status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl shadow-md px-5 py-4 flex items-center justify-between text-sm border-none">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> earners
          </span>
          <div className="flex gap-1.5">
            <button
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
              className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 disabled:hover:bg-muted font-semibold transition-all border-none cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button
              disabled={page === pageInfo.lastPage}
              onClick={() => setPage(p => p + 1)}
              className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 disabled:hover:bg-muted font-semibold transition-all border-none cursor-pointer flex items-center gap-1"
            >
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Slide-out details drawer */}
      {activeWorkerUuid && (
        <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={closeDrawer} />

            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <div className="pointer-events-auto w-full max-w-2xl transform transition-all duration-300 ease-in-out bg-card shadow-2xl flex flex-col justify-between rounded-l-3xl border-none">

                {/* Drawer Header */}
                <div className="px-6 py-5 bg-muted/20 flex items-center justify-between border-none">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-10 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">
                      {activeWorker ? initials(activeWorker.first_name + ' ' + activeWorker.last_name) : '…'}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg font-heading font-semibold text-foreground truncate">
                        {activeWorker ? `${activeWorker.first_name} ${activeWorker.last_name}` : 'Loading…'}
                      </h2>
                      <span className="text-sm text-muted-foreground font-mono truncate block">{activeWorkerUuid}</span>
                    </div>
                  </div>
                  <button onClick={closeDrawer} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-all border-none shrink-0">
                    <X className="size-5" />
                  </button>
                </div>

                {/* Tab bar */}
                <div className="px-4 pt-3 bg-muted/10 border-none">
                  <div className="flex gap-1 overflow-x-auto pb-2">
                    {TABS.map(tab => (
                      <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer border-none ${activeTab === tab.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                      >
                        <tab.icon className="size-3.5" />
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Drawer Contents */}
                <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
                  {drawerLoading ? (
                    <div className="flex justify-center py-16"><Loader2 className="size-6 animate-spin text-primary" /></div>
                  ) : drawerError ? (
                    <div className="text-sm text-rose-500 font-semibold">{drawerError}</div>
                  ) : !activeWorker ? null : activeTab === 'overview' ? (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl p-3 bg-muted/20 space-y-1.5 border-none">
                          <span className="text-xs font-semibold text-muted-foreground uppercase">Account Status</span>
                          <span className={`inline-flex items-center gap-1.5 text-sm font-bold px-2 py-0.5 rounded-full ${statusBadgeClasses(activeWorker.account_status)}`}>
                            {activeWorker.account_status}
                          </span>
                        </div>
                        <div className="rounded-2xl p-3 bg-muted/20 space-y-1.5 border-none">
                          <span className="text-xs font-semibold text-muted-foreground uppercase">Standing</span>
                          <span className={`inline-flex items-center gap-1.5 text-sm font-bold px-2 py-0.5 rounded-full ${standingBadgeClasses(activeWorker.standing)}`}>
                            {activeWorker.standing}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-2xl p-4 bg-muted/10 space-y-3 border-none">
                        <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Profile</h3>
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div><span className="text-muted-foreground block">Email</span><span className="font-semibold flex items-center gap-1">{activeWorker.email} {activeWorker.email_verified_at && <CheckCircle2 className="size-3.5 text-emerald-500" />}</span></div>
                          <div><span className="text-muted-foreground block">Phone</span><span className="font-semibold flex items-center gap-1">{activeWorker.phone ?? '—'} {activeWorker.phone_verified_at && <CheckCircle2 className="size-3.5 text-emerald-500" />}</span></div>
                          <div><span className="text-muted-foreground block">Level / XP</span><span className="font-semibold font-mono">Lvl {activeWorker.level} — {activeWorker.xp_total.toLocaleString()} XP</span></div>
                          <div><span className="text-muted-foreground block">Risk Score</span><span className="font-semibold font-mono">{activeWorker.risk_score}</span></div>
                          <div><span className="text-muted-foreground block">Approval Rate</span><span className="font-semibold font-mono">{Math.round(activeWorker.approval_rate)}%</span></div>
                          <div><span className="text-muted-foreground block">Tasks Completed</span><span className="font-semibold font-mono">{activeWorker.tasks_completed_count}</span></div>
                          <div><span className="text-muted-foreground block">Current Streak</span><span className="font-semibold font-mono">🔥 {activeWorker.current_streak_days} days</span></div>
                          <div><span className="text-muted-foreground block">Location</span><span className="font-semibold">{activeWorker.state ?? '—'} {activeWorker.country_code ?? ''}</span></div>
                          <div><span className="text-muted-foreground block">Referral Code</span><span className="font-semibold font-mono">{activeWorker.referral_code ?? '—'}</span></div>
                          <div><span className="text-muted-foreground block">Onboarded</span><span className="font-semibold">{formatDate(activeWorker.onboarded_at)}</span></div>
                        </div>
                        <div className="flex gap-2 pt-2">
                          <button
                            onClick={() => void handleResend('verification')}
                            disabled={resendBusy !== null}
                            className="flex-1 bg-card hover:bg-muted text-foreground text-sm font-semibold py-2 rounded-xl border-none cursor-pointer flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-40"
                          >
                            {resendBusy === 'verification' ? <Loader2 className="size-3.5 animate-spin" /> : <Mail className="size-3.5" />}
                            Resend Verification
                          </button>
                          <button
                            onClick={() => void handleResend('password')}
                            disabled={resendBusy !== null}
                            className="flex-1 bg-card hover:bg-muted text-foreground text-sm font-semibold py-2 rounded-xl border-none cursor-pointer flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-40"
                          >
                            {resendBusy === 'password' ? <Loader2 className="size-3.5 animate-spin" /> : <KeyRound className="size-3.5" />}
                            Resend Password Reset
                          </button>
                        </div>
                        {resendMessage && <div className="text-sm font-semibold text-emerald-600">{resendMessage}</div>}
                      </div>

                      {activeWorker.wallet && (
                        <div className="rounded-2xl p-4 bg-muted/10 space-y-2 border-none">
                          <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Wallet</h3>
                          <div className="grid grid-cols-3 gap-2 text-sm">
                            <div><span className="text-muted-foreground block text-xs">Available</span><span className="font-bold font-mono">{activeWorker.wallet.available.formatted}</span></div>
                            <div><span className="text-muted-foreground block text-xs">Pending</span><span className="font-bold font-mono text-amber-500">{activeWorker.wallet.pending.formatted}</span></div>
                            <div><span className="text-muted-foreground block text-xs">Bonus</span><span className="font-bold font-mono">{activeWorker.wallet.bonus.formatted}</span></div>
                          </div>
                          <span className={`inline-flex text-xs font-bold px-2 py-0.5 rounded-full ${activeWorker.wallet.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400'}`}>
                            {activeWorker.wallet.status}
                          </span>
                        </div>
                      )}

                      {activeWorker.recent_risk_events.length > 0 && (
                        <div className="rounded-2xl p-4 bg-muted/10 space-y-2 border-none">
                          <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Recent Risk Events</h3>
                          <div className="space-y-1.5">
                            {activeWorker.recent_risk_events.map((ev, idx) => (
                              <div key={idx} className="flex justify-between text-sm bg-card rounded-lg px-3 py-1.5">
                                <span className="font-semibold">{ev.rule_code} <span className="text-muted-foreground font-normal">({ev.severity})</span></span>
                                <span className={`font-mono ${ev.score_delta > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>{ev.score_delta > 0 ? '+' : ''}{ev.score_delta}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {showAdjustRisk && (
                        <div className="rounded-2xl p-4 bg-muted/10 space-y-3 border-none">
                          <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Adjust Risk Score</h3>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              placeholder="Score delta (e.g. -5 or 10)"
                              value={riskDelta}
                              onChange={(e) => setRiskDelta(e.target.value)}
                              className="px-3 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                            />
                            <select
                              value={riskStanding}
                              onChange={(e) => setRiskStanding(e.target.value as WorkerStanding | '')}
                              className="px-3 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none border-none cursor-pointer"
                            >
                              <option value="">Standing unchanged</option>
                              <option value="GOOD">Good</option>
                              <option value="WATCHLISTED">Watchlisted</option>
                              <option value="RESTRICTED">Restricted</option>
                            </select>
                          </div>
                          <input
                            type="text"
                            placeholder="Reason (required)..."
                            value={riskReason}
                            onChange={(e) => setRiskReason(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                          />
                          {riskError && <div className="text-sm text-rose-500 font-semibold">{riskError}</div>}
                          <div className="flex gap-2">
                            <button onClick={() => setShowAdjustRisk(false)} className="flex-1 bg-card hover:bg-muted text-foreground text-sm font-semibold py-2 rounded-xl border-none cursor-pointer">Cancel</button>
                            <button
                              onClick={() => void submitAdjustRisk()}
                              disabled={riskBusy}
                              className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold py-2 rounded-xl border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                            >
                              {riskBusy && <Loader2 className="size-3.5 animate-spin" />}
                              Apply Adjustment
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      {tabLoading ? (
                        <div className="flex justify-center py-16"><Loader2 className="size-6 animate-spin text-primary" /></div>
                      ) : tabError ? (
                        <div className="text-sm text-rose-500 font-semibold">{tabError}</div>
                      ) : activeTab === 'assignments' ? (
                        <div className="divide-y divide-muted/10 rounded-2xl bg-muted/10 overflow-hidden border-none">
                          {((tabCache.assignments as WorkerAssignment[] | undefined) ?? []).length === 0 ? (
                            <div className="p-6 text-center text-sm text-muted-foreground">No assignments yet.</div>
                          ) : (tabCache.assignments as WorkerAssignment[]).map(a => (
                            <div key={a.uuid} className="p-3 text-sm flex justify-between items-center hover:bg-muted/20">
                              <div><span className="font-medium text-foreground block">{a.task.title}</span><span className="text-xs text-muted-foreground">{formatDateTime(a.accepted_at)}</span></div>
                              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{a.status}</span>
                            </div>
                          ))}
                        </div>
                      ) : activeTab === 'submissions' ? (
                        <div className="divide-y divide-muted/10 rounded-2xl bg-muted/10 overflow-hidden border-none">
                          {((tabCache.submissions as WorkerSubmission[] | undefined) ?? []).length === 0 ? (
                            <div className="p-6 text-center text-sm text-muted-foreground">No submissions yet.</div>
                          ) : (tabCache.submissions as WorkerSubmission[]).map(s => (
                            <div key={s.uuid} className="p-3 text-sm flex justify-between items-center hover:bg-muted/20">
                              <div><span className="font-medium text-foreground block">{s.task.title}</span><span className="text-xs text-muted-foreground">Attempt #{s.attempt_number} — {formatDateTime(s.submitted_at)}</span></div>
                              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{s.status}</span>
                            </div>
                          ))}
                        </div>
                      ) : activeTab === 'withdrawals' ? (
                        <div className="divide-y divide-muted/10 rounded-2xl bg-muted/10 overflow-hidden border-none">
                          {((tabCache.withdrawals as WorkerWithdrawal[] | undefined) ?? []).length === 0 ? (
                            <div className="p-6 text-center text-sm text-muted-foreground">No withdrawals yet.</div>
                          ) : (tabCache.withdrawals as WorkerWithdrawal[]).map(w => (
                            <div key={w.uuid} className="p-3 text-sm flex justify-between items-center hover:bg-muted/20">
                              <div><span className="font-medium text-foreground block font-mono">{w.net_amount.formatted}</span><span className="text-xs text-muted-foreground">{formatDateTime(w.created_at)}</span></div>
                              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{w.status}</span>
                            </div>
                          ))}
                        </div>
                      ) : activeTab === 'risk-events' ? (
                        <div className="divide-y divide-muted/10 rounded-2xl bg-muted/10 overflow-hidden border-none">
                          {((tabCache['risk-events'] as WorkerRiskEvent[] | undefined) ?? []).length === 0 ? (
                            <div className="p-6 text-center text-sm text-muted-foreground">No risk events recorded.</div>
                          ) : (tabCache['risk-events'] as WorkerRiskEvent[]).map(ev => (
                            <div key={ev.uuid} className="p-3 text-sm flex justify-between items-center hover:bg-muted/20">
                              <div><span className="font-medium text-foreground block">{ev.rule_code}</span><span className="text-xs text-muted-foreground">{ev.severity} — {formatDateTime(ev.created_at)}</span></div>
                              <span className={`font-mono text-sm font-bold ${ev.score_delta > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>{ev.score_delta > 0 ? '+' : ''}{ev.score_delta}</span>
                            </div>
                          ))}
                        </div>
                      ) : activeTab === 'devices' ? (
                        <div className="divide-y divide-muted/10 rounded-2xl bg-muted/10 overflow-hidden border-none">
                          {((tabCache.devices as WorkerDevice[] | undefined) ?? []).length === 0 ? (
                            <div className="p-6 text-center text-sm text-muted-foreground">No devices registered.</div>
                          ) : (tabCache.devices as WorkerDevice[]).map(d => (
                            <div key={d.uuid} className="p-3 text-sm flex justify-between items-center hover:bg-muted/20">
                              <div><span className="font-medium text-foreground block">{d.name ?? d.platform ?? 'Unknown device'}</span><span className="text-xs text-muted-foreground font-mono">{d.last_ip} — {formatDateTime(d.last_used_at)}</span></div>
                              {d.revoked_at ? <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400">Revoked</span> : d.trusted_at ? <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">Trusted</span> : null}
                            </div>
                          ))}
                        </div>
                      ) : activeTab === 'bank' ? (
                        <div className="space-y-2">
                          {((tabCache.bank as WorkerBankAccount[] | undefined) ?? []).length === 0 ? (
                            <div className="p-6 text-center text-sm text-muted-foreground bg-muted/10 rounded-2xl">No bank accounts on file.</div>
                          ) : (tabCache.bank as WorkerBankAccount[]).map(b => (
                            <div key={b.uuid} className="p-3 text-sm bg-muted/10 rounded-2xl space-y-2">
                              <div className="flex justify-between items-center">
                                <div><span className="font-medium text-foreground block">{b.bank_name} {b.is_primary && <span className="text-xs text-primary font-bold">(Primary)</span>}</span><span className="text-xs text-muted-foreground font-mono">{b.account_name} — {b.masked_number}</span></div>
                                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{b.status}</span>
                              </div>
                              {b.status !== 'VERIFIED' && (
                                bankOverridePrompt === b.uuid ? (
                                  <div className="flex gap-2">
                                    <input
                                      type="text"
                                      placeholder="Override reason (required)..."
                                      value={bankOverrideReason}
                                      onChange={(e) => setBankOverrideReason(e.target.value)}
                                      className="flex-1 px-2.5 py-1.5 rounded-lg text-sm bg-card text-foreground focus:outline-none border-none"
                                    />
                                    <button
                                      onClick={() => void handleOverrideBankMismatch(b.uuid)}
                                      disabled={bankOverrideBusy || !bankOverrideReason.trim()}
                                      className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground text-xs font-bold px-2.5 py-1.5 rounded-lg border-none cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                    <button onClick={() => { setBankOverridePrompt(null); setBankOverrideReason(''); }} className="bg-muted text-foreground text-xs font-bold px-2.5 py-1.5 rounded-lg border-none cursor-pointer">Cancel</button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => setBankOverridePrompt(b.uuid)}
                                    className="text-xs font-bold text-primary hover:underline"
                                  >
                                    Override Mismatch
                                  </button>
                                )
                              )}
                            </div>
                          ))}
                        </div>
                      ) : activeTab === 'social' ? (
                        <div className="space-y-2">
                          {((tabCache.social as WorkerSocialAccount[] | undefined) ?? []).length === 0 ? (
                            <div className="p-6 text-center text-sm text-muted-foreground bg-muted/10 rounded-2xl">No social accounts linked.</div>
                          ) : (tabCache.social as WorkerSocialAccount[]).map(s => (
                            <div key={s.uuid} className="p-3 text-sm bg-muted/10 rounded-2xl flex justify-between items-center">
                              <div><span className="font-medium text-foreground block">{s.platform}</span><span className="text-xs text-muted-foreground font-mono">@{s.handle}</span></div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{s.status}</span>
                                {s.status !== 'VERIFIED' && (
                                  <button
                                    onClick={() => void handleVerifySocial(s.uuid)}
                                    disabled={socialBusyUuid === s.uuid}
                                    className="text-xs font-bold text-primary hover:underline disabled:opacity-40 flex items-center gap-1"
                                  >
                                    {socialBusyUuid === s.uuid && <Loader2 className="size-3 animate-spin" />}
                                    Verify
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : activeTab === 'wallet' ? (
                        (() => {
                          const wd = tabCache.wallet as WorkerWalletDetail | undefined;
                          if (!wd) return <div className="p-6 text-center text-sm text-muted-foreground">No wallet data.</div>;
                          return (
                            <div className="space-y-4">
                              <div className="rounded-2xl p-4 bg-muted/10 space-y-2 border-none">
                                <div className="grid grid-cols-3 gap-2 text-sm">
                                  <div><span className="text-muted-foreground block text-xs">Available</span><span className="font-bold font-mono">{wd.wallet.available.formatted}</span></div>
                                  <div><span className="text-muted-foreground block text-xs">Pending</span><span className="font-bold font-mono text-amber-500">{wd.wallet.pending.formatted}</span></div>
                                  <div><span className="text-muted-foreground block text-xs">Bonus</span><span className="font-bold font-mono">{wd.wallet.bonus.formatted}</span></div>
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-sm pt-2">
                                  <div><span className="text-muted-foreground block text-xs">Lifetime Earned</span><span className="font-semibold font-mono">₦{(wd.wallet.lifetime_earned_kobo / 100).toLocaleString()}</span></div>
                                  <div><span className="text-muted-foreground block text-xs">Lifetime Withdrawn</span><span className="font-semibold font-mono">₦{(wd.wallet.lifetime_withdrawn_kobo / 100).toLocaleString()}</span></div>
                                </div>
                              </div>
                              <div className="space-y-1.5">
                                <h4 className="text-xs font-semibold text-muted-foreground uppercase">Recent Transactions</h4>
                                <div className="divide-y divide-muted/10 rounded-2xl bg-muted/10 overflow-hidden border-none">
                                  {wd.recent_transactions.length === 0 ? (
                                    <div className="p-4 text-center text-sm text-muted-foreground">No recent transactions.</div>
                                  ) : wd.recent_transactions.map(t => (
                                    <div key={t.uuid} className="p-3 text-sm flex justify-between items-center">
                                      <span className="font-medium text-foreground">{t.description ?? t.type}</span>
                                      <span className="text-xs text-muted-foreground font-mono">{formatDateTime(t.created_at)}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          );
                        })()
                      ) : null}
                    </>
                  )}
                </div>

                {/* Drawer Footer Actions */}
                {activeWorker && (
                  <div className="px-6 py-5 bg-muted/20 flex flex-col gap-3 border-none">
                    {actionPrompt && (
                      <div className="bg-card rounded-xl p-3 flex flex-col gap-2 border-none shadow-sm">
                        <span className="text-sm font-semibold">{ACTION_META[actionPrompt].label}</span>
                        <input
                          type="text"
                          placeholder={ACTION_META[actionPrompt].requireReason ? 'Reason (required)...' : 'Reason (optional)...'}
                          value={actionReason}
                          onChange={(e) => setActionReason(e.target.value)}
                          className="px-3 py-2 rounded-lg text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                        />
                        {actionError && <div className="text-sm text-rose-500 font-semibold">{actionError}</div>}
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => { setActionPrompt(null); setActionReason(''); setActionError(''); }} className="bg-muted hover:bg-muted/80 text-foreground text-sm font-semibold px-3 py-1.5 rounded-lg border-none cursor-pointer">Cancel</button>
                          <button
                            onClick={() => void runAccountAction(actionPrompt)}
                            disabled={actionBusy}
                            className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground text-sm font-bold px-3 py-1.5 rounded-lg border-none cursor-pointer flex items-center gap-1.5"
                          >
                            {actionBusy && <Loader2 className="size-3.5 animate-spin" />}
                            Confirm
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2 flex-wrap">
                      {activeWorker.account_status === 'ACTIVE' ? (
                        <button onClick={() => setActionPrompt('suspend')} className="flex-1 min-w-32 bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-950/20 dark:text-amber-400 text-center py-2.5 text-sm font-bold rounded-xl border-none transition-all cursor-pointer flex items-center justify-center gap-1.5">
                          <UserX className="size-3.5" /> Suspend
                        </button>
                      ) : (
                        <button onClick={() => setActionPrompt('reactivate')} className="flex-1 min-w-32 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400 text-center py-2.5 text-sm font-bold rounded-xl border-none transition-all cursor-pointer flex items-center justify-center gap-1.5">
                          <UserCheck className="size-3.5" /> Reactivate
                        </button>
                      )}
                      {activeWorker.account_status !== 'BANNED' && (
                        <button onClick={() => setActionPrompt('ban')} className="flex-1 min-w-32 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/20 dark:text-rose-400 text-center py-2.5 text-sm font-bold rounded-xl border-none transition-all cursor-pointer flex items-center justify-center gap-1.5">
                          <Ban className="size-3.5" /> Ban
                        </button>
                      )}
                      <button onClick={() => setShowAdjustRisk(v => !v)} className="flex-1 min-w-32 bg-card hover:bg-muted text-foreground text-center py-2.5 text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 border-none cursor-pointer shadow-sm">
                        <Gauge className="size-3.5" /> Adjust Risk
                      </button>
                      {activeWorker.wallet && (
                        activeWorker.wallet.status === 'ACTIVE' ? (
                          <button onClick={() => setActionPrompt('freeze')} className="flex-1 min-w-32 bg-card hover:bg-muted text-foreground text-center py-2.5 text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 border-none cursor-pointer shadow-sm">
                            <Lock className="size-3.5" /> Freeze Wallet
                          </button>
                        ) : (
                          <button onClick={() => setActionPrompt('unfreeze')} className="flex-1 min-w-32 bg-card hover:bg-muted text-foreground text-center py-2.5 text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 border-none cursor-pointer shadow-sm">
                            <Unlock className="size-3.5" /> Unfreeze Wallet
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
