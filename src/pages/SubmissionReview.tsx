import { useEffect, useState } from 'react';
import {
  Check,
  X,
  RefreshCw,
  Image as ImageIcon,
  Link as LinkIcon,
  ZoomIn,
  CheckCircle2,
  AlertTriangle,
  ClipboardList,
  ShieldCheck,
  ShieldAlert,
  Loader2
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import {
  submissionApi,
  type SubmissionListItem,
  type SubmissionDetail,
  type RejectionReasonCode,
} from '../lib/api/submission';

interface SubmissionReviewProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

const REJECTION_REASONS: { value: RejectionReasonCode; label: string }[] = [
  { value: 'PROOF_UNREADABLE', label: 'Proof unreadable' },
  { value: 'ACTION_NOT_PERFORMED', label: 'Action not performed' },
  { value: 'WRONG_ACCOUNT', label: 'Wrong account' },
  { value: 'DUPLICATE_PROOF', label: 'Duplicate proof' },
  { value: 'OTHER', label: 'Other' },
];

export default function SubmissionReview({ onAddAuditLog }: SubmissionReviewProps) {
  const [queue, setQueue] = useState<SubmissionListItem[]>([]);
  const [queueLoading, setQueueLoading] = useState(true);
  const [queueError, setQueueError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [activeIndex, setActiveIndex] = useState(0);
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
  const [successMsg, setSuccessMsg] = useState('');

  const activeUuid = queue[activeIndex]?.uuid ?? null;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setQueueLoading(true);
      setQueueError('');
      try {
        const result = await submissionApi.list({ status: 'PENDING_REVIEW', per_page: 50, sort: 'submitted_at' });
        if (!cancelled) {
          setQueue(result.data);
          setActiveIndex(0);
        }
      } catch (err) {
        if (!cancelled) setQueueError(errorMessage(err));
      } finally {
        if (!cancelled) setQueueLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  // activeUuid is only null when the queue itself is empty, which renders an
  // entirely different empty-state branch below — so there is nothing to
  // reset here for a still-truthy queue.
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
        try {
          await submissionApi.claim(uuid);
        } catch (err) {
          if (!cancelled && err instanceof ApiError && err.status === 409) {
            setClaimConflict(true);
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

  function advance() {
    setActionType(null);
    setReviewNote('');
    setQueue(prev => prev.filter(s => s.uuid !== activeUuid));
    setActiveIndex(idx => Math.min(idx, Math.max(0, queue.length - 2)));
  }

  async function handleApprove() {
    if (!activeSub) return;
    setActionBusy(true);
    setDetailError('');
    try {
      await submissionApi.approve(activeSub.uuid);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Approve Submission',
        details: `Approved task submission ${activeSub.uuid} from worker ${activeSub.worker?.name ?? 'unknown'}.`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
      setSuccessMsg(`Submission ${activeSub.uuid.slice(0, 8)} APPROVED successfully.`);
      advance();
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setActionBusy(false);
      setTimeout(() => setSuccessMsg(''), 3000);
    }
  }

  async function handleReject() {
    if (!activeSub || !reviewNote.trim()) return;
    setActionBusy(true);
    setDetailError('');
    try {
      await submissionApi.reject(activeSub.uuid, reasonCode, reviewNote.trim());
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Reject Submission',
        details: `Rejected task submission ${activeSub.uuid} from worker ${activeSub.worker?.name ?? 'unknown'}. Reason: ${reasonCode} — ${reviewNote}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
      setSuccessMsg(`Submission ${activeSub.uuid.slice(0, 8)} REJECTED.`);
      advance();
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setActionBusy(false);
      setTimeout(() => setSuccessMsg(''), 3000);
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
      setSuccessMsg(`Escalated ${activeSub.uuid.slice(0, 8)} to the risk team.`);
      advance();
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setActionBusy(false);
      setTimeout(() => setSuccessMsg(''), 3000);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Interactive Submission Audit Station</h1>
          <p className="text-sm text-muted-foreground">Perform step-by-step human verification, inspect image/text proofs, and moderate payouts.</p>
        </div>
        <div className="bg-secondary text-primary border-none text-sm rounded-xl px-3 py-1.5 font-medium flex items-center gap-1.5">
          <ClipboardList className="size-3.5" />
          <span>Queue Count: <strong>{queue.length} pending reviews</strong></span>
        </div>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3 text-sm font-semibold animate-fade-in flex items-center gap-1.5">
          <CheckCircle2 className="size-4 text-emerald-600" />
          {successMsg}
        </div>
      )}

      {queueError && <div className="text-sm text-rose-500 font-semibold">{queueError}</div>}

      {queueLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="size-6 animate-spin text-primary" /></div>
      ) : queue.length === 0 ? (
        <div className="bg-card rounded-2xl p-12 text-center shadow-sm max-w-xl mx-auto space-y-3">
          <ShieldCheck className="size-12 text-emerald-500 mx-auto" />
          <h3 className="font-heading font-semibold text-foreground">Verification Queue Clear</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            All worker submissions have been moderated. Check back later!
          </p>
          <button onClick={() => setRefreshKey(k => k + 1)} className="text-sm font-semibold text-primary hover:underline border-none bg-transparent cursor-pointer">
            Refresh queue
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* Queue selector list sidebar */}
          <div className="lg:col-span-4 bg-card rounded-2xl shadow-sm overflow-hidden h-[600px] flex flex-col">
            <div className="p-4 bg-muted/20">
              <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Verification Queue</h3>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-border">
              {queue.map((sub, idx) => (
                <div
                  key={sub.uuid}
                  onClick={() => { setActiveIndex(idx); setActionType(null); setReviewNote(''); }}
                  className={`p-4 cursor-pointer hover:bg-muted/30 transition-all text-sm space-y-2 ${
                    activeIndex === idx ? 'bg-secondary/40 border-l-4 border-primary' : ''
                  }`}
                >
                  <div className="flex justify-between font-mono">
                    <span className="font-semibold text-muted-foreground">{sub.uuid.slice(0, 8)}</span>
                    <span className="text-muted-foreground">{sub.submitted_at ? new Date(sub.submitted_at).toLocaleTimeString() : ''}</span>
                  </div>
                  <div>
                    <span className="font-bold text-foreground block truncate">{sub.task?.title}</span>
                    <span className="text-muted-foreground block truncate">Worker: {sub.worker?.name}</span>
                  </div>
                  {sub.flags.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600">
                      <ShieldAlert className="size-3" /> {sub.flags.length} flag{sub.flags.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Verification Workspace */}
          <div className="lg:col-span-8 bg-card rounded-2xl shadow-sm flex flex-col overflow-hidden h-[600px] justify-between">
            <div className="px-6 py-4 bg-muted/20 flex items-center justify-between">
              <div>
                <span className="text-sm text-muted-foreground font-mono">VERIFICATION TERMINAL</span>
                <h3 className="text-sm font-heading font-bold text-foreground mt-0.5">{activeSub?.task?.title ?? '—'}</h3>
              </div>
              <span className="bg-primary/10 text-primary border border-primary/20 text-xs font-bold px-2 py-0.5 rounded uppercase">
                Active Audit
              </span>
            </div>

            {detailLoading ? (
              <div className="flex-1 flex items-center justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>
            ) : detailError ? (
              <div className="flex-1 flex items-center justify-center text-sm text-rose-500 font-semibold p-6">{detailError}</div>
            ) : activeSub && (
              <>
                <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6 divide-y md:divide-y-0 md:divide-x divide-border">
                  {/* Left: submission details */}
                  <div className="space-y-4 pr-0 md:pr-4">
                    <div>
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Attempt</span>
                      <span className="text-sm font-mono text-foreground">#{activeSub.attempt_number}</span>
                    </div>

                    <div>
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Review SLA</span>
                      <span className="text-sm text-foreground">{activeSub.review_sla_at ? new Date(activeSub.review_sla_at).toLocaleString() : '—'}</span>
                    </div>

                    {activeSub.flags.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Reviewer Flags</span>
                        <div className="border-none rounded-xl bg-card p-3 text-sm text-muted-foreground space-y-1">
                          {activeSub.flags.map((f, idx) => (
                            <div key={idx} className="flex items-start gap-1.5">
                              <ShieldAlert className="size-3.5 text-rose-500 shrink-0 mt-0.5" />
                              <span className="font-semibold text-rose-600">{f.rule_code}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {claimConflict && (
                      <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 rounded-xl text-sm font-semibold text-amber-800 dark:text-amber-400 flex items-center gap-2">
                        <AlertTriangle className="size-4 shrink-0" />
                        Already claimed by another reviewer — view only.
                      </div>
                    )}
                  </div>

                  {/* Right: proof */}
                  <div className="space-y-4 pl-0 md:pl-6 pt-6 md:pt-0">
                    <div className="flex justify-between items-center border-b border-border/50 pb-2">
                      <span className="font-semibold text-sm text-foreground">{activeSub.worker?.name}</span>
                      <span className="text-sm text-muted-foreground font-mono">{activeSub.worker?.uuid.slice(0, 8)}</span>
                    </div>

                    <div className="space-y-3 text-sm">
                      {(activeSub.proofs ?? []).length === 0 && (
                        <span className="text-sm text-muted-foreground">No proof items on this submission.</span>
                      )}
                      {(activeSub.proofs ?? []).map(proof => (
                        <div key={proof.uuid} className="space-y-1">
                          <span className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1">
                            {proof.kind === 'SCREENSHOT' && <ImageIcon className="size-3" />}
                            {proof.kind === 'URL' && <LinkIcon className="size-3" />}
                            {proof.kind}
                          </span>
                          {proof.kind === 'TEXT' && <p className="text-sm text-foreground">{proof.text_value}</p>}
                          {proof.kind === 'URL' && (
                            <a href={proof.url_value ?? '#'} target="_blank" rel="noreferrer" className="text-primary hover:underline font-mono text-sm block truncate">
                              {proof.url_value}
                            </a>
                          )}
                          {proof.kind === 'SCREENSHOT' && (
                            proofBlobs[proof.uuid] ? (
                              <div
                                onClick={() => setZoomProof(proofBlobs[proof.uuid])}
                                className="relative border-none rounded-xl overflow-hidden h-40 bg-slate-900 flex items-center justify-center cursor-zoom-in"
                              >
                                <img src={proofBlobs[proof.uuid]} alt="" className="max-h-full max-w-full object-contain" />
                                <div className="absolute inset-0 bg-slate-950/40 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-white text-sm gap-1">
                                  <ZoomIn className="size-3.5" />
                                  Zoom Proof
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

                {/* Action form */}
                {actionType && (
                  <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 space-y-3 animate-slide-up">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-foreground">
                        {actionType === 'reject' ? 'Provide Rejection Reason' : 'Escalate to Risk Team'}
                      </h4>
                      <button onClick={() => { setActionType(null); setReviewNote(''); }} className="text-sm text-muted-foreground hover:text-foreground border-none bg-transparent cursor-pointer">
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
                      placeholder={actionType === 'reject' ? 'e.g. Screenshot uploaded is blank...' : 'Reason for escalating to the risk team...'}
                      rows={2}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      className="w-full border-none p-2.5 rounded text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                    />
                    <div className="flex justify-end">
                      <button
                        onClick={() => void (actionType === 'reject' ? handleReject() : handleEscalate())}
                        disabled={actionBusy || !reviewNote.trim()}
                        className={`text-sm font-bold px-4 py-2 rounded-xl text-white disabled:opacity-40 border-none cursor-pointer flex items-center gap-1.5 ${
                          actionType === 'reject' ? 'bg-rose-600' : 'bg-amber-500'
                        }`}
                      >
                        {actionBusy && <Loader2 className="size-3.5 animate-spin" />}
                        Submit
                      </button>
                    </div>
                  </div>
                )}

                {/* Footer actions */}
                <div className="px-6 py-4 bg-muted/20 flex gap-3">
                  {!actionType && !claimConflict && (
                    <>
                      <button
                        onClick={() => void handleApprove()}
                        disabled={actionBusy}
                        className="flex-1 bg-primary hover:bg-primary/80 text-primary-foreground text-center py-2.5 text-sm font-bold rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 border-none"
                      >
                        {actionBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                        Approve Submission
                      </button>
                      <button
                        onClick={() => setActionType('reject')}
                        disabled={actionBusy}
                        className="flex-1 bg-card hover:bg-rose-50 border-none text-rose-600 text-center py-2.5 text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 dark:hover:bg-rose-950/20 cursor-pointer disabled:opacity-40"
                      >
                        <X className="size-4" />
                        Reject Claim
                      </button>
                      <button
                        onClick={() => setActionType('escalate')}
                        disabled={actionBusy}
                        className="flex-1 bg-card hover:bg-amber-50 border-none text-amber-600 text-center py-2.5 text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 dark:hover:bg-amber-950/20 cursor-pointer disabled:opacity-40"
                      >
                        <RefreshCw className="size-4" />
                        Escalate
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Lightbox zoom */}
      {zoomProof && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4" onClick={() => setZoomProof(null)}>
          <div className="relative max-w-5xl max-h-[90vh]">
            <img src={zoomProof} alt="" className="max-w-full max-h-[90vh] object-contain rounded-xl border border-slate-800" />
            <button onClick={() => setZoomProof(null)} className="absolute top-4 right-4 bg-slate-900/60 p-2 rounded-full text-white border border-slate-700">
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
