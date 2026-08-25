import { useEffect, useState } from 'react';
import {
  Check,
  X,
  RefreshCw,
  ZoomIn,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Zap,
  RotateCcw,
  Bot,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { toast } from '../lib/ToastManager';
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
  const [proofBlobs, setProofBlobs] = useState<Record<string, string>>({});

  const [zoomProof, setZoomProof] = useState<string | null>(null);
  const [actionType, setActionType] = useState<'reject' | 'escalate' | null>(null);
  const [reasonCode, setReasonCode] = useState<RejectionReasonCode>('PROOF_UNREADABLE');
  const [reviewNote, setReviewNote] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [aiRetryBusy, setAiRetryBusy] = useState(false);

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
        if (!cancelled) {
          const msg = errorMessage(err);
          setQueueError(msg);
          toast.error('Failed to load review queue', { description: msg });
        }
      } finally {
        if (!cancelled) setQueueLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (!activeUuid) return;
    let cancelled = false;
    async function load(uuid: string) {
      setDetailLoading(true);
      setDetailError('');
      try {
        const detail = await submissionApi.show(uuid);
        if (cancelled) return;
        setActiveSub(detail);

        try {
          await submissionApi.claim(uuid);
        } catch (claimErr) {
          if (!cancelled) {
            const msg = errorMessage(claimErr);
            toast.warning('Could not claim this submission', {
              description: `${msg} You may be viewing data another admin is also reviewing.`,
            });
          }
        }

        const newBlobs: Record<string, string> = {};
        for (const item of detail.proofs ?? []) {
          if (item.kind === 'SCREENSHOT') {
            try {
              const blobUrl = await submissionApi.fetchProofBlob(uuid, item.uuid);
              newBlobs[item.uuid] = blobUrl;
            } catch {
              // fallback handling: UI already shows a "preview unavailable" placeholder for this proof
            }
          }
        }
        if (!cancelled) setProofBlobs(newBlobs);
      } catch (err) {
        if (!cancelled) {
          const msg = errorMessage(err);
          setDetailError(msg);
          toast.error('Failed to load submission details', { description: msg });
        }
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    }

    void load(activeUuid);
    return () => {
      cancelled = true;
      void submissionApi.release(activeUuid).catch((releaseErr: unknown) => {
        // Best-effort cleanup; surface it since a stuck claim silently blocks other admins from reviewing this submission.
        toast.error('Failed to release submission claim', { description: errorMessage(releaseErr) });
      });
    };
  }, [activeUuid]);

  function advanceQueue(approved: boolean, detailsStr: string, successTitle: string) {
    onAddAuditLog({
      id: generateAuditId(),
      action: approved ? 'Approve Submission' : 'Reject/Escalate Submission',
      details: detailsStr,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: approved ? 'Success' : 'Warning',
    });

    toast.success(successTitle);

    const remaining = queue.filter((_, idx) => idx !== activeIndex);
    setQueue(remaining);
    setActionType(null);
    setReviewNote('');

    if (activeIndex >= remaining.length) {
      setActiveIndex(Math.max(0, remaining.length - 1));
    }
  }

  async function handleApprove() {
    if (!activeSub) return;
    setActionBusy(true);
    try {
      await submissionApi.approve(activeSub.uuid);
      advanceQueue(true, `Approved submission ${activeSub.uuid} for task "${activeSub.task?.title ?? 'Unknown'}".`, 'Submission approved');
    } catch (err) {
      const msg = errorMessage(err);
      setDetailError(msg);
      toast.error('Failed to approve submission', { description: msg });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRetryAi() {
    if (!activeSub) return;
    setAiRetryBusy(true);
    try {
      const detail = await submissionApi.reevaluateAi(activeSub.uuid);
      if (detail.status !== 'PENDING_REVIEW') {
        // The AI was confident enough this time to auto-approve — same outcome as a manual approve.
        advanceQueue(true, `AI auto-approved submission ${detail.uuid} for task "${detail.task?.title ?? 'Unknown'}" on retry.`, 'AI auto-approved on retry');
        return;
      }
      setActiveSub(detail);
      toast.success('AI re-evaluated the submission');
    } catch (err) {
      toast.error('Failed to re-run AI reasoning', { description: errorMessage(err) });
    } finally {
      setAiRetryBusy(false);
    }
  }

  async function handleRejectOrEscalate() {
    if (!activeSub || !actionType) return;
    setActionBusy(true);
    try {
      if (actionType === 'reject') {
        await submissionApi.reject(activeSub.uuid, {
          rejection_reason_code: reasonCode,
          review_note: reviewNote.trim() || undefined,
        });
        advanceQueue(false, `Rejected submission ${activeSub.uuid} (${reasonCode}).`, 'Submission rejected');
      } else {
        await submissionApi.escalate(activeSub.uuid, reviewNote.trim() || '');
        advanceQueue(false, `Escalated submission ${activeSub.uuid}.`, 'Submission escalated');
      }
    } catch (err) {
      const msg = errorMessage(err);
      setDetailError(msg);
      toast.error(actionType === 'reject' ? 'Failed to reject submission' : 'Failed to escalate submission', { description: msg });
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">Fast-Track Submission Review</h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <Zap className="size-3 text-primary" /> {queue.length} In Queue
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Rapid sequential review console for pending task proof submissions.
          </p>
        </div>

        <button
          onClick={() => setRefreshKey((k) => k + 1)}
          className="bg-card hover:bg-muted text-foreground text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl border border-border/50 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <RefreshCw className="size-4" /> Refresh Queue
        </button>
      </div>

      {/* KPI Metric Telemetry */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ClipboardList className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Remaining Queue</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {queue.length}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Flame className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Active Queue Index</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">
              {queue.length > 0 ? activeIndex + 1 : 0} / {queue.length}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md col-span-2 lg:col-span-1">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Moderation Speed</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              Fast-Track
            </span>
          </div>
        </div>
      </div>

      {/* Main Review Console */}
      {queueLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Loading review queue...</span>
        </div>
      ) : queueError ? (
        <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl text-sm font-semibold">{queueError}</div>
      ) : queue.length === 0 ? (
        <div className="bg-card rounded-2xl p-12 text-center border border-border/40 shadow-sm space-y-4 max-w-md mx-auto">
          <CheckCircle2 className="size-12 text-emerald-500 mx-auto" />
          <h3 className="text-lg font-heading font-bold text-foreground">All Catch Up!</h3>
          <p className="text-xs text-muted-foreground">
            No pending submissions remaining in the review queue. Excellent work!
          </p>
          <button
            onClick={() => setRefreshKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 px-4 py-2.5 rounded-xl transition-all cursor-pointer border-none"
          >
            <RotateCcw className="size-4" /> Check For New Queue
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Proof & Inspection Card (7 cols) */}
          <div className="lg:col-span-7 bg-card rounded-2xl p-5 shadow-sm border border-border/40 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider">
                Submitted Proof Inspection
              </h3>

              {/* Queue Controls */}
              <div className="flex items-center gap-2">
                <button
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  className="p-1.5 rounded-lg bg-muted/60 text-foreground hover:bg-muted disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-xs font-mono text-muted-foreground font-bold">
                  {activeIndex + 1} of {queue.length}
                </span>
                <button
                  disabled={activeIndex >= queue.length - 1}
                  onClick={() => setActiveIndex((i) => Math.min(queue.length - 1, i + 1))}
                  className="p-1.5 rounded-lg bg-muted/60 text-foreground hover:bg-muted disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>

            {detailLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <Loader2 className="size-8 animate-spin text-primary" />
                <span className="text-xs text-muted-foreground">Loading proof files...</span>
              </div>
            ) : detailError ? (
              <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl text-xs font-semibold">{detailError}</div>
            ) : activeSub ? (
              <div className="space-y-4">
                {(activeSub.proofs ?? []).map((item) => (
                  <div key={item.uuid} className="rounded-2xl p-4 bg-muted/20 border border-border/30 space-y-2">
                    <span className="text-xs font-bold text-foreground block">{item.text_value ?? item.url_value ?? item.uuid}</span>

                    {item.has_screenshot ? (
                      proofBlobs[item.uuid] ? (
                        <div className="relative rounded-xl overflow-hidden bg-slate-950 min-h-[260px] max-h-[460px] flex items-center justify-center p-2">
                          <img
                            src={proofBlobs[item.uuid]}
                            alt={item.text_value ?? item.uuid}
                            className="max-h-[440px] max-w-full object-contain rounded-lg cursor-pointer"
                            onClick={() => setZoomProof(proofBlobs[item.uuid])}
                          />
                          <button
                            onClick={() => setZoomProof(proofBlobs[item.uuid])}
                            className="absolute top-2 right-2 bg-slate-950/70 p-1.5 rounded-lg text-white hover:bg-slate-950 transition-colors"
                            title="Zoom image"
                          >
                            <ZoomIn className="size-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="p-6 bg-muted/40 rounded-xl text-xs text-muted-foreground text-center">
                          Proof image preview unavailable.
                        </div>
                      )
                    ) : item.kind === 'URL' || item.kind === 'TEXT' ? (
                      <div className="p-3 bg-card rounded-xl text-xs font-mono break-all text-foreground border border-border/30">
                        {item.url_value ?? item.text_value}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {/* Right Column: Task Metadata & Moderation Actions (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            {activeSub && (
              <>
                <div className="bg-card rounded-2xl p-5 shadow-sm border border-border/40 space-y-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-primary uppercase tracking-wider block font-mono">
                      {activeSub.task?.type ?? ''}
                    </span>
                    <h2 className="font-heading font-bold text-base text-foreground leading-snug">{activeSub.task?.title ?? '—'}</h2>
                    <span className="text-xs text-muted-foreground font-mono block">Submission #{activeSub.uuid.slice(0, 8)}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-muted/20 p-3 rounded-xl text-xs">
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Earner Email</span>
                      <span className="font-bold text-foreground truncate block mt-0.5">{activeSub.worker?.email ?? activeSub.worker?.name ?? '—'}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Reward</span>
                      <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400 block mt-0.5">
                        {activeSub.task?.reward_amount?.formatted ?? activeSub.reward_posted?.formatted ?? '—'}
                      </span>
                    </div>
                  </div>

                  {activeSub.task?.instructions && (
                    <div className="bg-muted/10 p-3 rounded-xl text-xs space-y-1 border border-border/20">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase">Instructions</span>
                      <p className="text-muted-foreground line-clamp-3">{activeSub.task?.instructions}</p>
                    </div>
                  )}
                </div>

                {/* AI Verdict Card */}
                {activeSub.ai_verdict && (
                  <div className="bg-card rounded-2xl p-5 shadow-sm border border-border/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                        <Bot className="size-3.5" /> AI Approval Verdict
                      </h3>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full border ${
                          activeSub.ai_verdict.verdict === 'approve'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                            : activeSub.ai_verdict.verdict === 'reject'
                              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                        }`}
                      >
                        {activeSub.ai_verdict.verdict}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 bg-muted/20 p-3 rounded-xl text-xs">
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Confidence</span>
                        <span className="font-bold font-mono text-foreground block mt-0.5">
                          {activeSub.ai_verdict.confidence !== null ? `${activeSub.ai_verdict.confidence}%` : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Provider</span>
                        <span className="font-bold text-foreground block mt-0.5 capitalize">{activeSub.ai_verdict.provider ?? '—'}</span>
                      </div>
                    </div>
                    {activeSub.ai_verdict.reasoning && (
                      <div className="bg-muted/10 p-3 rounded-xl text-xs space-y-1 border border-border/20">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">Reasoning</span>
                        <p className="text-muted-foreground">{activeSub.ai_verdict.reasoning}</p>
                      </div>
                    )}
                    <button
                      onClick={() => void handleRetryAi()}
                      disabled={aiRetryBusy}
                      className="w-full bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-400 text-xs font-bold py-2 rounded-xl border border-violet-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                    >
                      {aiRetryBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                      Retry AI Reasoning
                    </button>
                  </div>
                )}

                {/* Moderation Actions Card */}
                <div className="bg-card rounded-2xl p-5 shadow-sm border border-border/40 space-y-4">
                  <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider">
                    Moderation Decision
                  </h3>

                  {actionType ? (
                    <div className="space-y-3 bg-muted/20 p-4 rounded-2xl border border-border/30">
                      {actionType === 'reject' && (
                        <div>
                          <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Rejection Reason</label>
                          <select
                            value={reasonCode}
                            onChange={(e) => setReasonCode(e.target.value as RejectionReasonCode)}
                            className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground border-none cursor-pointer"
                          >
                            {REJECTION_REASONS.map((r) => (
                              <option key={r.value} value={r.value}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Review Note</label>
                        <textarea
                          rows={2}
                          placeholder="Note for audit log..."
                          value={reviewNote}
                          onChange={(e) => setReviewNote(e.target.value)}
                          className="w-full p-2.5 rounded-xl text-xs sm:text-sm bg-card text-foreground border-none resize-none"
                        />
                      </div>

                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setActionType(null)}
                          className="flex-1 bg-muted text-foreground text-xs font-bold py-2 rounded-xl border-none cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleRejectOrEscalate()}
                          className="flex-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold py-2 rounded-xl border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                        >
                          {actionBusy && <Loader2 className="size-3.5 animate-spin" />}
                          Confirm
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        onClick={() => void handleApprove()}
                        disabled={actionBusy}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-3 px-4 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center justify-center gap-2 text-xs sm:text-sm disabled:opacity-40"
                      >
                        {actionBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                        Approve & Next
                      </button>

                      <button
                        onClick={() => setActionType('reject')}
                        className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold py-3 px-4 rounded-xl border border-rose-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 text-xs sm:text-sm"
                      >
                        <X className="size-4" />
                        Reject & Next
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Image Zoom Modal */}
      <AnimatePresence>
        {zoomProof && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
              onClick={() => setZoomProof(null)}
            />

            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative max-w-4xl max-h-[90vh] z-10 p-2 bg-card rounded-2xl border border-border/40 shadow-2xl overflow-hidden flex items-center justify-center"
            >
              <img src={zoomProof} alt="Proof Full Screen" className="max-h-[85vh] max-w-full object-contain rounded-xl" />
              <button
                onClick={() => setZoomProof(null)}
                className="absolute top-4 right-4 bg-slate-950/80 text-white p-2 rounded-full hover:bg-slate-950 transition-colors cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
