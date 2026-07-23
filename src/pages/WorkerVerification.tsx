import { useEffect, useState } from 'react';
import {
  Search,
  Check,
  X,
  FileText,
  ExternalLink,
  Shield,
  LayoutGrid,
  List,
  Loader2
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

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const result = await kycApi.list({ status: statusFilter === 'All' ? undefined : statusFilter });
        setRequests(result.data);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [statusFilter]);

  useEffect(() => {
    async function load() {
      if (!selectedRequest) {
        setDocumentUrl(null);
        return;
      }
      setDocumentLoading(true);
      try {
        const url = await kycApi.fetchDocumentBlob(selectedRequest.uuid);
        setDocumentUrl(url);
      } catch {
        setDocumentUrl(null);
      } finally {
        setDocumentLoading(false);
      }
    }

    void load();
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
        status: 'Success'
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
        status: 'Warning'
      });
      setRejectReason('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const filteredRequests = requests.filter(req => {
    const term = searchTerm.toLowerCase();
    return (
      (req.worker.username ?? '').toLowerCase().includes(term) ||
      req.worker.email.toLowerCase().includes(term) ||
      req.uuid.toLowerCase().includes(term)
    );
  });

  const statusBadgeClasses = (status: KycStatus) =>
    status === 'PENDING' ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/20' :
    status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20' :
    'bg-rose-50 text-rose-700 dark:bg-rose-950/20';

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Identity Verification (KYC)</h1>
          <p className="text-sm text-muted-foreground">Review submitted identity documents and approve or reject KYC applications.</p>
        </div>

        <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold gap-1 shrink-0 self-end md:self-auto">
          <button
            onClick={() => setViewMode('cards')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'cards' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <LayoutGrid className="size-3.5" />
            Cards
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'table' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <List className="size-3.5" />
            Table
          </button>
        </div>
      </div>

      <div className="bg-card rounded-2xl p-6 shadow-md space-y-4 border-none">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by worker name, email, or KYC ticket ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
            />
          </div>

          <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold gap-0.5 overflow-x-auto max-w-full">
            {(['PENDING', 'APPROVED', 'REJECTED', 'All'] as const).map(status => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === status ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {status === 'All' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="size-6 animate-spin text-primary" /></div>
      ) : viewMode === 'cards' ? (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRequests.length === 0 ? (
              <div className="col-span-full py-16 text-center text-sm text-muted-foreground bg-card rounded-2xl shadow-md border-none">
                No verification requests found matching current filters.
              </div>
            ) : (
              filteredRequests.map(req => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.95, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -15 }}
                  whileHover={{ y: -4, scale: 1.01 }}
                  transition={{ duration: 0.25 }}
                  key={req.uuid}
                  className="bg-card rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col justify-between cursor-pointer border-none p-5 space-y-4"
                  onClick={() => setSelectedRequest(req)}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-heading font-bold text-base text-foreground leading-tight hover:text-primary transition-colors">{req.worker.username ?? req.worker.email}</h3>
                      <span className="text-sm text-muted-foreground block font-mono mt-0.5">{req.worker.email}</span>
                    </div>
                    <span className="font-mono text-xs font-bold bg-muted text-muted-foreground/80 px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {req.uuid.slice(0, 8)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm text-muted-foreground bg-muted/20 px-3 py-2 rounded-xl">
                    <div>
                      <span className="text-xs block uppercase font-bold text-muted-foreground/70">Document</span>
                      <span className="font-semibold text-foreground flex items-center gap-1 mt-0.5">
                        <FileText className="size-3 text-muted-foreground" />
                        {req.id_type}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs block uppercase font-bold text-muted-foreground/70">Submitted</span>
                      <span className="font-semibold text-foreground block mt-0.5 truncate" title={req.submitted_at ? new Date(req.submitted_at).toLocaleString() : ''}>
                        {req.submitted_at ? new Date(req.submitted_at).toLocaleDateString() : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-2" onClick={(e) => e.stopPropagation()}>
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadgeClasses(req.status)}`}>
                      <span className={`size-1 rounded-full ${req.status === 'PENDING' ? 'bg-amber-500' : req.status === 'APPROVED' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                      {req.status.charAt(0) + req.status.slice(1).toLowerCase()}
                    </span>

                    <button
                      onClick={() => setSelectedRequest(req)}
                      className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-3 py-1.5 rounded-lg shadow-sm transition-all border-none cursor-pointer"
                    >
                      Audit KYC
                    </button>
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
                  <th className="p-4">KYC Ticket</th>
                  <th className="p-4">Worker</th>
                  <th className="p-4">Document Type</th>
                  <th className="p-4">Submitted Time</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-muted/10 text-sm">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-sm text-muted-foreground border-none">
                      No verification requests found matching current filters.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map(req => (
                    <tr key={req.uuid} className="hover:bg-muted/30 transition-all font-sans cursor-pointer border-none" onClick={() => setSelectedRequest(req)}>
                      <td className="p-4 font-mono font-semibold text-muted-foreground">{req.uuid.slice(0, 8)}</td>
                      <td className="p-4">
                        <div>
                          <span className="font-semibold text-foreground block">{req.worker.username ?? req.worker.email}</span>
                          <span className="text-sm text-muted-foreground font-mono">{req.worker.email}</span>
                        </div>
                      </td>
                      <td className="p-4 font-semibold flex items-center gap-1.5 mt-2 border-none">
                        <FileText className="size-3.5 text-muted-foreground" />
                        {req.id_type}
                      </td>
                      <td className="p-4 text-muted-foreground">{req.submitted_at ? new Date(req.submitted_at).toLocaleString() : '—'}</td>
                      <td className="p-4">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadgeClasses(req.status)}`}>
                          {req.status.charAt(0) + req.status.slice(1).toLowerCase()}
                        </span>
                      </td>
                      <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setSelectedRequest(req)}
                          className="bg-muted hover:bg-muted/80 text-foreground text-sm font-semibold px-2.5 py-1.5 rounded-lg shadow-sm transition-all border-none cursor-pointer"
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

      {/* Slide-out details drawer */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => { setSelectedRequest(null); setShowRejectForm(false); }} />

            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <div className="pointer-events-auto w-full max-w-lg bg-card shadow-2xl flex flex-col justify-between rounded-l-3xl border-none">
                <div className="px-6 py-5 bg-muted/20 flex items-center justify-between border-none">
                  <div className="flex items-center gap-2">
                    <Shield className="size-5 text-primary" />
                    <div>
                      <h2 className="text-base font-heading font-semibold text-foreground">Audit Identity KYC Request</h2>
                      <span className="text-sm text-muted-foreground font-mono">{selectedRequest.uuid.slice(0, 8)} • {selectedRequest.worker.username ?? selectedRequest.worker.email}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => { setSelectedRequest(null); setShowRejectForm(false); }}
                    className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-all border-none"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
                  <div className="rounded-2xl p-4 bg-muted/10 space-y-2 text-sm border-none">
                    <h3 className="font-heading font-semibold text-muted-foreground uppercase text-xs tracking-wider">Worker Profile</h3>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Username</span>
                      <span className="font-semibold text-foreground">{selectedRequest.worker.username ?? '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Email</span>
                      <span className="font-semibold text-foreground">{selectedRequest.worker.email}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">ID type / number</span>
                      <span className="font-semibold font-mono text-foreground">{selectedRequest.id_type} • {selectedRequest.id_number}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-heading font-semibold text-muted-foreground uppercase text-xs tracking-wider">Submitted Document</h3>
                    <div className="relative rounded-2xl overflow-hidden bg-slate-900 h-56 flex items-center justify-center border-none shadow-md">
                      {documentLoading ? (
                        <Loader2 className="size-6 animate-spin text-white/70" />
                      ) : documentUrl ? (
                        <>
                          <img src={documentUrl} alt="" className="max-h-full max-w-full object-contain" />
                          <a href={documentUrl} target="_blank" rel="noreferrer" className="absolute top-2 right-2 bg-slate-950/60 p-1.5 rounded-full text-white hover:bg-slate-950/90 border-none">
                            <ExternalLink className="size-3.5" />
                          </a>
                        </>
                      ) : (
                        <span className="text-sm text-white/60">Document preview unavailable (may not be an image format).</span>
                      )}
                    </div>
                  </div>

                  {selectedRequest.rejection_reason && (
                    <div className="bg-muted/30 p-3 rounded-2xl text-sm space-y-1 border-none">
                      <span className="font-bold text-foreground text-sm">Rejection Reason</span>
                      <p className="text-muted-foreground">{selectedRequest.rejection_reason}</p>
                    </div>
                  )}

                  {showRejectForm && (
                    <div className="rounded-2xl p-4 bg-rose-50/20 dark:bg-rose-950/10 space-y-3 border-none">
                      <h4 className="text-sm font-bold text-foreground">Provide rejection reason</h4>
                      <textarea
                        placeholder="e.g. Document image is blurry and date of birth cannot be read. Please upload a clear photo."
                        rows={3}
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        className="w-full p-2.5 rounded-xl text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                      />
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => { setShowRejectForm(false); setRejectReason(''); }}
                          className="bg-muted hover:bg-muted/80 text-foreground text-sm font-semibold px-3 py-1.5 rounded-xl transition-all border-none cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={!rejectReason.trim() || actionBusy}
                          onClick={() => void handleReject(selectedRequest)}
                          className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-sm font-bold px-3 py-1.5 rounded-xl transition-all border-none cursor-pointer flex items-center gap-1.5"
                        >
                          {actionBusy && <Loader2 className="size-3.5 animate-spin" />}
                          Reject Request
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="px-6 py-5 bg-muted/20 flex gap-3 border-none">
                  {selectedRequest.status === 'PENDING' && !showRejectForm ? (
                    <>
                      <button
                        onClick={() => void handleApprove(selectedRequest)}
                        disabled={actionBusy}
                        className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-center py-2.5 text-sm font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none"
                      >
                        {actionBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                        Approve & Verify KYC
                      </button>
                      <button
                        onClick={() => setShowRejectForm(true)}
                        className="flex-1 bg-card hover:bg-rose-50 border-none text-rose-600 text-center py-2.5 text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 dark:hover:bg-rose-950/20 cursor-pointer shadow-sm"
                      >
                        <X className="size-4" />
                        Reject
                      </button>
                    </>
                  ) : (
                    <div className="w-full text-center text-sm text-muted-foreground font-semibold">
                      KYC Request status: <strong className="text-foreground uppercase">{selectedRequest.status}</strong>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
