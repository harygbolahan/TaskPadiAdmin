import { useEffect, useState, useMemo } from 'react';
import {
  Search,
  Check,
  X,
  FileText,
  ExternalLink,
  Shield,
  LayoutGrid,
  List,
  Loader2,
  RotateCcw,
  CheckCircle2,
  Clock,
  XCircle,
  Copy,
  ArrowUpRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { kycApi, type KycSubmission, type KycStatus } from '../lib/api/kyc';
import { ApiError } from '../lib/apiClient';

interface WorkerVerificationProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

export default function WorkerVerification({ onAddAuditLog }: WorkerVerificationProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | KycStatus>('PENDING');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [requests, setRequests] = useState<KycSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedRequest, setSelectedRequest] = useState<KycSubmission | null>(null);
  const [documentUrl, setDocumentUrl] = useState<string | null>(null);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [copiedUuid, setCopiedUuid] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await kycApi.list({ status: statusFilter === 'All' ? undefined : statusFilter });
        if (!cancelled) setRequests(result.data);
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
  }, [statusFilter]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!selectedRequest) {
        setDocumentUrl(null);
        return;
      }
      setDocumentLoading(true);
      try {
        const url = await kycApi.fetchDocumentBlob(selectedRequest.uuid);
        if (!cancelled) setDocumentUrl(url);
      } catch {
        if (!cancelled) setDocumentUrl(null);
      } finally {
        if (!cancelled) setDocumentLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedRequest]);

  const handleApprove = async (req: KycSubmission) => {
    setActionBusy(true);
    try {
      await kycApi.approve(req.uuid);
      setRequests((prev) => prev.filter((r) => r.uuid !== req.uuid));
      setSelectedRequest(null);
      setShowRejectForm(false);
      setRejectReason('');

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Approve KYC Verification',
        details: `Approved identity KYC verification for ${req.worker.username ?? req.worker.email} (${req.worker.uuid}).`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async (req: KycSubmission) => {
    if (!rejectReason.trim()) return;
    setActionBusy(true);
    try {
      await kycApi.reject(req.uuid, rejectReason.trim());
      setRequests((prev) => prev.filter((r) => r.uuid !== req.uuid));
      setSelectedRequest(null);
      setShowRejectForm(false);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Reject KYC Verification',
        details: `Rejected KYC request for ${req.worker.username ?? req.worker.email}. Reason: ${rejectReason.trim()}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
      setRejectReason('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const filteredRequests = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return requests.filter((req) => {
      return (
        (req.worker.username ?? '').toLowerCase().includes(term) ||
        req.worker.email.toLowerCase().includes(term) ||
        req.uuid.toLowerCase().includes(term) ||
        req.id_type.toLowerCase().includes(term)
      );
    });
  }, [requests, searchTerm]);

  // Calculated KPI stats
  const metrics = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.status === 'PENDING').length;
    const approved = requests.filter((r) => r.status === 'APPROVED').length;
    const rejected = requests.filter((r) => r.status === 'REJECTED').length;
    return { total, pending, approved, rejected };
  }, [requests]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedUuid(true);
    setTimeout(() => setCopiedUuid(false), 2000);
  };

  const statusBadgeClasses = (status: KycStatus) => {
    switch (status) {
      case 'PENDING':
        return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/40';
      case 'APPROVED':
        return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/40';
      case 'REJECTED':
        return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/40';
    }
  };

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Worker Identity Verification (KYC)
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20">
              {metrics.total} Loaded
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Review government ID documents, audit submitted worker verifications, and manage approvals.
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

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Pending Audit</span>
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
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Approved KYC</span>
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
            <Shield className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Loaded</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by worker name, email, or KYC ticket ID..."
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
            {(['PENDING', 'APPROVED', 'REJECTED', 'All'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3.5 py-2 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === status
                    ? 'bg-card text-foreground shadow-xs font-bold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {status === 'All' ? 'All Requests' : status.charAt(0) + status.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          {(searchTerm || statusFilter !== 'PENDING') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('PENDING');
              }}
              className="text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 px-3 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 shrink-0 border-none cursor-pointer"
            >
              <RotateCcw className="size-3.5" /> Reset
            </button>
          )}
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
          <span className="text-sm font-medium text-muted-foreground">Fetching KYC submissions...</span>
        </div>
      ) : viewMode === 'cards' ? (
        /* Cards View */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredRequests.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-card rounded-2xl border border-border/40 shadow-sm space-y-3">
                <Shield className="size-10 text-muted-foreground/40 mx-auto" />
                <div className="text-base font-semibold text-foreground">No verification requests found</div>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try clearing your search query or selecting a different status filter.
                </p>
              </div>
            ) : (
              filteredRequests.map((req) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.2 }}
                  key={req.uuid}
                  className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col justify-between cursor-pointer border border-border/40 p-5 space-y-4"
                  onClick={() => setSelectedRequest(req)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-heading font-bold text-sm sm:text-base text-foreground leading-snug hover:text-primary transition-colors truncate">
                        {req.worker.username ? `@${req.worker.username}` : req.worker.email}
                      </h3>
                      <span className="text-xs text-muted-foreground block font-mono truncate">{req.worker.email}</span>
                    </div>
                    <span className="font-mono text-[10px] font-bold bg-muted text-muted-foreground px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                      #{req.uuid.slice(0, 8)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-muted/20 p-3 rounded-xl text-xs">
                    <div>
                      <span className="text-[10px] block uppercase font-semibold text-muted-foreground">ID Type</span>
                      <span className="font-bold text-foreground flex items-center gap-1 mt-0.5 truncate">
                        <FileText className="size-3 text-muted-foreground shrink-0" />
                        {req.id_type}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] block uppercase font-semibold text-muted-foreground">Submitted</span>
                      <span className="font-semibold text-foreground block mt-0.5 truncate">
                        {req.submitted_at ? new Date(req.submitted_at).toLocaleDateString() : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-border/30" onClick={(e) => e.stopPropagation()}>
                    <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(req.status)}`}>
                      <span
                        className={`size-1.5 rounded-full ${
                          req.status === 'PENDING' ? 'bg-amber-500' : req.status === 'APPROVED' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      {req.status.charAt(0) + req.status.slice(1).toLowerCase()}
                    </span>

                    <button
                      onClick={() => setSelectedRequest(req)}
                      className="bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition-all border-none cursor-pointer flex items-center gap-1"
                    >
                      Audit KYC
                      <ArrowUpRight className="size-3" />
                    </button>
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
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">KYC Ticket ID</th>
                  <th className="p-4">Earner Profile</th>
                  <th className="p-4">Document Type</th>
                  <th className="p-4">Submitted Date</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-muted-foreground">
                      No verification requests found matching current filters.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => (
                    <tr
                      key={req.uuid}
                      className="hover:bg-muted/30 transition-all cursor-pointer"
                      onClick={() => setSelectedRequest(req)}
                    >
                      <td className="p-4 font-mono font-bold text-muted-foreground">#{req.uuid.slice(0, 8)}</td>
                      <td className="p-4">
                        <div>
                          <span className="font-bold text-foreground block">
                            {req.worker.username ? `@${req.worker.username}` : req.worker.email}
                          </span>
                          <span className="text-xs text-muted-foreground font-mono">{req.worker.email}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                          <FileText className="size-3.5 text-muted-foreground" />
                          {req.id_type}
                        </span>
                      </td>
                      <td className="p-4 text-muted-foreground font-mono">
                        {req.submitted_at ? new Date(req.submitted_at).toLocaleString() : '—'}
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(req.status)}`}>
                          {req.status.charAt(0) + req.status.slice(1).toLowerCase()}
                        </span>
                      </td>
                      <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setSelectedRequest(req)}
                          className="bg-card hover:bg-muted text-foreground font-bold rounded-lg text-xs px-2.5 py-1.5 border border-border/50 shadow-xs cursor-pointer inline-flex items-center gap-1"
                        >
                          Audit KYC
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Slide-Out Details Drawer */}
      <AnimatePresence>
        {selectedRequest && (
          <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => {
                setSelectedRequest(null);
                setShowRejectForm(false);
              }}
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
                      <Shield className="size-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-heading font-bold text-foreground truncate">
                        Audit Worker Identity KYC Request
                      </h2>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                        <span className="truncate">Ticket #{selectedRequest.uuid}</span>
                        <button
                          onClick={() => copyToClipboard(selectedRequest.uuid)}
                          className="hover:text-foreground p-0.5 rounded cursor-pointer transition-colors"
                          title="Copy UUID"
                        >
                          {copiedUuid ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedRequest(null);
                      setShowRejectForm(false);
                    }}
                    className="p-2 text-muted-foreground hover:text-foreground rounded-xl hover:bg-muted transition-all border-none shrink-0 cursor-pointer"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {/* Drawer Scrollable Content */}
                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
                  {/* Earner Information Card */}
                  <div className="rounded-2xl p-4 sm:p-5 bg-muted/20 space-y-3 border border-border/30">
                    <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider">
                      Earner Identity Profile
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                      <div className="bg-card p-3 rounded-xl border border-border/30">
                        <span className="text-muted-foreground text-xs block">Username</span>
                        <span className="font-bold text-foreground mt-0.5 block">
                          {selectedRequest.worker.username ? `@${selectedRequest.worker.username}` : '—'}
                        </span>
                      </div>

                      <div className="bg-card p-3 rounded-xl border border-border/30">
                        <span className="text-muted-foreground text-xs block">Email Address</span>
                        <span className="font-semibold text-foreground mt-0.5 block truncate">
                          {selectedRequest.worker.email}
                        </span>
                      </div>

                      <div className="bg-card p-3 rounded-xl border border-border/30">
                        <span className="text-muted-foreground text-xs block">ID Type & Number</span>
                        <span className="font-bold font-mono text-primary mt-0.5 block">
                          {selectedRequest.id_type} — {selectedRequest.id_number}
                        </span>
                      </div>

                      <div className="bg-card p-3 rounded-xl border border-border/30">
                        <span className="text-muted-foreground text-xs block">Submission Time</span>
                        <span className="font-semibold text-foreground mt-0.5 block">
                          {selectedRequest.submitted_at ? new Date(selectedRequest.submitted_at).toLocaleString() : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Submitted Document Preview Container */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider">
                        Submitted Document Photo
                      </h3>
                      {documentUrl && (
                        <a
                          href={documentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                        >
                          Open Full Screen <ExternalLink className="size-3" />
                        </a>
                      )}
                    </div>

                    <div className="relative rounded-2xl overflow-hidden bg-slate-950 min-h-[280px] max-h-[460px] flex items-center justify-center border border-border/40 shadow-inner p-3">
                      {documentLoading ? (
                        <div className="flex flex-col items-center gap-2 text-white/70">
                          <Loader2 className="size-8 animate-spin" />
                          <span className="text-xs">Fetching document image...</span>
                        </div>
                      ) : documentUrl ? (
                        <img
                          src={documentUrl}
                          alt="Submitted Identity Document"
                          className="max-h-[420px] max-w-full object-contain rounded-lg"
                        />
                      ) : (
                        <span className="text-xs text-white/60 text-center px-4">
                          Document preview unavailable or in non-image format.
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Rejection Reason Display */}
                  {selectedRequest.rejection_reason && (
                    <div className="bg-rose-50 dark:bg-rose-950/20 p-4 rounded-2xl text-xs sm:text-sm space-y-1 border border-rose-200 dark:border-rose-800/40">
                      <span className="font-bold text-rose-600 dark:text-rose-400 block uppercase text-xs">Rejection Note</span>
                      <p className="text-foreground">{selectedRequest.rejection_reason}</p>
                    </div>
                  )}

                  {/* Rejection Input Form */}
                  {showRejectForm && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-2xl p-4 sm:p-5 bg-card border border-rose-500/30 shadow-sm space-y-3"
                    >
                      <h4 className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                        Rejection Justification
                      </h4>
                      <textarea
                        placeholder="Provide details (e.g. Document image is blurry, name mismatch, or expired ID)..."
                        rows={3}
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        className="w-full p-3 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-rose-500/45 border-none resize-none"
                      />
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setShowRejectForm(false);
                            setRejectReason('');
                          }}
                          className="bg-muted hover:bg-muted/80 text-foreground text-xs font-bold px-3.5 py-2 rounded-xl transition-all border-none cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={!rejectReason.trim() || actionBusy}
                          onClick={() => void handleReject(selectedRequest)}
                          className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-all border-none cursor-pointer flex items-center gap-1.5"
                        >
                          {actionBusy && <Loader2 className="size-3.5 animate-spin" />}
                          Confirm Rejection
                        </button>
                      </div>
                    </motion.div>
                  )}
                </div>

                {/* Drawer Footer Actions */}
                <div className="px-5 sm:px-6 py-4 bg-muted/30 border-t border-border/30 flex gap-3">
                  {selectedRequest.status === 'PENDING' && !showRejectForm ? (
                    <>
                      <button
                        onClick={() => void handleApprove(selectedRequest)}
                        disabled={actionBusy}
                        className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-center py-2.5 text-xs sm:text-sm font-bold rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
                      >
                        {actionBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                        Approve & Verify KYC
                      </button>
                      <button
                        onClick={() => setShowRejectForm(true)}
                        className="flex-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-center py-2.5 text-xs sm:text-sm font-bold rounded-xl border border-rose-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <X className="size-4" />
                        Reject Request
                      </button>
                    </>
                  ) : (
                    <div className="w-full text-center text-xs sm:text-sm text-muted-foreground font-semibold">
                      KYC Request Status:{' '}
                      <strong className={`uppercase ml-1 ${selectedRequest.status === 'APPROVED' ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {selectedRequest.status}
                      </strong>
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
