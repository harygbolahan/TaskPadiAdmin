import { Fragment, useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Loader2,
  Check,
  CheckCheck,
  X,
  RotateCcw,
  AlertTriangle,
  Building,
  RefreshCw,
  Power,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import {
  withdrawalApi,
  type WithdrawalListItem,
  type WithdrawalDetail,
  type WithdrawalStatus,
  type RejectionReasonCode,
  type Bank,
} from '../lib/api/withdrawal';
import type { PageInfo } from '../lib/api/worker';

interface WithdrawalsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

const STATUS_TABS: (WithdrawalStatus | 'ALL')[] = ['PENDING_REVIEW', 'APPROVED', 'PROCESSING', 'PAID', 'FAILED', 'REJECTED', 'REVERSED', 'ALL'];

const STATUS_LABEL: Record<WithdrawalStatus, string> = {
  PENDING_REVIEW: 'Pending Review',
  APPROVED: 'Approved',
  PROCESSING: 'Processing',
  PAID: 'Paid',
  FAILED: 'Failed',
  REJECTED: 'Rejected',
  REVERSED: 'Reversed',
};

const REJECTION_REASONS: { value: RejectionReasonCode; label: string }[] = [
  { value: 'SUSPECTED_FRAUD', label: 'Suspected Fraud' },
  { value: 'ACCOUNT_MISMATCH', label: 'Account Mismatch' },
  { value: 'MANUAL_REVIEW_FAILED', label: 'Manual Review Failed' },
  { value: 'WORKER_REQUEST', label: 'Worker Request' },
  { value: 'OTHER', label: 'Other' },
];

/** Auto-disbursed (SYSTEM actor, no human approver) vs. still awaiting review — both leave `reviewed_by` null, so status disambiguates them. */
function isAutoApproved(w: { status: WithdrawalStatus; reviewed_by: number | null }): boolean {
  return w.status !== 'PENDING_REVIEW' && w.reviewed_by === null;
}

function statusBadgeClasses(status: WithdrawalStatus): string {
  switch (status) {
    case 'PENDING_REVIEW': return 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400';
    case 'APPROVED': return 'bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400';
    case 'PROCESSING': return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-400';
    case 'PAID': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400';
    case 'FAILED': return 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400';
    case 'REJECTED': return 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400';
    case 'REVERSED': return 'bg-muted text-muted-foreground';
  }
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

export default function Withdrawals({ onAddAuditLog }: WithdrawalsProps) {
  const [activeTab, setActiveTab] = useState<'Queue' | 'Banks'>('Queue');

  // Queue state
  const [statusFilter, setStatusFilter] = useState<WithdrawalStatus | 'ALL'>('PENDING_REVIEW');
  const [slaOnly, setSlaOnly] = useState(false);
  const [page, setPage] = useState(1);
  const perPage = 20;
  const [withdrawals, setWithdrawals] = useState<WithdrawalListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [busyUuid, setBusyUuid] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ uuid: string; message: string } | null>(null);

  // Approve confirmation (single)
  const [confirmApproveUuid, setConfirmApproveUuid] = useState<string | null>(null);

  // Bulk approve
  const [selectedUuids, setSelectedUuids] = useState<Set<string>>(new Set());
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState<{ approvedCount: number; failed: { uuid: string; error: string }[] } | null>(null);

  // Reject / Abandon reason prompt
  const [promptUuid, setPromptUuid] = useState<string | null>(null);
  const [promptKind, setPromptKind] = useState<'Reject' | 'Abandon' | 'Reconcile' | null>(null);
  const [rejectReasonCode, setRejectReasonCode] = useState<RejectionReasonCode>('SUSPECTED_FRAUD');
  const [promptNote, setPromptNote] = useState('');

  // Detail drawer
  const [activeUuid, setActiveUuid] = useState<string | null>(null);
  const [activeDetail, setActiveDetail] = useState<WithdrawalDetail | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerError, setDrawerError] = useState('');

  // Banks tab
  const [banks, setBanks] = useState<Bank[]>([]);
  const [banksLoaded, setBanksLoaded] = useState(false);
  const [banksLoading, setBanksLoading] = useState(false);
  const [banksError, setBanksError] = useState('');
  const [bankBusyUuid, setBankBusyUuid] = useState<string | null>(null);
  const [refreshBusy, setRefreshBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      setSelectedUuids(new Set());
      try {
        const result = await withdrawalApi.list({
          status: statusFilter,
          sla_age_hours_min: slaOnly ? 24 : undefined,
          page,
          per_page: perPage,
        });
        if (!cancelled) {
          setWithdrawals(result.data);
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
  }, [statusFilter, slaOnly, page]);

  // Deliberately not shared with the load effect above: calling this from
  // inside a useEffect trips react-hooks/set-state-in-effect, so it's only
  // ever invoked from the bulk-approve handler (a plain event callback).
  const refreshWithdrawals = useCallback(async () => {
    setLoading(true);
    setError('');
    setSelectedUuids(new Set());
    try {
      const result = await withdrawalApi.list({
        status: statusFilter,
        sla_age_hours_min: slaOnly ? 24 : undefined,
        page,
        per_page: perPage,
      });
      setWithdrawals(result.data);
      setPageInfo(result.pageInfo);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, slaOnly, page]);

  useEffect(() => {
    if (activeTab !== 'Banks' || banksLoaded) return;
    void loadBanks();
  }, [activeTab, banksLoaded]);

  async function loadBanks() {
    setBanksLoading(true);
    setBanksError('');
    try {
      setBanks(await withdrawalApi.listBanks());
      setBanksLoaded(true);
    } catch (err) {
      setBanksError(errorMessage(err));
    } finally {
      setBanksLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!activeUuid) { setActiveDetail(null); return; }
      setDrawerLoading(true);
      setDrawerError('');
      try {
        const detail = await withdrawalApi.show(activeUuid);
        if (!cancelled) setActiveDetail(detail);
      } catch (err) {
        if (!cancelled) setDrawerError(errorMessage(err));
      } finally {
        if (!cancelled) setDrawerLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [activeUuid]);

  function replaceRow(updated: WithdrawalDetail) {
    setWithdrawals(prev => prev.map(w => w.uuid === updated.uuid ? { ...w, ...updated } : w));
    setActiveDetail(prev => prev && prev.uuid === updated.uuid ? { ...prev, ...updated } : prev);
  }

  async function handleApprove(uuid: string) {
    setBusyUuid(uuid);
    setRowError(null);
    try {
      const updated = await withdrawalApi.approve(uuid);
      replaceRow(updated);
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Approve Withdrawal',
        details: `Approved withdrawal payout ${updated.net_amount.formatted} to ${updated.worker?.full_name ?? uuid}.`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setRowError({ uuid, message: errorMessage(err) });
    } finally {
      setBusyUuid(null);
    }
  }

  async function confirmApprove() {
    if (!confirmApproveUuid) return;
    const uuid = confirmApproveUuid;
    setConfirmApproveUuid(null);
    await handleApprove(uuid);
  }

  function toggleSelected(uuid: string) {
    setSelectedUuids(prev => {
      const next = new Set(prev);
      if (next.has(uuid)) next.delete(uuid); else next.add(uuid);
      return next;
    });
  }

  const pendingUuidsOnPage = withdrawals.filter(w => w.status === 'PENDING_REVIEW').map(w => w.uuid);
  const allPendingSelected = pendingUuidsOnPage.length > 0 && pendingUuidsOnPage.every(u => selectedUuids.has(u));

  function toggleSelectAllPending() {
    setSelectedUuids(allPendingSelected ? new Set() : new Set(pendingUuidsOnPage));
  }

  async function handleBulkApprove() {
    setBulkBusy(true);
    try {
      const { results } = await withdrawalApi.bulkApprove(Array.from(selectedUuids));
      const approvedCount = results.filter(r => r.status === 'approved').length;
      const failed = results
        .filter(r => r.status === 'failed')
        .map(r => ({ uuid: r.uuid, error: r.error ?? 'Unknown error' }));

      setBulkResult({ approvedCount, failed });
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Bulk Approve Withdrawals',
        details: `Approved ${approvedCount} of ${results.length} selected withdrawals.${failed.length ? ` ${failed.length} failed.` : ''}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: failed.length ? 'Warning' : 'Success'
      });
      setBulkConfirmOpen(false);
      await refreshWithdrawals();
    } catch (err) {
      setError(errorMessage(err));
      setBulkConfirmOpen(false);
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleRetry(uuid: string) {
    setBusyUuid(uuid);
    setRowError(null);
    try {
      const updated = await withdrawalApi.retry(uuid);
      replaceRow(updated);
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Retry Withdrawal',
        details: `Retried a failed payout attempt for withdrawal ${uuid}.`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setRowError({ uuid, message: errorMessage(err) });
    } finally {
      setBusyUuid(null);
    }
  }

  function openPrompt(uuid: string, kind: 'Reject' | 'Abandon' | 'Reconcile') {
    setPromptUuid(uuid);
    setPromptKind(kind);
    setRejectReasonCode('SUSPECTED_FRAUD');
    setPromptNote('');
  }

  function closePrompt() {
    setPromptUuid(null);
    setPromptKind(null);
    setPromptNote('');
  }

  async function submitPrompt(e: FormEvent) {
    e.preventDefault();
    if (!promptUuid || !promptKind) return;
    if (promptKind !== 'Reject' && !promptNote.trim()) return;

    setBusyUuid(promptUuid);
    setRowError(null);
    try {
      const updated = promptKind === 'Reject'
        ? await withdrawalApi.reject(promptUuid, rejectReasonCode, promptNote)
        : promptKind === 'Reconcile'
        ? await withdrawalApi.reconcile(promptUuid, promptNote.trim())
        : await withdrawalApi.abandon(promptUuid, promptNote.trim());
      replaceRow(updated);
      const actionLabel = promptKind === 'Reject' ? 'Rejected' : promptKind === 'Reconcile' ? 'Reconciled (marked not sent)' : 'Abandoned';
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: `${promptKind} Withdrawal`,
        details: `${actionLabel} withdrawal ${promptUuid}${promptKind === 'Reject' ? ` (${rejectReasonCode})` : ''}. ${promptNote.trim()}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
      closePrompt();
    } catch (err) {
      setRowError({ uuid: promptUuid, message: errorMessage(err) });
    } finally {
      setBusyUuid(null);
    }
  }

  async function handleBankToggle(bank: Bank) {
    setBankBusyUuid(bank.uuid);
    try {
      const res = bank.is_active
        ? await withdrawalApi.deactivateBank(bank.uuid)
        : await withdrawalApi.activateBank(bank.uuid);
      setBanks(prev => prev.map(b => b.uuid === bank.uuid ? { ...b, is_active: res.is_active } : b));
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: res.is_active ? 'Activate Settlement Bank' : 'Deactivate Settlement Bank',
        details: `${res.is_active ? 'Activated' : 'Deactivated'} settlement bank ${bank.name} (${bank.code}).`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setBanksError(errorMessage(err));
    } finally {
      setBankBusyUuid(null);
    }
  }

  async function handleRefreshBanks() {
    setRefreshBusy(true);
    setBanksError('');
    try {
      await withdrawalApi.refreshBanks();
      await loadBanks();
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Refresh Bank Registry',
        details: 'Re-synced the settlement bank registry from the seeded provider list.',
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setBanksError(errorMessage(err));
    } finally {
      setRefreshBusy(false);
    }
  }

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">Worker Payout Requests & Bank Disbursals</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Review earner withdrawal requests, execute single or bulk payouts, manage failed disbursals, and monitor settlement bank integration health.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-muted/60 p-1 rounded-xl text-xs sm:text-sm font-semibold shrink-0">
          <button
            onClick={() => setActiveTab('Queue')}
            className={`px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
              activeTab === 'Queue' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Payout Requests Queue
          </button>
          <button
            onClick={() => setActiveTab('Banks')}
            className={`px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
              activeTab === 'Banks' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Settlement Banks
          </button>
        </div>
      </div>

      {activeTab === 'Queue' ? (
        <div className="space-y-4">
          {/* Status Filter Pills & Options Bar */}
          <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
                {STATUS_TABS.map((status) => (
                  <button
                    key={status}
                    onClick={() => { setStatusFilter(status); setPage(1); }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer border-none ${
                      statusFilter === status
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {status === 'ALL' ? 'All Requests' : STATUS_LABEL[status]}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={slaOnly}
                    onChange={(e) => { setSlaOnly(e.target.checked); setPage(1); }}
                    className="rounded size-4 accent-primary"
                  />
                  SLA Breached ({'>'} 24h)
                </label>

                {selectedUuids.size > 0 && (
                  <button
                    onClick={() => setBulkConfirmOpen(true)}
                    className="flex items-center gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs transition-all cursor-pointer border-none"
                  >
                    <CheckCheck className="size-4" /> Approve Selected ({selectedUuids.size})
                  </button>
                )}
              </div>
            </div>
          </div>

          {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

          {bulkResult && (
            <div className={`text-sm font-semibold rounded-xl p-3 ${bulkResult.failed.length ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400'}`}>
              <div className="flex items-center justify-between gap-3">
                <span>
                  Approved {bulkResult.approvedCount} withdrawal{bulkResult.approvedCount === 1 ? '' : 's'}.
                  {bulkResult.failed.length > 0 && ` ${bulkResult.failed.length} failed.`}
                </span>
                <button onClick={() => setBulkResult(null)} className="text-xs underline shrink-0 cursor-pointer">Dismiss</button>
              </div>
              {bulkResult.failed.length > 0 && (
                <ul className="mt-1.5 space-y-0.5 text-xs font-medium">
                  {bulkResult.failed.map(f => <li key={f.uuid}>{f.uuid.slice(0, 8)}… — {f.error}</li>)}
                </ul>
              )}
            </div>
          )}

          <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4 w-10">
                      {pendingUuidsOnPage.length > 0 && (
                        <input
                          type="checkbox"
                          checked={allPendingSelected}
                          onChange={toggleSelectAllPending}
                          className="rounded size-4 cursor-pointer"
                          title="Select all pending on this page"
                        />
                      )}
                    </th>
                    <th className="p-4">Worker</th>
                    <th className="p-4">Settlement Bank</th>
                    <th className="p-4 text-right">Requested</th>
                    <th className="p-4 text-right">Fee</th>
                    <th className="p-4 text-right">Net Payout</th>
                    <th className="p-4">Requested At</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {loading ? (
                    <tr><td colSpan={9} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary mx-auto" /></td></tr>
                  ) : withdrawals.length === 0 ? (
                    <tr><td colSpan={9} className="p-8 text-center text-sm text-muted-foreground">No withdrawals found matching current filters.</td></tr>
                  ) : (
                    withdrawals.map(req => (
                      <Fragment key={req.uuid}>
                        <tr className="hover:bg-muted/10 transition-all font-sans font-medium text-foreground cursor-pointer" onClick={() => setActiveUuid(req.uuid)}>
                          <td className="p-4" onClick={(e) => e.stopPropagation()}>
                            {req.status === 'PENDING_REVIEW' && (
                              <input
                                type="checkbox"
                                checked={selectedUuids.has(req.uuid)}
                                onChange={() => toggleSelected(req.uuid)}
                                className="rounded size-4 cursor-pointer"
                              />
                            )}
                          </td>
                          <td className="p-4">
                            <span className="font-semibold block">{req.worker?.full_name ?? '—'}</span>
                            <span className="text-sm text-muted-foreground font-mono">{req.worker?.standing ?? ''}</span>
                          </td>
                          <td className="p-4">
                            <span className="font-semibold block">{req.bank_account?.account_name ?? '—'}</span>
                            <span className="text-sm text-muted-foreground font-mono">{req.bank_account?.masked_number ?? ''}</span>
                          </td>
                          <td className="p-4 text-right font-mono">{req.amount.formatted}</td>
                          <td className="p-4 text-right font-mono text-muted-foreground">{req.fee.formatted}</td>
                          <td className="p-4 text-right font-mono font-bold text-primary">{req.net_amount.formatted}</td>
                          <td className="p-4 text-muted-foreground">{formatDateTime(req.created_at)}</td>
                          <td className="p-4">
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${statusBadgeClasses(req.status)}`}>{STATUS_LABEL[req.status]}</span>
                            {isAutoApproved(req) && (
                              <span
                                className="ml-1.5 text-xs font-bold px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 dark:bg-violet-950/30 dark:text-violet-400"
                                title="Approved automatically by the auto-disburse setting, no human review"
                              >
                                Auto
                              </span>
                            )}
                          </td>
                          <td className="p-4" onClick={(e) => e.stopPropagation()}>
                            <div className="flex gap-1.5 justify-center">
                              {req.status === 'PENDING_REVIEW' && (
                                <>
                                  <button
                                    onClick={() => setConfirmApproveUuid(req.uuid)}
                                    disabled={busyUuid === req.uuid}
                                    className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground text-sm font-bold px-2 py-1 rounded shadow-sm flex items-center gap-1 cursor-pointer"
                                  >
                                    {busyUuid === req.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Approve
                                  </button>
                                  <button
                                    onClick={() => openPrompt(req.uuid, 'Reject')}
                                    className="bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold px-2 py-1 rounded shadow-sm cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                              {req.status === 'FAILED' && (
                                <>
                                  <button
                                    onClick={() => void handleRetry(req.uuid)}
                                    disabled={busyUuid === req.uuid}
                                    className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground text-sm font-bold px-2 py-1 rounded shadow-sm flex items-center gap-1 cursor-pointer"
                                  >
                                    {busyUuid === req.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />} Retry
                                  </button>
                                  <button
                                    onClick={() => openPrompt(req.uuid, 'Abandon')}
                                    className="border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-bold px-2.5 py-1 rounded transition-all dark:hover:bg-rose-950/20 cursor-pointer"
                                  >
                                    Abandon
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                        {rowError?.uuid === req.uuid && (
                          <tr>
                            <td colSpan={9} className="px-4 pb-3 text-sm text-rose-500 font-semibold">{rowError.message}</td>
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
                Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> withdrawals
              </span>
              <div className="flex gap-1.5">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all cursor-pointer flex items-center gap-1">
                  <ChevronLeft className="size-4" /> Previous
                </button>
                <button disabled={page === pageInfo.lastPage} onClick={() => setPage(p => p + 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all cursor-pointer flex items-center gap-1">
                  Next <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6 max-w-3xl">
          <div className="flex justify-end">
            <button
              onClick={() => void handleRefreshBanks()}
              disabled={refreshBusy}
              className="bg-card hover:bg-muted text-foreground border-none rounded-xl px-4 py-2 text-sm font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-40"
            >
              {refreshBusy ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              Refresh Registry
            </button>
          </div>

          {banksError && <div className="text-sm text-rose-500 font-semibold">{banksError}</div>}

          <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 bg-muted/20 flex items-center gap-1.5">
              <Building className="size-4 text-primary" />
              <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Settlement Routing Nodes</h3>
            </div>
            {banksLoading ? (
              <div className="p-8 flex justify-center"><Loader2 className="size-5 animate-spin text-primary" /></div>
            ) : (
              <div className="divide-y divide-border text-sm">
                {banks.map(bank => (
                  <div key={bank.uuid} className="p-4 flex items-center justify-between hover:bg-muted/10 transition-all">
                    <div>
                      <h4 className="font-bold text-foreground font-sans">{bank.name}</h4>
                      <span className="text-sm text-muted-foreground font-mono">Routing Code: {bank.code}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${bank.is_active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                        {bank.is_active ? 'Active' : 'Inactive'}
                      </span>
                      <button
                        onClick={() => void handleBankToggle(bank)}
                        disabled={bankBusyUuid === bank.uuid}
                        className="p-1.5 hover:bg-muted text-muted-foreground rounded border border-transparent hover:border-border transition-all cursor-pointer disabled:opacity-40"
                        title={bank.is_active ? 'Deactivate' : 'Activate'}
                      >
                        {bankBusyUuid === bank.uuid ? <Loader2 className="size-4 animate-spin" /> : <Power className="size-4" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject / Abandon reason dialog */}
      {promptUuid && promptKind && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={closePrompt} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <AlertTriangle className="size-5 text-rose-500" />
              {promptKind} Withdrawal
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {promptKind === 'Reject'
                ? 'Rejecting reverses the full held amount back to the worker\'s available balance.'
                : promptKind === 'Reconcile'
                ? 'Only confirm this if you\'ve checked the PocketFi dashboard directly and verified no matching transfer went out. This marks the stuck attempt as failed and unlocks Retry.'
                : 'Abandoning gives up retrying a permanently failed payout and reverses funds back to the worker.'}
            </p>

            <form onSubmit={submitPrompt} className="space-y-4 font-sans text-sm">
              {promptKind === 'Reject' && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Reason Code</label>
                  <select
                    value={rejectReasonCode}
                    onChange={(e) => setRejectReasonCode(e.target.value as RejectionReasonCode)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  >
                    {REJECTION_REASONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </div>
              )}

              <textarea
                placeholder={promptKind === 'Reject' ? 'Additional note (optional)...' : 'Reason (required)...'}
                rows={3}
                required={promptKind !== 'Reject'}
                value={promptNote}
                onChange={(e) => setPromptNote(e.target.value)}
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

      {/* Single approve confirmation */}
      {confirmApproveUuid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setConfirmApproveUuid(null)} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <Check className="size-5 text-primary" />
              Approve Withdrawal
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              This releases the held funds to the worker's bank account via the payout provider. This cannot be undone from here.
            </p>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setConfirmApproveUuid(null)} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmApprove()}
                disabled={busyUuid === confirmApproveUuid}
                className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
              >
                {busyUuid === confirmApproveUuid && <Loader2 className="size-3.5 animate-spin" />}
                Confirm Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk approve confirmation */}
      {bulkConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => !bulkBusy && setBulkConfirmOpen(false)} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <CheckCheck className="size-5 text-primary" />
              Approve {selectedUuids.size} Withdrawal{selectedUuids.size === 1 ? '' : 's'}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Each withdrawal is approved independently — if one has already been reviewed or fails, the rest still proceed and you'll see a per-item result.
            </p>
            <div className="flex gap-2 justify-end">
              <button type="button" disabled={bulkBusy} onClick={() => setBulkConfirmOpen(false)} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer disabled:opacity-40">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleBulkApprove()}
                disabled={bulkBusy}
                className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
              >
                {bulkBusy && <Loader2 className="size-3.5 animate-spin" />}
                Confirm Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail drawer */}
      {activeUuid && (
        <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setActiveUuid(null)} />
          <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
            <div className="pointer-events-auto w-full max-w-lg bg-card shadow-2xl flex flex-col rounded-l-3xl">
              <div className="px-6 py-5 bg-muted/20 flex items-center justify-between">
                <h2 className="text-lg font-heading font-semibold text-foreground">Withdrawal Detail</h2>
                <button onClick={() => setActiveUuid(null)} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-all">
                  <X className="size-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5 text-sm">
                {drawerLoading ? (
                  <div className="flex justify-center py-16"><Loader2 className="size-6 animate-spin text-primary" /></div>
                ) : drawerError ? (
                  <div className="text-sm text-rose-500 font-semibold">{drawerError}</div>
                ) : activeDetail ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl p-3 bg-muted/20 space-y-1">
                        <span className="text-xs font-semibold text-muted-foreground uppercase">Status</span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`inline-flex text-sm font-bold px-2 py-0.5 rounded-full ${statusBadgeClasses(activeDetail.status)}`}>{STATUS_LABEL[activeDetail.status]}</span>
                          {isAutoApproved(activeDetail) && (
                            <span
                              className="inline-flex text-xs font-bold px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 dark:bg-violet-950/30 dark:text-violet-400"
                              title="Approved automatically by the auto-disburse setting, no human review"
                            >
                              Auto-approved
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="rounded-2xl p-3 bg-muted/20 space-y-1">
                        <span className="text-xs font-semibold text-muted-foreground uppercase">Net Payout</span>
                        <span className="block font-bold font-mono">{activeDetail.net_amount.formatted}</span>
                      </div>
                    </div>

                    <div className="rounded-2xl p-4 bg-muted/10 space-y-2">
                      <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Worker & Bank</h3>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div><span className="text-muted-foreground block">Worker</span><span className="font-semibold">{activeDetail.worker?.full_name ?? '—'}</span></div>
                        <div><span className="text-muted-foreground block">Standing</span><span className="font-semibold">{activeDetail.worker?.standing ?? '—'}</span></div>
                        <div><span className="text-muted-foreground block">Bank</span><span className="font-semibold">{activeDetail.bank_account?.account_name ?? '—'}</span></div>
                        <div><span className="text-muted-foreground block">Account</span><span className="font-semibold font-mono">{activeDetail.bank_account?.masked_number ?? '—'}</span></div>
                      </div>
                    </div>

                    {activeDetail.rejection_reason_code && (
                      <div className="rounded-2xl p-4 bg-muted/10 space-y-1">
                        <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Rejection</h3>
                        <p className="text-sm"><span className="font-semibold">{activeDetail.rejection_reason_code}</span>{activeDetail.rejection_note ? ` — ${activeDetail.rejection_note}` : ''}</p>
                      </div>
                    )}

                    {activeDetail.payouts && activeDetail.payouts.length > 0 && (
                      <div className="rounded-2xl bg-muted/10 overflow-hidden divide-y divide-muted/20">
                        <div className="p-3 bg-muted/20"><h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Payout Attempts</h3></div>
                        {activeDetail.payouts.map(p => (
                          <div key={p.uuid} className="p-3 space-y-2">
                            <div className="flex justify-between items-center">
                              <div><span className="font-medium block">Attempt #{p.attempt_number}</span><span className="text-xs text-muted-foreground font-mono">{p.provider_transfer_ref ?? p.failure_code ?? '—'}</span></div>
                              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{p.status}</span>
                            </div>
                            {p.raw_response && (
                              <pre className="text-xs bg-muted/40 rounded-lg p-2 overflow-x-auto font-mono text-muted-foreground">{JSON.stringify(p.raw_response, null, 2)}</pre>
                            )}
                          </div>
                        ))}
                        {(() => {
                          const latest = activeDetail.payouts.reduce((a, b) => b.attempt_number > a.attempt_number ? b : a);
                          if (activeDetail.status !== 'PROCESSING' || latest.status !== 'INITIATED') return null;
                          return (
                            <div className="p-3 bg-amber-50 dark:bg-amber-950/20 space-y-2">
                              <p className="text-xs text-amber-800 dark:text-amber-400">
                                This attempt never received a response from the provider and can't resolve on its own. If you've verified on the PocketFi dashboard that it wasn't sent, mark it as not sent to unlock a retry.
                              </p>
                              <button
                                onClick={() => openPrompt(activeDetail.uuid, 'Reconcile')}
                                className="border border-amber-300 text-amber-800 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/40 text-xs font-bold px-2.5 py-1 rounded transition-all cursor-pointer"
                              >
                                Mark as Not Sent
                              </button>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {activeDetail.status_history && activeDetail.status_history.length > 0 && (
                      <div className="rounded-2xl bg-muted/10 overflow-hidden divide-y divide-muted/20">
                        <div className="p-3 bg-muted/20"><h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Status History</h3></div>
                        {activeDetail.status_history.map((h, idx) => (
                          <div key={idx} className="p-3 flex justify-between items-center text-sm">
                            <span>{h.from ? `${h.from} → ${h.to}` : h.to}</span>
                            <span className="text-xs text-muted-foreground">{formatDateTime(h.at)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
