import { useEffect, useState, useMemo, type FormEvent } from 'react';
import {
  Trophy,
  Loader2,
  Undo2,
  Ban,
  ChevronLeft,
  ChevronRight,
  GitMerge,
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  Search,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { referralApi, type Referral, type ReferralStatus, type PageInfo } from '../lib/api/referral';

interface ReferralProgramProps {
  onAddAuditLog: (log: AuditLog) => void;
  setActiveTab?: (tab: string) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

const STATUS_TABS: (ReferralStatus | 'ALL')[] = ['ALL', 'PENDING', 'QUALIFIED', 'REWARDED', 'VOID'];

function statusBadgeClasses(status: ReferralStatus): string {
  switch (status) {
    case 'PENDING':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50';
    case 'QUALIFIED':
      return 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400 border border-sky-200/50';
    case 'REWARDED':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50';
    case 'VOID':
      return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200/50';
  }
}

interface TopReferrerRow {
  uuid: string;
  full_name: string;
  total: number;
  rewarded: number;
}

export default function ReferralProgram({ onAddAuditLog }: ReferralProgramProps) {
  const [statusFilter, setStatusFilter] = useState<ReferralStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(1);
  const perPage = 15;
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchTerm, setSearchTerm] = useState('');

  const [busyUuid, setBusyUuid] = useState<string | null>(null);
  const [, setRowError] = useState<{ uuid: string; message: string } | null>(null);

  // Void / Restore reason prompt
  const [promptUuid, setPromptUuid] = useState<string | null>(null);
  const [promptKind, setPromptKind] = useState<'Void' | 'Restore' | null>(null);
  const [promptReason, setPromptReason] = useState('');

  // Top Referrers panel
  const [topReferrers, setTopReferrers] = useState<TopReferrerRow[]>([]);
  const [topLoading, setTopLoading] = useState(true);
  const [topError, setTopError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadTop() {
      setTopLoading(true);
      setTopError('');
      try {
        const result = await referralApi.list({ per_page: 100, sort: '-created_at' });
        if (cancelled) return;
        const byReferrer = new Map<string, TopReferrerRow>();
        for (const r of result.data) {
          const row = byReferrer.get(r.referrer.uuid) ?? {
            uuid: r.referrer.uuid,
            full_name: r.referrer.full_name,
            total: 0,
            rewarded: 0,
          };
          row.total += 1;
          if (r.status === 'REWARDED') row.rewarded += 1;
          byReferrer.set(r.referrer.uuid, row);
        }
        setTopReferrers(Array.from(byReferrer.values()).sort((a, b) => b.total - a.total).slice(0, 5));
      } catch (err) {
        if (!cancelled) setTopError(errorMessage(err));
      } finally {
        if (!cancelled) setTopLoading(false);
      }
    }
    void loadTop();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await referralApi.list({
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          page,
          per_page: perPage,
          sort: '-created_at',
        });
        if (!cancelled) {
          setReferrals(result.data);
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
  }, [statusFilter, page]);

  function openPrompt(uuid: string, kind: 'Void' | 'Restore') {
    setRowError(null);
    setPromptUuid(uuid);
    setPromptKind(kind);
    setPromptReason('');
  }

  function closePrompt() {
    setPromptUuid(null);
    setPromptKind(null);
    setPromptReason('');
  }

  async function handleConfirmPrompt(e: FormEvent) {
    e.preventDefault();
    if (!promptUuid || !promptKind) return;
    const targetUuid = promptUuid;
    const kind = promptKind;
    const reason = promptReason.trim();

    closePrompt();
    setBusyUuid(targetUuid);
    setRowError(null);

    try {
      if (kind === 'Void') {
        const res = await referralApi.voidReferral(targetUuid, reason);
        setReferrals((prev) => prev.map((r) => (r.uuid === targetUuid ? { ...r, status: res.status } : r)));
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Void Referral',
          details: `Voided referral ${targetUuid}${reason ? `: ${reason}` : ''}`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Warning',
        });
      } else {
        const res = await referralApi.restoreReferral(targetUuid, reason || undefined);
        setReferrals((prev) => prev.map((r) => (r.uuid === targetUuid ? { ...r, status: res.status } : r)));
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Restore Referral',
          details: `Restored referral ${targetUuid}${reason ? `: ${reason}` : ''}`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success',
        });
      }
    } catch (err) {
      setRowError({ uuid: targetUuid, message: errorMessage(err) });
    } finally {
      setBusyUuid(null);
    }
  }

  const filteredReferrals = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return referrals.filter(
      (r) =>
        r.referrer.full_name.toLowerCase().includes(term) ||
        (r.referee ?? r.referred).full_name.toLowerCase().includes(term) ||
        r.uuid.toLowerCase().includes(term)
    );
  }, [referrals, searchTerm]);

  // Metrics
  const metrics = useMemo(() => {
    const total = pageInfo?.total ?? referrals.length;
    const pending = referrals.filter((r) => r.status === 'PENDING').length;
    const qualified = referrals.filter((r) => r.status === 'QUALIFIED').length;
    const rewarded = referrals.filter((r) => r.status === 'REWARDED').length;
    return { total, pending, qualified, rewarded };
  }, [referrals, pageInfo]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Referral Program & Multi-Tier Audit
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <GitMerge className="size-3 text-primary" /> {metrics.total} Referrals
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Audit referral links, qualified earner signups, payout bonuses, and manual voiding.
          </p>
        </div>

        {/* View Switcher */}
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

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Pending Signup</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.pending}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Qualified</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-sky-600 dark:text-sky-400 leading-tight">
              {metrics.qualified}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Trophy className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Rewarded</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.rewarded}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <GitMerge className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Tracked</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>
      </div>

      {/* Top Referrers Panel Showcase */}
      <div className="bg-card rounded-2xl p-5 shadow-sm border border-border/40 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Trophy className="size-4 text-amber-500" /> Top Affiliate Referrers (Recent 100 Sample)
          </h3>
        </div>

        {topLoading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
            <Loader2 className="size-3.5 animate-spin" /> Aggregating top referrers...
          </div>
        ) : topError ? (
          <div className="text-xs text-rose-500">{topError}</div>
        ) : topReferrers.length === 0 ? (
          <div className="text-xs text-muted-foreground">No referral activity recorded yet.</div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {topReferrers.map((row, idx) => (
              <div key={row.uuid} className="bg-muted/20 p-3 rounded-xl border border-border/30 space-y-1">
                <span className="text-[10px] font-bold text-primary uppercase font-mono block">Rank #{idx + 1}</span>
                <span className="font-bold text-xs text-foreground truncate block">{row.full_name}</span>
                <div className="text-[11px] text-muted-foreground font-mono flex justify-between pt-1">
                  <span>{row.total} Total</span>
                  <span className="text-emerald-600 font-bold">{row.rewarded} Paid</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by referrer or referee name or referral UUID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-md"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex bg-muted/40 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 overflow-x-auto max-w-full">
            {STATUS_TABS.map((st) => (
              <button
                key={st}
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-3 py-2 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === st ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {st === 'ALL' ? 'All Statuses' : st}
              </button>
            ))}
          </div>
        </div>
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
          <span className="text-sm font-medium text-muted-foreground">Fetching referral records...</span>
        </div>
      ) : viewMode === 'cards' ? (
        /* Cards View */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredReferrals.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-card rounded-2xl border border-border/40 shadow-sm space-y-3">
                <GitMerge className="size-10 text-muted-foreground/40 mx-auto" />
                <div className="text-base font-semibold text-foreground">No referral records found</div>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try clearing your search keyword or selecting a different status filter.
                </p>
              </div>
            ) : (
              filteredReferrals.map((r) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  key={r.uuid}
                  className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[10px] font-bold text-primary uppercase font-mono">#{r.uuid.slice(0, 8)}</span>
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${statusBadgeClasses(r.status)}`}>
                        {r.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-muted/20 p-3 rounded-xl text-xs">
                      <div>
                        <span className="text-muted-foreground text-[10px] uppercase font-semibold block">Referrer</span>
                        <span className="font-bold text-foreground truncate block mt-0.5">{r.referrer.full_name}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[10px] uppercase font-semibold block">Referee</span>
                        <span className="font-bold text-foreground truncate block mt-0.5">{(r.referee ?? r.referred).full_name}</span>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs font-mono">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Created:</span>
                        <span>{formatDateTime(r.created_at)}</span>
                      </div>
                      {(r.reward_amount_kobo ?? 0) > 0 && (
                        <div className="flex justify-between font-bold text-emerald-600 dark:text-emerald-400">
                          <span>Reward:</span>
                          <span>₦{((r.reward_amount_kobo ?? 0) / 100).toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border/30 flex justify-end">
                    {r.status !== 'VOID' ? (
                      <button
                        disabled={busyUuid === r.uuid}
                        onClick={() => openPrompt(r.uuid, 'Void')}
                        className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold px-3 py-1.5 rounded-xl border border-rose-500/20 cursor-pointer transition-all flex items-center gap-1 disabled:opacity-40"
                      >
                        {busyUuid === r.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                        Void Referral
                      </button>
                    ) : (
                      <button
                        disabled={busyUuid === r.uuid}
                        onClick={() => openPrompt(r.uuid, 'Restore')}
                        className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold px-3 py-1.5 rounded-xl border border-emerald-500/20 cursor-pointer transition-all flex items-center gap-1 disabled:opacity-40"
                      >
                        {busyUuid === r.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Undo2 className="size-3.5" />}
                        Restore Referral
                      </button>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        /* Table View */
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[750px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Referral ID</th>
                  <th className="p-4">Referrer</th>
                  <th className="p-4">Referee</th>
                  <th className="p-4 text-center">Reward Payout</th>
                  <th className="p-4 text-center">Created At</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredReferrals.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-muted-foreground">
                      No referral records found matching current filters.
                    </td>
                  </tr>
                ) : (
                  filteredReferrals.map((r) => (
                    <tr key={r.uuid} className="hover:bg-muted/30 transition-all">
                      <td className="p-4 font-mono font-bold text-muted-foreground">#{r.uuid.slice(0, 8)}</td>
                      <td className="p-4 font-bold text-foreground">{r.referrer.full_name}</td>
                      <td className="p-4 font-bold text-foreground">{(r.referee ?? r.referred).full_name}</td>
                      <td className="p-4 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {(r.reward_amount_kobo ?? 0) > 0 ? `₦${((r.reward_amount_kobo ?? 0) / 100).toLocaleString()}` : '—'}
                      </td>
                      <td className="p-4 text-center font-mono text-muted-foreground">{formatDateTime(r.created_at)}</td>
                      <td className="p-4 text-center">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(r.status)}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        {r.status !== 'VOID' ? (
                          <button
                            disabled={busyUuid === r.uuid}
                            onClick={() => openPrompt(r.uuid, 'Void')}
                            className="bg-card hover:bg-muted text-rose-600 dark:text-rose-400 font-bold rounded-lg text-xs px-2.5 py-1.5 border border-border/50 shadow-xs cursor-pointer inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            Void
                          </button>
                        ) : (
                          <button
                            disabled={busyUuid === r.uuid}
                            onClick={() => openPrompt(r.uuid, 'Restore')}
                            className="bg-card hover:bg-muted text-emerald-600 dark:text-emerald-400 font-bold rounded-lg text-xs px-2.5 py-1.5 border border-border/50 shadow-xs cursor-pointer inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            Restore
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Action Prompt Modal (Void / Restore Reason) */}
      <AnimatePresence>
        {promptUuid && promptKind && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={closePrompt}
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-md w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">{promptKind} Referral Audit</h3>
                <button onClick={closePrompt} className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmPrompt} className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Are you sure you want to {promptKind.toLowerCase()} referral <strong className="font-mono text-foreground">#{promptUuid.slice(0, 8)}</strong>?
                </p>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Reason for Audit Log (Optional)</label>
                  <textarea
                    rows={2}
                    placeholder="Enter audit reason..."
                    value={promptReason}
                    onChange={(e) => setPromptReason(e.target.value)}
                    className="w-full p-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground border-none resize-none"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={closePrompt}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={`flex-1 text-white text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1 ${
                      promptKind === 'Void' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    Confirm {promptKind}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Pagination Footer */}
      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl p-4 shadow-sm border border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <span className="text-muted-foreground text-center sm:text-left">
            Showing Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> —{' '}
            <strong className="text-foreground">{pageInfo.total}</strong> total referrals
          </span>
          <div className="flex gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 disabled:hover:bg-muted font-bold transition-all border-none cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button
              disabled={page === pageInfo.lastPage}
              onClick={() => setPage((p) => p + 1)}
              className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 disabled:hover:bg-muted font-bold transition-all border-none cursor-pointer flex items-center gap-1"
            >
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
