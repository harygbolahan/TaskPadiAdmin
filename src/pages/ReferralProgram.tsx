import { Fragment, useEffect, useState, type FormEvent } from 'react';
import {
  Trophy,
  ArrowUpRight,
  Loader2,
  AlertTriangle,
  Undo2,
  Ban,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { referralApi, type Referral, type ReferralStatus, type PageInfo } from '../lib/api/referral';

interface ReferralProgramProps {
  onAddAuditLog: (log: AuditLog) => void;
  setActiveTab: (tab: string) => void;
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
    case 'PENDING': return 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400';
    case 'QUALIFIED': return 'bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400';
    case 'REWARDED': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400';
    case 'VOID': return 'bg-muted text-muted-foreground';
  }
}

interface TopReferrerRow {
  uuid: string;
  full_name: string;
  total: number;
  rewarded: number;
}

export default function ReferralProgram({
  onAddAuditLog,
  setActiveTab
}: ReferralProgramProps) {
  const [statusFilter, setStatusFilter] = useState<ReferralStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(1);
  const perPage = 20;
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [busyUuid, setBusyUuid] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ uuid: string; message: string } | null>(null);

  // Void / Restore reason prompt
  const [promptUuid, setPromptUuid] = useState<string | null>(null);
  const [promptKind, setPromptKind] = useState<'Void' | 'Restore' | null>(null);
  const [promptReason, setPromptReason] = useState('');

  // Top Referrers panel — aggregated client-side over the most recent 100 referrals (bounded sample, no server-side aggregation exists)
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
          const row = byReferrer.get(r.referrer.uuid) ?? { uuid: r.referrer.uuid, full_name: r.referrer.full_name, total: 0, rewarded: 0 };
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
    return () => { cancelled = true; };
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
    return () => { cancelled = true; };
  }, [statusFilter, page]);

  function replaceRow(uuid: string, status: ReferralStatus) {
    setReferrals(prev => prev.map(r => r.uuid === uuid
      ? { ...r, status, voided_at: status === 'VOID' ? new Date().toISOString() : null, void_reason: status === 'VOID' ? r.void_reason : null }
      : r));
  }

  function openPrompt(uuid: string, kind: 'Void' | 'Restore') {
    setPromptUuid(uuid);
    setPromptKind(kind);
    setPromptReason('');
    setRowError(null);
  }

  function closePrompt() {
    setPromptUuid(null);
    setPromptKind(null);
    setPromptReason('');
  }

  async function submitPrompt(e: FormEvent) {
    e.preventDefault();
    if (!promptUuid || !promptKind) return;
    if (promptKind === 'Void' && !promptReason.trim()) return;

    setBusyUuid(promptUuid);
    setRowError(null);
    try {
      const result = promptKind === 'Void'
        ? await referralApi.void(promptUuid, promptReason.trim())
        : await referralApi.restore(promptUuid, promptReason.trim() || undefined);
      replaceRow(promptUuid, result.status);
      onAddAuditLog({
        id: generateAuditId(),
        action: `${promptKind} Referral`,
        details: `${promptKind === 'Void' ? 'Voided' : 'Restored'} referral ${promptUuid}. ${promptReason.trim()}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: promptKind === 'Void' ? 'Warning' : 'Success'
      });
      closePrompt();
    } catch (err) {
      setRowError({ uuid: promptUuid, message: errorMessage(err) });
    } finally {
      setBusyUuid(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Referral Program Hub</h1>
          <p className="text-sm text-muted-foreground">Monitor referral outcomes and reverse fraudulent referrals.</p>
        </div>

        <button
          onClick={() => setActiveTab('Settings')}
          className="bg-card border-none hover:bg-muted text-sm font-semibold text-primary px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
        >
          Manage Commission Settings
          <ArrowUpRight className="size-4" />
        </button>
      </div>

      {/* Top Referrers */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 bg-muted/20">
          <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            <Trophy className="size-4 text-amber-500" />
            Top Referrers <span className="normal-case font-normal">(most recent 100 referrals)</span>
          </h3>
        </div>
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4 w-16 text-center">Rank</th>
                <th className="p-4">Referrer</th>
                <th className="p-4 text-right">Total Referrals</th>
                <th className="p-4 text-right pr-6">Rewarded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans font-medium text-foreground">
              {topLoading ? (
                <tr><td colSpan={4} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : topError ? (
                <tr><td colSpan={4} className="p-8 text-center text-sm text-rose-500">{topError}</td></tr>
              ) : topReferrers.length === 0 ? (
                <tr><td colSpan={4} className="p-8 text-center text-sm text-muted-foreground">No referrals yet.</td></tr>
              ) : (
                topReferrers.map((ref, idx) => (
                  <tr key={ref.uuid} className="hover:bg-muted/10 transition-all">
                    <td className="p-4 text-center font-bold font-mono">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </td>
                    <td className="p-4">
                      <span className="font-semibold block">{ref.full_name}</span>
                      <span className="text-sm text-muted-foreground font-mono">{ref.uuid.slice(0, 8)}</span>
                    </td>
                    <td className="p-4 text-right font-mono font-bold text-foreground">
                      {ref.total.toLocaleString()}
                    </td>
                    <td className="p-4 text-right font-mono font-bold text-primary pr-6">
                      {ref.rewarded.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Status filter tabs */}
      <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold overflow-x-auto max-w-full w-fit">
        {STATUS_TABS.map(status => (
          <button
            key={status}
            onClick={() => { setStatusFilter(status); setPage(1); }}
            className={`px-4 py-1.5 rounded-md transition-all whitespace-nowrap ${
              statusFilter === status ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {status === 'ALL' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      {/* Referrals table */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Referrer</th>
                <th className="p-4">Referred</th>
                <th className="p-4">Status</th>
                <th className="p-4">Created</th>
                <th className="p-4">Qualified</th>
                <th className="p-4">Rewarded</th>
                <th className="p-4 text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : referrals.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">No referrals found matching this filter.</td></tr>
              ) : (
                referrals.map(r => (
                  <Fragment key={r.uuid}>
                    <tr className="hover:bg-muted/10 transition-all font-sans">
                      <td className="p-4">
                        <span className="font-semibold text-foreground block">{r.referrer.full_name}</span>
                        <span className="text-xs text-muted-foreground font-mono">{r.referrer.uuid.slice(0, 8)}</span>
                      </td>
                      <td className="p-4">
                        <span className="font-semibold text-foreground block">{r.referred.full_name}</span>
                        <span className="text-xs text-muted-foreground font-mono">{r.referred.uuid.slice(0, 8)}</span>
                      </td>
                      <td className="p-4">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadgeClasses(r.status)}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="p-4 text-muted-foreground">{formatDateTime(r.created_at)}</td>
                      <td className="p-4 text-muted-foreground">{formatDateTime(r.qualified_at)}</td>
                      <td className="p-4 text-muted-foreground">{formatDateTime(r.rewarded_at)}</td>
                      <td className="p-4 text-right pr-6">
                        <div className="flex justify-end gap-1.5">
                          {r.status === 'VOID' ? (
                            <button
                              onClick={() => openPrompt(r.uuid, 'Restore')}
                              disabled={busyUuid === r.uuid}
                              className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40 flex items-center gap-1"
                            >
                              <Undo2 className="size-3.5" /> Restore
                            </button>
                          ) : (
                            <button
                              onClick={() => openPrompt(r.uuid, 'Void')}
                              disabled={busyUuid === r.uuid}
                              className="bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40 flex items-center gap-1"
                            >
                              <Ban className="size-3.5" /> Void
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {r.status === 'VOID' && r.void_reason && (
                      <tr className="bg-muted/10">
                        <td colSpan={7} className="px-4 pb-3 text-xs text-muted-foreground italic">
                          Void reason: {r.void_reason}
                        </td>
                      </tr>
                    )}
                    {rowError?.uuid === r.uuid && (
                      <tr>
                        <td colSpan={7} className="px-4 pb-3 text-xs text-rose-500 font-semibold">{rowError.message}</td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl shadow-sm px-5 py-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> referrals
          </span>
          <div className="flex gap-1.5">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all border-none cursor-pointer flex items-center gap-1">
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button disabled={page === pageInfo.lastPage} onClick={() => setPage(p => p + 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all border-none cursor-pointer flex items-center gap-1">
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Void / Restore reason dialog */}
      {promptUuid && promptKind && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={closePrompt} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <AlertTriangle className="size-5 text-rose-500" />
              {promptKind} Referral
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {promptKind === 'Void'
                ? 'Voiding stops this referral from qualifying or paying out further commission.'
                : 'Restoring resets the referral to Pending — it re-qualifies naturally on the referred worker\'s next approved task.'}
            </p>

            <form onSubmit={submitPrompt} className="space-y-4 font-sans text-sm">
              <textarea
                placeholder={promptKind === 'Void' ? 'Reason (required)...' : 'Note (optional)...'}
                rows={3}
                required={promptKind === 'Void'}
                value={promptReason}
                onChange={(e) => setPromptReason(e.target.value)}
                className="w-full border-none p-3 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60"
              />

              <div className="flex gap-2 justify-end">
                <button type="button" onClick={closePrompt} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={busyUuid === promptUuid} className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5">
                  {busyUuid === promptUuid && <Loader2 className="size-3.5 animate-spin" />}
                  Confirm {promptKind}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
