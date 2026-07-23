import React, { useState } from 'react';
import { 
  Search, 
  Check, 
  X, 
  RefreshCw, 
  Image as ImageIcon, 
  Link as LinkIcon, 
  ExternalLink,
  ZoomIn,
  CheckCircle2,
  AlertTriangle,
  ClipboardList,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';
import type { Submission, Task, AuditLog } from '../types/admin';

interface SubmissionReviewProps {
  submissions: Submission[];
  tasks: Task[];
  onApproveSubmission: (submissionId: string) => void;
  onRejectSubmission: (submissionId: string, reason: string) => void;
  onRequestResubmission: (submissionId: string, instructions: string) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

export default function SubmissionReview({
  submissions,
  tasks,
  onApproveSubmission,
  onRejectSubmission,
  onRequestResubmission,
  onAddAuditLog
}: SubmissionReviewProps) {
  // Take first pending submission as active, or allow admin to select one
  const pendingSubmissions = submissions.filter(s => s.status === 'Pending');
  const [activeReviewIndex, setActiveReviewIndex] = useState(0);
  const activeSub = pendingSubmissions[activeReviewIndex] || null;

  const [zoomScreenshot, setZoomScreenshot] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [actionType, setActionType] = useState<'Reject' | 'Resubmit' | null>(null);
  const [successMsg, setSuccessMsg] = useState('');

  const getTaskForSubmission = (sub: Submission) => {
    return tasks.find(t => t.id === sub.taskId);
  };

  const handleAction = (status: 'Approved' | 'Rejected' | 'Resubmit Requested') => {
    if (!activeSub) return;

    if (status === 'Approved') {
      onApproveSubmission(activeSub.id);
      setSuccessMsg(`Submission ${activeSub.id} APPROVED successfully.`);
    } else if (status === 'Rejected') {
      if (!reviewNote.trim()) return;
      onRejectSubmission(activeSub.id, reviewNote);
      setSuccessMsg(`Submission ${activeSub.id} REJECTED.`);
    } else if (status === 'Resubmit Requested') {
      if (!reviewNote.trim()) return;
      onRequestResubmission(activeSub.id, reviewNote);
      setSuccessMsg(`Resubmission requested for ${activeSub.id}.`);
    }

    setReviewNote('');
    setActionType(null);
    
    // Auto advance or reset index if end of queue is reached
    if (activeReviewIndex >= pendingSubmissions.length - 1) {
      setActiveReviewIndex(0);
    }

    setTimeout(() => setSuccessMsg(''), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Interactive Submission Audit Station</h1>
          <p className="text-sm text-muted-foreground">Perform step-by-step human verification, inspect image/text proofs, and moderate payouts.</p>
        </div>
        <div className="bg-secondary text-primary border-none text-sm rounded-xl px-3 py-1.5 font-medium flex items-center gap-1.5">
          <ClipboardList className="size-3.5" />
          <span>Queue Count: <strong>{pendingSubmissions.length} pending reviews</strong></span>
        </div>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3 text-sm font-semibold animate-fade-in flex items-center gap-1.5">
          <CheckCircle2 className="size-4 text-emerald-600" />
          {successMsg}
        </div>
      )}

      {/* Main split verification terminal */}
      {!activeSub ? (
        <div className="bg-card rounded-2xl p-12 text-center shadow-sm max-w-xl mx-auto space-y-3">
          <ShieldCheck className="size-12 text-emerald-500 mx-auto" />
          <h3 className="font-heading font-semibold text-foreground">Verification Queue Clear</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            All worker submissions have been moderated. You have approved payouts, rejected invalid claims, or requested resubmissions. Check back later!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Queue selector list sidebar (Col 4) */}
          <div className="lg:col-span-4 bg-card rounded-2xl shadow-sm overflow-hidden h-[600px] flex flex-col">
            <div className="p-4 bg-muted/20">
              <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Verification Queue</h3>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-border">
              {pendingSubmissions.map((sub, idx) => (
                <div 
                  key={sub.id} 
                  onClick={() => { setActiveReviewIndex(idx); setActionType(null); setReviewNote(''); }}
                  className={`p-4 cursor-pointer hover:bg-muted/30 transition-all text-sm space-y-2 ${
                    activeReviewIndex === idx ? 'bg-secondary/40 border-l-4 border-primary' : ''
                  }`}
                >
                  <div className="flex justify-between font-mono">
                    <span className="font-semibold text-muted-foreground">{sub.id}</span>
                    <span className="text-muted-foreground">{new Date(sub.submittedTime).toLocaleTimeString()}</span>
                  </div>
                  <div>
                    <span className="font-bold text-foreground block truncate">{sub.taskTitle}</span>
                    <span className="text-muted-foreground block truncate">Worker: {sub.workerName}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Verification Workspace (Col 8) */}
          <div className="lg:col-span-8 bg-card rounded-2xl shadow-sm flex flex-col overflow-hidden h-[600px] justify-between">
            <div className="px-6 py-4 bg-muted/20 flex items-center justify-between">
              <div>
                <span className="text-sm text-muted-foreground font-mono">VERIFICATION TERMINAL</span>
                <h3 className="text-sm font-heading font-bold text-foreground mt-0.5">{activeSub.taskTitle}</h3>
              </div>
              <span className="bg-primary/10 text-primary border border-primary/20 text-xs font-bold px-2 py-0.5 rounded uppercase">
                Active Audit
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6 divide-y md:divide-y-0 md:divide-x divide-border">
              {/* Guidelines Left */}
              <div className="space-y-4 pr-0 md:pr-4">
                <div>
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Campaign Guidelines</span>
                  {getTaskForSubmission(activeSub) && (
                    <ol className="list-decimal list-inside space-y-1.5 text-sm text-foreground bg-muted/10 border-none p-3 rounded-xl mt-2 font-sans">
                      {getTaskForSubmission(activeSub)?.instructions.map((inst, idx) => (
                        <li key={idx} className="leading-relaxed">{inst}</li>
                      ))}
                    </ol>
                  )}
                </div>

                <div>
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Target Campaign Link</span>
                  <a 
                    href={getTaskForSubmission(activeSub)?.targetLink} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="text-sm text-primary font-semibold hover:underline flex items-center gap-1 mt-1 break-all bg-secondary/30 p-2 border rounded"
                  >
                    <ExternalLink className="size-3.5 shrink-0" />
                    {getTaskForSubmission(activeSub)?.targetLink}
                  </a>
                </div>

                {activeSub.automatedVerificationLog && activeSub.automatedVerificationLog.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Bot Verification Logs</span>
                    <div className="border-none rounded-xl bg-card p-3 text-sm text-muted-foreground">
                      {activeSub.automatedVerificationLog.map((log, idx) => (
                        <div key={idx} className="flex items-start gap-1.5">
                          <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{log.details}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Proof Right */}
              <div className="space-y-4 pl-0 md:pl-6 pt-6 md:pt-0">
                <div className="flex justify-between items-center border-b border-border/50 pb-2">
                  <div className="flex items-center gap-2">
                    <img src={activeSub.workerAvatar} alt="" className="size-6 rounded-full" />
                    <span className="font-semibold text-sm text-foreground">{activeSub.workerName}</span>
                  </div>
                  <span className="text-sm text-muted-foreground font-mono">{activeSub.workerId}</span>
                </div>

                <div className="space-y-3 text-sm">
                  {activeSub.proof.profileHandle && (
                    <div>
                      <span className="text-xs font-semibold text-muted-foreground uppercase">Worker Handle / Username</span>
                      <span className="text-sm font-mono font-bold block text-foreground mt-0.5">@{activeSub.proof.profileHandle}</span>
                    </div>
                  )}

                  {activeSub.proof.exactUrl && (
                    <div>
                      <span className="text-xs font-semibold text-muted-foreground uppercase font-sans">Submitted Proof URL Link</span>
                      <a href={activeSub.proof.exactUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline font-mono text-sm block truncate mt-0.5">
                        {activeSub.proof.exactUrl}
                      </a>
                    </div>
                  )}

                  {activeSub.proof.screenshotUrl && (
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-muted-foreground uppercase block">Proof Photo Evidence</span>
                      <div 
                        onClick={() => setZoomScreenshot(activeSub.proof.screenshotUrl || null)}
                        className="relative border-none rounded-xl overflow-hidden h-40 bg-slate-900 flex items-center justify-center cursor-zoom-in"
                      >
                        <img src={activeSub.proof.screenshotUrl} alt="" className="max-h-full max-w-full object-contain" />
                        <div className="absolute inset-0 bg-slate-950/40 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-white text-sm gap-1">
                          <ZoomIn className="size-3.5" />
                          Zoom Proof
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Note form */}
            {actionType && (
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 space-y-3 animate-slide-up">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-foreground">
                    {actionType === 'Reject' ? 'Provide Rejection Violation Reason' : 'Write Instructions For Worker Corrections'}
                  </h4>
                  <button onClick={() => { setActionType(null); setReviewNote(''); }} className="text-sm text-muted-foreground hover:text-foreground">
                    Cancel
                  </button>
                </div>
                <textarea
                  placeholder={actionType === 'Reject' ? 'e.g. Screenshot uploaded is blank...' : 'e.g. Please re-upload screenshot showing username...'}
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  className="w-full border-none p-2.5 rounded text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
                <div className="flex justify-end">
                  <button
                    onClick={() => handleAction(actionType === 'Reject' ? 'Rejected' : 'Resubmit Requested')}
                    className={`text-sm font-bold px-4 py-2 rounded-xl text-white ${
                      actionType === 'Reject' ? 'bg-rose-600' : 'bg-amber-500'
                    }`}
                  >
                    Submit
                  </button>
                </div>
              </div>
            )}

            {/* Footer actions */}
            <div className="px-6 py-4 bg-muted/20 flex gap-3">
              {!actionType && (
                <>
                  <button
                    onClick={() => handleAction('Approved')}
                    className="flex-1 bg-primary hover:bg-primary/80 text-primary-foreground text-center py-2.5 text-sm font-bold rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="size-4" />
                    Approve Submission
                  </button>
                  <button
                    onClick={() => setActionType('Reject')}
                    className="flex-1 bg-card hover:bg-rose-50 border-none text-rose-600 text-center py-2.5 text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 dark:hover:bg-rose-950/20 cursor-pointer"
                  >
                    <X className="size-4" />
                    Reject Claim
                  </button>
                  <button
                    onClick={() => setActionType('Resubmit')}
                    className="flex-1 bg-card hover:bg-amber-50 border-none text-amber-600 text-center py-2.5 text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 dark:hover:bg-amber-950/20 cursor-pointer"
                  >
                    <RefreshCw className="size-4" />
                    Request Changes
                  </button>
                </>
              )}
            </div>

          </div>
        </div>
      )}

      {/* Lightbox zoom */}
      {zoomScreenshot && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4" onClick={() => setZoomScreenshot(null)}>
          <div className="relative max-w-5xl max-h-[90vh]">
            <img src={zoomScreenshot} alt="" className="max-w-full max-h-[90vh] object-contain rounded-xl border border-slate-800" />
            <button onClick={() => setZoomScreenshot(null)} className="absolute top-4 right-4 bg-slate-900/60 p-2 rounded-full text-white border border-slate-700">
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
