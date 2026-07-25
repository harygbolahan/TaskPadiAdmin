import { useEffect, useState } from 'react';
import {
  Check,
  X,
  RefreshCw,
  Image as ImageIcon,
  Link as LinkIcon,
  ZoomIn,
  AlertTriangle,
  Flag,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import {
  submissionApi,
  type SubmissionListItem,
  type SubmissionDetail,
  type SubmissionStatus,
  type RejectionReasonCode,
} from '../lib/api/submission';

interface TaskSubmissionsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

const STATUS_TABS: { value: SubmissionStatus | 'ALL'; label: string }[] = [
  { value: 'PENDING_REVIEW', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'AUTO_REJECTED', label: 'Auto-Rejected' },
  { value: 'ALL', label: 'All' },
];

const REJECTION_REASONS: { value: RejectionReasonCode; label: string }[] = [
  { value: 'PROOF_UNREADABLE', label: 'Proof unreadable' },
  { value: 'ACTION_NOT_PERFORMED', label: 'Action not performed' },
  { value: 'WRONG_ACCOUNT', label: 'Wrong account' },
  { value: 'DUPLICATE_PROOF', label: 'Duplicate proof' },
  { value: 'OTHER', label: 'Other' },
];

function statusBadgeClasses(status: SubmissionStatus): string {
  switch (status) {
    case 'PENDING_REVIEW': return 'bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-950/20';
    case 'APPROVED': return 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20';
    case 'REJECTED': return 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20';
    case 'AUTO_REJECTED': return 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20';
    case 'CANCELLED': return 'bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800';
  }
}

export default function TaskSubmissions({ onAddAuditLog }: TaskSubmissionsProps) {
  const [submissions, setSubmissions] = useState<SubmissionListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<{ currentPage: number; lastPage: number; total: number } | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 20;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState<SubmissionStatus | 'ALL'>('PENDING_REVIEW');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [slaBreachedOnly, setSlaBreachedOnly] = useState(false);
  const [selectedUuids, setSelectedUuids] = useState<string[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  // Detail drawer
  const [activeUuid, setActiveUuid] = useState<string | null>(null);
  const [activeSub, setActiveSub] = useState<SubmissionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [claimConflict, setClaimConflict] = useState(false);
  const [proofBlobs, setProofBlobs] = useState<Record<string, string>>({});
  const [zoomProof, setZoomProof] = useState<string | null>(null);

  const [actionType, setActionType] = useState<'reject' | 'escalate' | null>(null);
  const [reasonCode, setReasonCode] = useState<RejectionReasonCode>('PROOF_UNREADABLE');
  const [reviewNote, setReviewNote] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  // Bulk moderation
  const [isBulkRejecting, setIsBulkRejecting] = useState(false);
  const [bulkReasonCode, setBulkReasonCode] = useState<RejectionReasonCode>('PROOF_UNREADABLE');
  const [bulkNote, setBulkNote] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await submissionApi.list({
          status: statusFilter,
          flagged_only: flaggedOnly || undefined,
          sla_breached_only: slaBreachedOnly || undefined,
          page,
          per_page: perPage,
          sort: '-submitted_at',
        });
        if (!cancelled) {
          setSubmissions(result.data);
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
  }, [statusFilter, flaggedOnly, slaBreachedOnly, page, refreshKey]);

  // Open detail drawer: fetch full submission, claim it if pending review.
  // (The whole drawer is gated by `activeUuid` in the JSX below, so there is
  // no need to reset activeSub/claimConflict/proofBlobs here — they simply
  // never render once activeUuid goes back to null.)
  useEffect(() => {
    if (!activeUuid) return;
    let cancelled = false;
    async function load(uuid: string) {
      setDetailLoading(true);
      setDetailError('');
      setClaimConflict(false);
      try {
        const detail = await submissionApi.show(uuid);
        if (cancelled) return;
        setActiveSub(detail);

        if (detail.status === 'PENDING_REVIEW') {
          try {
            await submissionApi.claim(uuid);
          } catch (err) {
            if (!cancelled && err instanceof ApiError && err.status === 409) {
              setClaimConflict(true);
            }
          }
        }
      } catch (err) {
        if (!cancelled) setDetailError(errorMessage(err));
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    }
    void load(activeUuid);
    return () => { cancelled = true; };
  }, [activeUuid]);

  // Load screenshot proof blobs for the active submission.
  useEffect(() => {
    if (!activeSub?.proofs) return;
    let cancelled = false;
    const urls: string[] = [];
    async function loadProofs() {
      for (const proof of activeSub!.proofs!) {
        if (!proof.has_screenshot) continue;
        try {
          const url = await submissionApi.fetchProofBlob(activeSub!.uuid, proof.uuid);
          if (cancelled) { URL.revokeObjectURL(url); continue; }
          urls.push(url);
          setProofBlobs(prev => ({ ...prev, [proof.uuid]: url }));
        } catch {
          // proof preview failure is non-fatal
        }
      }
    }
    void loadProofs();
    return () => {
      cancelled = true;
      urls.forEach(u => URL.revokeObjectURL(u));
    };
  }, [activeSub]);

  function closeDrawer() {
    setActiveUuid(null);
    setActionType(null);
    setReviewNote('');
  }

  function refreshRow(updated: SubmissionDetail) {
    setSubmissions(prev => prev.map(s => s.uuid === updated.uuid ? { ...s, status: updated.status } : s));
    // approve/reject don't reload the `proofs` relation (only show() does),
    // so keep whatever was already fetched instead of letting it disappear.
    setActiveSub(prev => prev ? { ...prev, ...updated, proofs: updated.proofs ?? prev.proofs } : updated);
  }

  async function handleApprove() {
    if (!activeSub) return;
    setActionBusy(true);
    setDetailError('');
    try {
      const updated = await submissionApi.approve(activeSub.uuid);
      refreshRow(updated);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Approve Submission',
        details: `Approved task submission ${activeSub.uuid} from worker ${activeSub.worker?.name ?? 'unknown'}.`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
      setRefreshKey(k => k + 1);
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleReject() {
    if (!activeSub) return;
    setActionBusy(true);
    setDetailError('');
    try {
      const updated = await submissionApi.reject(activeSub.uuid, reasonCode, reviewNote.trim() || undefined);
      refreshRow(updated);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Reject Submission',
        details: `Rejected task submission ${activeSub.uuid} from worker ${activeSub.worker?.name ?? 'unknown'}. Reason: ${reasonCode}${reviewNote ? ` — ${reviewNote}` : ''}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
      setActionType(null);
      setReviewNote('');
      setRefreshKey(k => k + 1);
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleEscalate() {
    if (!activeSub || !reviewNote.trim()) return;
    setActionBusy(true);
    setDetailError('');
    try {
      await submissionApi.escalate(activeSub.uuid, reviewNote.trim());
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Escalate Submission',
        details: `Escalated task submission ${activeSub.uuid} to the risk team. Reason: ${reviewNote}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
      setActionType(null);
      setReviewNote('');
      setActionMessage('Escalated to the risk team.');
      setTimeout(() => setActionMessage(''), 3000);
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRevoke() {
    if (!activeSub) return;
    setActionBusy(true);
    setDetailError('');
    try {
      await submissionApi.revoke(activeSub.uuid);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Revoke Submission Reward',
        details: `Revoked the posted reward for submission ${activeSub.uuid} (fraud reversal).`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
      setRefreshKey(k => k + 1);
      closeDrawer();
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  }

  function toggleSelectAll(checked: boolean) {
    setSelectedUuids(checked ? submissions.map(s => s.uuid) : []);
  }

  function toggleSelect(uuid: string, checked: boolean) {
    setSelectedUuids(prev => checked ? [...prev, uuid] : prev.filter(id => id !== uuid));
  }

  async function handleBulkApprove() {
    if (selectedUuids.length === 0) return;
    setBulkBusy(true);
    try {
      const result = await submissionApi.bulkReview(selectedUuids, 'approve');
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Bulk Approve Submissions',
        details: `Queued ${result.queued} submissions for bulk approval: ${selectedUuids.join(', ')}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
      setActionMessage(`Queued ${result.queued} submissions for approval — they'll clear shortly.`);
      setSelectedUuids([]);
      setRefreshKey(k => k + 1);
    } catch (err) {
      setActionMessage(errorMessage(err));
    } finally {
      setBulkBusy(false);
      setTimeout(() => setActionMessage(''), 4000);
    }
  }

  async function handleBulkRejectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedUuids.length === 0) return;
    setBulkBusy(true);
    try {
      const result = await submissionApi.bulkReview(selectedUuids, 'reject', bulkReasonCode, bulkNote.trim() || undefined);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Bulk Reject Submissions',
        details: `Queued ${result.queued} submissions for bulk rejection. Reason: ${bulkReasonCode}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
      setActionMessage(`Queued ${result.queued} submissions for rejection.`);
      setSelectedUuids([]);
      setBulkNote('');
      setIsBulkRejecting(false);
      setRefreshKey(k => k + 1);
    } catch (err) {
      setActionMessage(errorMessage(err));
    } finally {
      setBulkBusy(false);
      setTimeout(() => setActionMessage(''), 4000);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Manual Verification Queue</h1>
          <p className="text-sm text-muted-foreground">Audit proof screenshots, match target criteria, and approve payouts for completed tasks.</p>
        </div>
      </div>

      {actionMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3 text-sm font-semibold">
          {actionMessage}
        </div>
      )}

      {/* Filters */}
      <div className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold overflow-x-auto max-w-full">
            {STATUS_TABS.map(tab => (
              <button
                key={tab.value}
                onClick={() => { setStatusFilter(tab.value); setPage(1); setSelectedUuids([]); }}
                className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap border-none cursor-pointer ${
                  statusFilter === tab.value
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={flaggedOnly} onChange={(e) => { setFlaggedOnly(e.target.checked); setPage(1); }} className="rounded border-none bg-muted text-primary focus:ring-primary size-4" />
            Flagged only
          </label>
          <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={slaBreachedOnly} onChange={(e) => { setSlaBreachedOnly(e.target.checked); setPage(1); }} className="rounded border-none bg-muted text-primary focus:ring-primary size-4" />
            SLA breached only
          </label>
        </div>

        {selectedUuids.length > 0 && statusFilter === 'PENDING_REVIEW' && (
          <div className="bg-secondary/40 border border-secondary text-secondary-foreground rounded-xl px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 animate-fade-in">
            <span className="text-sm font-semibold">
              {selectedUuids.length} submissions selected for bulk moderation
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => void handleBulkApprove()}
                disabled={bulkBusy}
                className="bg-primary hover:bg-primary/80 text-primary-foreground rounded px-3 py-1.5 text-sm font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40 border-none"
              >
                <Check className="size-3.5" />
                Approve All
              </button>
              <button
                onClick={() => setIsBulkRejecting(true)}
                disabled={bulkBusy}
                className="bg-card border-none text-rose-600 hover:bg-rose-50 rounded px-3 py-1.5 text-sm font-semibold transition-all flex items-center gap-1 dark:hover:bg-rose-950/20 cursor-pointer disabled:opacity-40"
              >
                <X className="size-3.5" />
                Bulk Reject
              </button>
            </div>
          </div>
        )}

        {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}
      </div>

      {/* Main Queue Table */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4 w-10">
                  <input
                    type="checkbox"
                    disabled={statusFilter !== 'PENDING_REVIEW'}
                    checked={selectedUuids.length === submissions.length && submissions.length > 0}
                    onChange={(e) => toggleSelectAll(e.target.checked)}
                    className="rounded border-none bg-muted text-primary focus:ring-primary size-4 disabled:opacity-30"
                  />
                </th>
                <th className="p-4">Submission ID</th>
                <th className="p-4">Worker</th>
                <th className="p-4">Task</th>
                <th className="p-4">Submitted</th>
                <th className="p-4 text-center">Flags</th>
                <th className="p-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : submissions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">
                    Verification queue clear for this filter.
                  </td>
                </tr>
              ) : (
                submissions.map(sub => (
                  <tr
                    key={sub.uuid}
                    className="hover:bg-muted/30 group transition-all cursor-pointer"
                    onClick={() => setActiveUuid(sub.uuid)}
                  >
                    <td className="p-4" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        disabled={statusFilter !== 'PENDING_REVIEW'}
                        checked={selectedUuids.includes(sub.uuid)}
                        onChange={(e) => toggleSelect(sub.uuid, e.target.checked)}
                        className="rounded border-none bg-muted text-primary focus:ring-primary size-4 disabled:opacity-30"
                      />
                    </td>
                    <td className="p-4 text-sm font-mono font-semibold text-muted-foreground">
                      {sub.uuid.slice(0, 8)}
                    </td>
                    <td className="p-4">
                      <span className="font-semibold text-sm text-foreground block">{sub.worker?.name ?? '—'}</span>
                      <span className="text-xs text-muted-foreground font-mono">{sub.worker?.uuid.slice(0, 8)}</span>
                    </td>
                    <td className="p-4 text-sm text-foreground font-medium">
                      <div className="max-w-[220px] truncate" title={sub.task?.title}>{sub.task?.title ?? '—'}</div>
                    </td>
                    <td className="p-4 text-sm text-muted-foreground">
                      {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString() : '—'}
                    </td>
                    <td className="p-4 text-center">
                      {sub.flags.length > 0 ? (
                        <span title={sub.flags.map(f => f.rule_code).join(', ')} className="inline-flex items-center gap-1 text-xs font-bold px-1.5 py-0.5 rounded-sm bg-rose-500/10 text-rose-600 border border-rose-500/20">
                          <Flag className="size-3" />
                          {sub.flags.length}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/30 text-sm font-medium">-</span>
                      )}
                    </td>
                    <td className="p-4 text-center">
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadgeClasses(sub.status)}`}>
                        {sub.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl shadow-sm px-5 py-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> submissions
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

      {/* Detail / Moderation Drawer */}
      {activeUuid && (
        <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={closeDrawer} />

            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <div className="pointer-events-auto w-full max-w-3xl transform transition-all duration-300 ease-in-out bg-card shadow-2xl flex flex-col justify-between rounded-l-3xl">

                <div className="px-6 py-5 bg-muted/20 flex items-center justify-between">
                  <div>
                    <span className="text-sm text-muted-foreground font-mono block">MODERATION WORKSTATION</span>
                    <h2 className="text-base font-heading font-semibold text-foreground">Review Submission {activeUuid.slice(0, 8)}</h2>
                  </div>
                  <button onClick={closeDrawer} className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-muted transition-all border-none">
                    <X className="size-5" />
                  </button>
                </div>

                {detailLoading ? (
                  <div className="flex-1 flex items-center justify-center py-20">
                    <Loader2 className="size-6 animate-spin text-primary" />
                  </div>
                ) : detailError ? (
                  <div className="p-6 text-sm text-rose-500 font-semibold">{detailError}</div>
                ) : activeSub && (
                  <>
                    <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6 divide-y md:divide-y-0 md:divide-x divide-border">
                      <div className="space-y-4 pr-0 md:pr-4">
                        <div className="border-b border-border/60 pb-3">
                          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Task</h3>
                          <h4 className="font-heading font-bold text-base text-foreground mt-2">{activeSub.task?.title}</h4>
                        </div>

                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-muted-foreground uppercase">Worker</span>
                          <div className="text-sm text-foreground font-semibold">{activeSub.worker?.name}</div>
                          <div className="text-xs text-muted-foreground font-mono">{activeSub.worker?.uuid}</div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div>
                            <span className="text-xs font-semibold text-muted-foreground uppercase block">Attempt</span>
                            <span className="text-foreground font-mono">#{activeSub.attempt_number}</span>
                          </div>
                          <div>
                            <span className="text-xs font-semibold text-muted-foreground uppercase block">Submitted</span>
                            <span className="text-foreground">{activeSub.submitted_at ? new Date(activeSub.submitted_at).toLocaleString() : '—'}</span>
                          </div>
                          <div>
                            <span className="text-xs font-semibold text-muted-foreground uppercase block">Review SLA</span>
                            <span className="text-foreground">{activeSub.review_sla_at ? new Date(activeSub.review_sla_at).toLocaleString() : '—'}</span>
                          </div>
                          {activeSub.reward_posted && (
                            <div>
                              <span className="text-xs font-semibold text-muted-foreground uppercase block">Reward Posted</span>
                              <span className="text-foreground font-mono font-bold">{activeSub.reward_posted.formatted}</span>
                            </div>
                          )}
                        </div>

                        {activeSub.flags.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-border/60">
                            <span className="text-xs font-semibold text-muted-foreground uppercase block">Reviewer Flags</span>
                            {activeSub.flags.map((f, idx) => (
                              <div key={idx} className="p-2.5 flex items-start gap-2 bg-rose-500/5 border border-rose-500/20 rounded-xl text-sm">
                                <ShieldAlert className="size-4 text-rose-500 shrink-0 mt-0.5" />
                                <span className="font-semibold text-rose-600">{f.rule_code}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {claimConflict && (
                          <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 rounded-xl text-sm font-semibold text-amber-800 dark:text-amber-400 flex items-center gap-2">
                            <AlertTriangle className="size-4 shrink-0" />
                            Already claimed by another reviewer — view only.
                          </div>
                        )}
                      </div>

                      <div className="space-y-4 pl-0 md:pl-6 pt-6 md:pt-0">
                        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border/60 pb-3">Submitted Evidence</h3>

                        <div className="space-y-4 text-sm">
                          {(activeSub.proofs ?? []).length === 0 && (
                            <span className="text-sm text-muted-foreground">No proof items on this submission.</span>
                          )}
                          {(activeSub.proofs ?? []).map(proof => (
                            <div key={proof.uuid} className="bg-muted/10 border-none rounded-xl p-3 space-y-1.5">
                              <span className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1">
                                {proof.kind === 'SCREENSHOT' && <ImageIcon className="size-3" />}
                                {proof.kind === 'URL' && <LinkIcon className="size-3" />}
                                {proof.kind}
                              </span>
                              {proof.kind === 'TEXT' && (
                                <p className="text-sm text-foreground">{proof.text_value}</p>
                              )}
                              {proof.kind === 'URL' && (
                                <a href={proof.url_value ?? '#'} target="_blank" rel="noreferrer" className="text-primary hover:underline font-mono text-sm block truncate">
                                  {proof.url_value}
                                </a>
                              )}
                              {proof.kind === 'SCREENSHOT' && (
                                proofBlobs[proof.uuid] ? (
                                  <div
                                    onClick={() => setZoomProof(proofBlobs[proof.uuid])}
                                    className="relative border-none rounded-xl overflow-hidden h-48 bg-slate-900 flex items-center justify-center cursor-zoom-in group"
                                  >
                                    <img src={proofBlobs[proof.uuid]} alt="" className="max-h-full max-w-full object-contain" />
                                    <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-sm gap-1">
                                      <ZoomIn className="size-3.5" />
                                      Zoom
                                    </div>
                                  </div>
                                ) : (
                                  <div className="h-24 flex items-center justify-center text-muted-foreground">
                                    <Loader2 className="size-4 animate-spin" />
                                  </div>
                                )
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {detailError && (
                      <div className="px-6 py-3 text-sm text-rose-500 font-semibold border-t border-border/60">{detailError}</div>
                    )}

                    {actionType && (
                      <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 space-y-3 animate-slide-up">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-foreground">
                            {actionType === 'reject' ? 'Rejection Reason' : 'Escalate to Risk Team'}
                          </h4>
                          <button type="button" onClick={() => { setActionType(null); setReviewNote(''); }} className="text-sm text-muted-foreground hover:text-foreground font-semibold border-none bg-transparent cursor-pointer">
                            Cancel
                          </button>
                        </div>
                        {actionType === 'reject' && (
                          <select
                            value={reasonCode}
                            onChange={(e) => setReasonCode(e.target.value as RejectionReasonCode)}
                            className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                          >
                            {REJECTION_REASONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                          </select>
                        )}
                        <textarea
                          placeholder={actionType === 'reject' ? 'Optional note for the worker…' : 'Reason for escalating to the risk team…'}
                          rows={2.5}
                          value={reviewNote}
                          onChange={(e) => setReviewNote(e.target.value)}
                          className="w-full border-none p-2.5 rounded text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                        />
                        <div className="flex justify-end">
                          <button
                            onClick={() => void (actionType === 'reject' ? handleReject() : handleEscalate())}
                            disabled={actionBusy || (actionType === 'escalate' && !reviewNote.trim())}
                            className={`text-sm font-bold px-4 py-2 rounded-xl text-white disabled:opacity-40 border-none cursor-pointer flex items-center gap-1.5 ${
                              actionType === 'reject' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-amber-500 hover:bg-amber-600'
                            }`}
                          >
                            {actionBusy && <Loader2 className="size-3.5 animate-spin" />}
                            Submit {actionType === 'reject' ? 'Rejection' : 'Escalation'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="px-6 py-5 bg-muted/20 flex gap-3">
                      {activeSub.status === 'PENDING_REVIEW' && !actionType && !claimConflict ? (
                        <>
                          <button
                            onClick={() => void handleApprove()}
                            disabled={actionBusy}
                            className="flex-1 bg-primary hover:bg-primary/80 text-primary-foreground text-center py-2 text-sm font-bold rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 border-none"
                          >
                            {actionBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                            Approve & Credit
                          </button>
                          <button
                            onClick={() => setActionType('reject')}
                            disabled={actionBusy}
                            className="flex-1 bg-card hover:bg-rose-50 border-none hover:border-rose-200 text-rose-600 text-center py-2 text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 dark:hover:bg-rose-950/20 cursor-pointer disabled:opacity-40"
                          >
                            <X className="size-4" />
                            Reject Proof
                          </button>
                          <button
                            onClick={() => setActionType('escalate')}
                            disabled={actionBusy}
                            className="flex-1 bg-card hover:bg-amber-50 border-none hover:border-amber-200 text-amber-600 text-center py-2 text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 dark:hover:bg-amber-950/20 cursor-pointer disabled:opacity-40"
                          >
                            <RefreshCw className="size-4" />
                            Escalate
                          </button>
                        </>
                      ) : activeSub.status === 'APPROVED' && !actionType ? (
                        <div className="w-full flex items-center justify-between gap-3">
                          <span className="text-sm font-bold uppercase text-emerald-500">Approved</span>
                          <button
                            onClick={() => void handleRevoke()}
                            disabled={actionBusy}
                            className="bg-card border-none hover:bg-rose-50 text-rose-600 text-sm font-semibold px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 dark:hover:bg-rose-950/20 cursor-pointer disabled:opacity-40"
                          >
                            {actionBusy && <Loader2 className="size-3.5 animate-spin" />}
                            Revoke Reward (Fraud)
                          </button>
                        </div>
                      ) : (
                        !actionType && (
                          <div className="w-full flex justify-between items-center text-sm">
                            <span className="text-muted-foreground font-medium">Moderation finalized:</span>
                            <span className={`font-bold uppercase ${statusBadgeClasses(activeSub.status)} px-2 py-0.5 rounded`}>
                              {activeSub.status}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Rejection Reason overlay */}
      {isBulkRejecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsBulkRejecting(false)} />

          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <AlertTriangle className="size-5 text-rose-500" />
              Bulk Rejection Reason
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              This reason will apply to all {selectedUuids.length} selected submissions. Rejection runs as a queued job — results land shortly, not instantly.
            </p>

            <form onSubmit={(e) => void handleBulkRejectSubmit(e)} className="space-y-4 font-sans">
              <select
                value={bulkReasonCode}
                onChange={(e) => setBulkReasonCode(e.target.value as RejectionReasonCode)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
              >
                {REJECTION_REASONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
              <textarea
                placeholder="Optional note for the workers…"
                rows={4}
                value={bulkNote}
                onChange={(e) => setBulkNote(e.target.value)}
                className="w-full border-none p-3 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60"
              />

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setIsBulkRejecting(false)}
                  className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bulkBusy}
                  className="bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all disabled:opacity-40 flex items-center gap-1.5 border-none cursor-pointer"
                >
                  {bulkBusy && <Loader2 className="size-3.5 animate-spin" />}
                  Reject Submissions
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Screenshot lightbox zoom */}
      {zoomProof && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4" onClick={() => setZoomProof(null)}>
          <div className="relative max-w-5xl max-h-[90vh] bg-transparent overflow-hidden rounded-xl flex items-center justify-center">
            <img src={zoomProof} alt="Evidence Zoomed" className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl border border-slate-800" />
            <button
              onClick={() => setZoomProof(null)}
              className="absolute top-4 right-4 bg-slate-900/60 hover:bg-slate-900/90 text-white p-2 rounded-full border border-slate-700 transition-all cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
