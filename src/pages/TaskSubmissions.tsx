import { useEffect, useState, useMemo } from 'react';
import {
  Check,
  X,
  ZoomIn,
  AlertTriangle,
  Flag,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Search,
  LayoutGrid,
  List,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowUpRight,
  Copy,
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
  { value: 'AUTO_APPROVED', label: 'Auto-Approved' },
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
    case 'PENDING_REVIEW':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/40';
    case 'APPROVED':
    case 'AUTO_APPROVED':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/40';
    case 'REJECTED':
    case 'AUTO_REJECTED':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/40';
    case 'CANCELLED':
      return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200/50 dark:border-slate-700/40';
  }
}

export default function TaskSubmissions({ onAddAuditLog }: TaskSubmissionsProps) {
  const [submissions, setSubmissions] = useState<SubmissionListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<{ currentPage: number; lastPage: number; total: number } | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 12;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchTerm, setSearchTerm] = useState('');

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
  const [copiedUuid, setCopiedUuid] = useState(false);

  const [actionType, setActionType] = useState<'reject' | 'escalate' | null>(null);
  const [reasonCode, setReasonCode] = useState<RejectionReasonCode>('PROOF_UNREADABLE');
  const [reviewNote, setReviewNote] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [aiRetryBusy, setAiRetryBusy] = useState(false);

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
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          flagged: flaggedOnly ? true : undefined,
          sla_breached: slaBreachedOnly ? true : undefined,
          page,
          per_page: perPage,
          sort: statusFilter === 'PENDING_REVIEW' ? 'submitted_at' : '-submitted_at',
        });
        if (!cancelled) {
          setSubmissions(result.data);
          setPageInfo(result.pageInfo);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = errorMessage(err);
          setError(msg);
          toast.error('Failed to load submissions', { description: msg });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, flaggedOnly, slaBreachedOnly, page, refreshKey]);

  // Load drawer details and claim lock
  useEffect(() => {
    if (!activeUuid) {
      setActiveSub(null);
      return;
    }
    let cancelled = false;
    async function loadDetail(uuid: string) {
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
          } catch {
            if (!cancelled) setClaimConflict(true);
          }
        }

        const newBlobs: Record<string, string> = {};
        for (const item of (detail.proofs ?? detail.proof_items ?? [])) {
          if (item.has_screenshot) {
            try {
              const blobUrl = await submissionApi.fetchProofBlob(uuid, item.uuid);
              newBlobs[item.uuid] = blobUrl;
            } catch {
              // blob fetch fallback handled gracefully in render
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

    void loadDetail(activeUuid);
    return () => {
      cancelled = true;
      if (activeUuid) {
        void submissionApi.release(activeUuid).catch((releaseErr: unknown) => {
          toast.error('Failed to release submission claim', { description: errorMessage(releaseErr) });
        });
      }
    };
  }, [activeUuid]);

  function closeDrawer() {
    if (activeUuid) {
      void submissionApi.release(activeUuid).catch((releaseErr: unknown) => {
        toast.error('Failed to release submission claim', { description: errorMessage(releaseErr) });
      });
    }
    setActiveUuid(null);
    setActionType(null);
    setReviewNote('');
  }

  async function handleApproveSingle() {
    if (!activeSub) return;
    setActionBusy(true);
    try {
      await submissionApi.approve(activeSub.uuid);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Approve Submission',
        details: `Approved submission ${activeSub.uuid} for task "${activeSub.task?.title ?? 'Unknown'}".`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      toast.success('Submission approved');
      closeDrawer();
      setRefreshKey((k) => k + 1);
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
        onAddAuditLog({
          id: generateAuditId(),
          action: 'AI Auto-Approved Submission',
          details: `AI auto-approved submission ${detail.uuid} for task "${detail.task?.title ?? 'Unknown'}" on retry.`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success',
        });
        toast.success('AI auto-approved on retry');
        closeDrawer();
        setRefreshKey((k) => k + 1);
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

  async function handleRejectOrEscalateSingle() {
    if (!activeSub || !actionType) return;
    setActionBusy(true);
    try {
      if (actionType === 'reject') {
        await submissionApi.reject(activeSub.uuid, {
          rejection_reason_code: reasonCode,
          review_note: reviewNote.trim() || undefined,
        });
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Reject Submission',
          details: `Rejected submission ${activeSub.uuid} (${reasonCode}).`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Warning',
        });
      } else {
        await submissionApi.escalate(activeSub.uuid, reviewNote.trim() || '');
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Escalate Submission',
          details: `Escalated submission ${activeSub.uuid}.`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Warning',
        });
      }
      toast.success(actionType === 'reject' ? 'Submission rejected' : 'Submission escalated');
      closeDrawer();
      setRefreshKey((k) => k + 1);
    } catch (err) {
      const msg = errorMessage(err);
      setDetailError(msg);
      toast.error(actionType === 'reject' ? 'Failed to reject submission' : 'Failed to escalate submission', { description: msg });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleBulkApprove() {
    if (selectedUuids.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await submissionApi.bulkReview(selectedUuids, 'approve');
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Bulk Approve Submissions',
        details: `Queued ${res.queued} submissions for bulk approval.`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      toast.success(`${res.queued} submission${res.queued === 1 ? '' : 's'} queued for approval`);
      setSelectedUuids([]);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg);
      toast.error('Bulk approve failed', { description: msg });
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkReject() {
    if (selectedUuids.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await submissionApi.bulkReview(selectedUuids, 'reject', bulkReasonCode, bulkNote.trim() || undefined);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Bulk Reject Submissions',
        details: `Queued ${res.queued} submissions for bulk rejection.`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
      toast.success(`${res.queued} submission${res.queued === 1 ? '' : 's'} queued for rejection`);
      setSelectedUuids([]);
      setIsBulkRejecting(false);
      setBulkNote('');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg);
      toast.error('Bulk reject failed', { description: msg });
    } finally {
      setBulkBusy(false);
    }
  }

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedUuids(e.target.checked ? submissions.map((s) => s.uuid) : []);
  };

  const handleSelectOne = (uuid: string, checked: boolean) => {
    setSelectedUuids((prev) => (checked ? [...prev, uuid] : prev.filter((id) => id !== uuid)));
  };

  const filteredSubmissions = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return submissions.filter((sub) => {
      return (
        (sub.task?.title ?? '').toLowerCase().includes(term) ||
        (sub.worker?.email ?? '').toLowerCase().includes(term) ||
        sub.uuid.toLowerCase().includes(term)
      );
    });
  }, [submissions, searchTerm]);

  // Metrics
  const metrics = useMemo(() => {
    const total = pageInfo?.total ?? submissions.length;
    const pending = submissions.filter((s) => s.status === 'PENDING_REVIEW').length;
    const approved = submissions.filter((s) => s.status === 'APPROVED' || s.status === 'AUTO_APPROVED').length;
    const rejected = submissions.filter((s) => s.status === 'REJECTED' || s.status === 'AUTO_REJECTED').length;
    return { total, pending, approved, rejected };
  }, [submissions, pageInfo]);

  const copyToClipboard = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedUuid(true);
    setTimeout(() => setCopiedUuid(false), 2000);
  };

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">Task Submissions Queue</h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20">
              {metrics.total} Loaded
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Review proof uploads, audit SLA deadlines, perform bulk moderation, and handle disputes.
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

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Pending Review</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.pending}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Approved</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.approved}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <XCircle className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Rejected</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 leading-tight">
              {metrics.rejected}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <ShieldAlert className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Loaded</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by submission UUID, task title, or worker email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all border-none"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-md transition-colors"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex bg-muted/40 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 overflow-x-auto max-w-full">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={`px-3 py-2 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.value ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold text-muted-foreground">
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={flaggedOnly}
                onChange={(e) => {
                  setFlaggedOnly(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-border text-primary focus:ring-primary size-4"
              />
              Flagged Only
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={slaBreachedOnly}
                onChange={(e) => {
                  setSlaBreachedOnly(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-border text-primary focus:ring-primary size-4"
              />
              SLA Breached
            </label>
          </div>
        </div>

        {/* Bulk Moderation Banner */}
        {selectedUuids.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-primary/10 border border-primary/20 rounded-2xl px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
          >
            <span className="text-xs sm:text-sm font-bold text-foreground">
              <strong className="text-primary">{selectedUuids.length}</strong> submission{selectedUuids.length > 1 ? 's' : ''} selected
            </span>
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <button
                onClick={() => void handleBulkApprove()}
                disabled={bulkBusy}
                className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 border border-emerald-500/20 cursor-pointer disabled:opacity-40"
              >
                {bulkBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                Bulk Approve
              </button>
              <button
                onClick={() => setIsBulkRejecting((v) => !v)}
                className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 border border-rose-500/20 cursor-pointer"
              >
                <X className="size-3.5" />
                Bulk Reject
              </button>
              <button
                onClick={() => setSelectedUuids([])}
                className="text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 cursor-pointer"
              >
                Deselect All
              </button>
            </div>

            {isBulkRejecting && (
              <div className="w-full bg-card rounded-xl p-3 flex flex-col sm:flex-row gap-2 border border-border/60 mt-2">
                <select
                  value={bulkReasonCode}
                  onChange={(e) => setBulkReasonCode(e.target.value as RejectionReasonCode)}
                  className="px-3 py-1.5 rounded-lg text-xs bg-muted/40 text-foreground border-none cursor-pointer"
                >
                  {REJECTION_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Review note (optional)..."
                  value={bulkNote}
                  onChange={(e) => setBulkNote(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-muted/40 text-foreground border-none"
                />
                <button
                  onClick={() => void handleBulkReject()}
                  disabled={bulkBusy}
                  className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg border-none cursor-pointer flex items-center gap-1 disabled:opacity-40"
                >
                  {bulkBusy && <Loader2 className="size-3.5 animate-spin" />}
                  Confirm Bulk Reject
                </button>
              </div>
            )}
          </motion.div>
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
          <span className="text-sm font-medium text-muted-foreground">Fetching submission queue...</span>
        </div>
      ) : viewMode === 'cards' ? (
        /* Cards View */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredSubmissions.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-card rounded-2xl border border-border/40 shadow-sm space-y-3">
                <ShieldAlert className="size-10 text-muted-foreground/40 mx-auto" />
                <div className="text-base font-semibold text-foreground">No task submissions found</div>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try adjusting search keywords or selecting a different status filter.
                </p>
              </div>
            ) : (
              filteredSubmissions.map((sub) => {
                const isSelected = selectedUuids.includes(sub.uuid);
                return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -10 }}
                    whileHover={{ y: -3 }}
                    transition={{ duration: 0.2 }}
                    key={sub.uuid}
                    className={`bg-card rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden border flex flex-col justify-between p-5 space-y-4 cursor-pointer ${
                      isSelected ? 'border-primary ring-1 ring-primary/30' : 'border-border/40'
                    }`}
                    onClick={() => setActiveUuid(sub.uuid)}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold text-primary uppercase tracking-wider block font-mono">
                            Sub #{sub.uuid.slice(0, 8)}
                          </span>
                          <h3 className="font-heading font-bold text-base text-foreground leading-snug hover:text-primary transition-colors line-clamp-1 mt-0.5">
                            {sub.task?.title ?? '—'}
                          </h3>
                        </div>

                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${statusBadgeClasses(sub.status)}`}>
                          {sub.status}
                        </span>
                      </div>

                      <div className="bg-muted/20 p-3 rounded-xl space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Earner</span>
                          <span className="font-semibold text-foreground truncate max-w-44">{sub.worker?.email ?? '—'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Submitted</span>
                          <span className="font-semibold text-foreground font-mono">
                            {sub.submitted_at ? new Date(sub.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                          </span>
                        </div>
                        {sub.is_flagged && (
                          <div className="text-[10px] font-bold text-rose-500 flex items-center gap-1">
                            <Flag className="size-3" /> Flagged for review
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border/30 flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
                      <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-muted-foreground hover:text-foreground">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => handleSelectOne(sub.uuid, e.target.checked)}
                          className="rounded border-border text-primary focus:ring-primary size-4"
                        />
                        <span>Select</span>
                      </label>

                      <button
                        onClick={() => setActiveUuid(sub.uuid)}
                        className="bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition-all border-none cursor-pointer flex items-center gap-1"
                      >
                        Audit Proof
                        <ArrowUpRight className="size-3" />
                      </button>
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
            <table className="w-full text-left border-collapse min-w-[750px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4 w-10">
                    <input
                      type="checkbox"
                      checked={selectedUuids.length === submissions.length && submissions.length > 0}
                      onChange={handleSelectAll}
                      className="rounded border-border text-primary focus:ring-primary size-4 cursor-pointer"
                    />
                  </th>
                  <th className="p-4">Submission ID</th>
                  <th className="p-4">Task Campaign</th>
                  <th className="p-4">Worker Email</th>
                  <th className="p-4 text-center">Submitted At</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-muted-foreground">
                      No task submissions found matching current filters.
                    </td>
                  </tr>
                ) : (
                  filteredSubmissions.map((sub) => {
                    const isSelected = selectedUuids.includes(sub.uuid);
                    return (
                      <tr
                        key={sub.uuid}
                        className={`hover:bg-muted/30 transition-all cursor-pointer ${isSelected ? 'bg-primary/5' : ''}`}
                        onClick={() => setActiveUuid(sub.uuid)}
                      >
                        <td className="p-4" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => handleSelectOne(sub.uuid, e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary size-4 cursor-pointer"
                          />
                        </td>
                        <td className="p-4 font-mono font-bold text-muted-foreground">#{sub.uuid.slice(0, 8)}</td>
                        <td className="p-4 font-bold text-foreground">{sub.task?.title ?? '—'}</td>
                        <td className="p-4 text-muted-foreground">{sub.worker?.email ?? '—'}</td>
                        <td className="p-4 text-center font-mono text-muted-foreground">
                          {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString() : '—'}
                        </td>
                        <td className="p-4 text-center">
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(sub.status)}`}>
                            {sub.status}
                          </span>
                        </td>
                        <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setActiveUuid(sub.uuid)}
                            className="bg-card hover:bg-muted text-foreground font-bold rounded-lg text-xs px-2.5 py-1.5 border border-border/50 shadow-xs cursor-pointer inline-flex items-center gap-1"
                          >
                            Audit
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
      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl p-4 shadow-sm border border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <span className="text-muted-foreground text-center sm:text-left">
            Showing Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> —{' '}
            <strong className="text-foreground">{pageInfo.total}</strong> total submissions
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

      {/* Slide-Out Moderation Audit Drawer */}
      <AnimatePresence>
        {activeUuid && (
          <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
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
                      <ShieldAlert className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-heading font-bold text-foreground truncate">
                        Audit Task Submission Proof
                      </h2>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                        <span className="truncate">Submission #{activeUuid}</span>
                        <button
                          onClick={() => copyToClipboard(activeUuid)}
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

                {/* Drawer Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
                  {detailLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                      <Loader2 className="size-8 animate-spin text-primary" />
                      <span className="text-sm font-medium text-muted-foreground">Fetching submission details...</span>
                    </div>
                  ) : detailError ? (
                    <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl text-sm font-semibold">{detailError}</div>
                  ) : activeSub ? (
                    <div className="space-y-5">
                      {claimConflict && (
                        <div className="bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 p-3 rounded-2xl text-xs font-semibold flex items-center gap-2 border border-amber-200">
                          <AlertTriangle className="size-4 shrink-0" />
                          Another admin is currently reviewing this submission.
                        </div>
                      )}

                      {/* Task Info & Earner Card */}
                      <div className="rounded-2xl p-4 sm:p-5 bg-card border border-border/40 shadow-xs space-y-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[10px] font-bold text-primary uppercase tracking-wider block font-mono">
                              {activeSub.task?.type ?? activeSub.task?.uuid ?? ''}
                            </span>
                            <h3 className="font-heading font-bold text-base text-foreground mt-0.5">{activeSub.task?.title ?? '—'}</h3>
                          </div>
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${statusBadgeClasses(activeSub.status)}`}>
                            {activeSub.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm pt-2 border-t border-border/30">
                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Earner Email</span>
                            <span className="font-semibold text-foreground mt-0.5 block truncate">{activeSub.worker?.email ?? '—'}</span>
                          </div>
                          <div className="bg-muted/20 p-2.5 rounded-xl">
                            <span className="text-muted-foreground text-xs block">Submitted At</span>
                            <span className="font-semibold text-foreground mt-0.5 block">
                              {activeSub.submitted_at ? new Date(activeSub.submitted_at).toLocaleString() : '—'}
                            </span>
                          </div>
                          {activeSub.reward_posted && (
                            <div className="bg-muted/20 p-2.5 rounded-xl">
                              <span className="text-muted-foreground text-xs block">Reward Posted</span>
                              <span className="font-semibold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                                {activeSub.reward_posted.formatted}
                              </span>
                            </div>
                          )}
                          {activeSub.status !== 'PENDING_REVIEW' && (
                            <div className="bg-muted/20 p-2.5 rounded-xl">
                              <span className="text-muted-foreground text-xs block">Reviewed By</span>
                              <span className="font-semibold text-foreground mt-0.5 block truncate">
                                {activeSub.status === 'AUTO_APPROVED'
                                  ? 'AI Auto-Approval Engine'
                                  : activeSub.status === 'AUTO_REJECTED' && activeSub.ai_verdict
                                    ? 'AI Auto-Rejection Engine'
                                    : (activeSub.reviewer?.name ?? '—')}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* AI Approval Verdict Card */}
                      {activeSub.ai_verdict && (
                        <div className="rounded-2xl p-4 sm:p-5 bg-card border border-border/40 shadow-xs space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                              <Bot className="size-3.5" /> AI Approval Verdict
                            </h4>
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
                          <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
                            <div className="bg-muted/20 p-2.5 rounded-xl">
                              <span className="text-muted-foreground text-xs block">Confidence</span>
                              <span className="font-semibold font-mono text-foreground mt-0.5 block">
                                {activeSub.ai_verdict.confidence !== null ? `${activeSub.ai_verdict.confidence}%` : '—'}
                              </span>
                            </div>
                            <div className="bg-muted/20 p-2.5 rounded-xl">
                              <span className="text-muted-foreground text-xs block">Provider</span>
                              <span className="font-semibold text-foreground mt-0.5 block capitalize">{activeSub.ai_verdict.provider ?? '—'}</span>
                            </div>
                          </div>
                          {activeSub.ai_verdict.reasoning && (
                            <div className="bg-muted/10 p-3 rounded-xl text-xs border border-border/20">
                              <span className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Reasoning</span>
                              <p className="text-muted-foreground">{activeSub.ai_verdict.reasoning}</p>
                            </div>
                          )}
                          {activeSub.status === 'PENDING_REVIEW' && (
                            <button
                              onClick={() => void handleRetryAi()}
                              disabled={aiRetryBusy}
                              className="w-full bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-400 text-xs font-bold py-2 rounded-xl border border-violet-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                            >
                              {aiRetryBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                              Retry AI Reasoning
                            </button>
                          )}
                        </div>
                      )}

                      {/* Proof Items Display */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Submitted Proof Items</h4>
                        <div className="space-y-3">
                          {(activeSub.proofs ?? []).map((item) => (
                            <div key={item.uuid} className="rounded-2xl p-4 bg-muted/20 border border-border/30 space-y-2">
                              <span className="text-xs font-bold text-foreground block">{item.text_value ?? item.url_value ?? item.uuid}</span>

                              {item.has_screenshot ? (
                                proofBlobs[item.uuid] ? (
                                  <div className="relative rounded-xl overflow-hidden bg-slate-950 max-h-80 flex items-center justify-center p-2">
                                    <img
                                      src={proofBlobs[item.uuid]}
                                      alt={item.text_value ?? item.uuid}
                                      className="max-h-72 object-contain rounded-lg cursor-pointer"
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
                                  <div className="p-4 bg-muted/40 rounded-xl text-xs text-muted-foreground text-center">
                                    Proof file preview unavailable.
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
                      </div>

                      {/* Action Inputs Form */}
                      {actionType && (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="rounded-2xl p-4 sm:p-5 bg-card border border-rose-500/30 shadow-sm space-y-3"
                        >
                          <h4 className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                            {actionType === 'reject' ? 'Rejection Justification' : 'Escalate Dispute'}
                          </h4>

                          {actionType === 'reject' && (
                            <div>
                              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Reason Code</label>
                              <select
                                value={reasonCode}
                                onChange={(e) => setReasonCode(e.target.value as RejectionReasonCode)}
                                className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground border-none cursor-pointer"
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
                            <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
                              Reviewer Note (Optional)
                            </label>
                            <textarea
                              rows={2}
                              placeholder="Internal review note..."
                              value={reviewNote}
                              onChange={(e) => setReviewNote(e.target.value)}
                              className="w-full p-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground border-none resize-none"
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
                              onClick={() => void handleRejectOrEscalateSingle()}
                              className="flex-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold py-2 rounded-xl border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                            >
                              {actionBusy && <Loader2 className="size-3.5 animate-spin" />}
                              Submit
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  ) : null}
                </div>

                {/* Drawer Footer Actions */}
                {activeSub && activeSub.status === 'PENDING_REVIEW' && !actionType && (
                  <div className="px-5 sm:px-6 py-4 bg-muted/30 border-t border-border/30 flex gap-3">
                    <button
                      onClick={() => void handleApproveSingle()}
                      disabled={actionBusy}
                      className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-center py-2.5 text-xs sm:text-sm font-bold rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none disabled:opacity-40"
                    >
                      {actionBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                      Approve Proof
                    </button>

                    <button
                      onClick={() => setActionType('reject')}
                      className="flex-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-center py-2.5 text-xs sm:text-sm font-bold rounded-xl border border-rose-500/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <X className="size-4" />
                      Reject Proof
                    </button>
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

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
