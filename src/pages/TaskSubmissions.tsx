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

interface TaskSubmissionsProps {
  submissions: Submission[];
  tasks: Task[];
  onApproveSubmission: (submissionId: string) => void;
  onRejectSubmission: (submissionId: string, reason: string) => void;
  onRequestResubmission: (submissionId: string, instructions: string) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

export default function TaskSubmissions({
  submissions,
  tasks,
  onApproveSubmission,
  onRejectSubmission,
  onRequestResubmission,
  onAddAuditLog
}: TaskSubmissionsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('Pending');
  const [selectedSubmissions, setSelectedSubmissions] = useState<string[]>([]);
  
  // Verification detail sidebar
  const [activeReviewSub, setActiveReviewSub] = useState<Submission | null>(null);
  const [zoomScreenshot, setZoomScreenshot] = useState<string | null>(null);

  // Review reason forms
  const [actionType, setActionType] = useState<'Reject' | 'Resubmit' | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  // Bulk action variables
  const [bulkNote, setBulkNote] = useState('');
  const [isBulkRejecting, setIsBulkRejecting] = useState(false);
  const [showBulkSuccess, setShowBulkSuccess] = useState('');

  // Filter
  const filteredSubmissions = submissions.filter(sub => {
    const matchesSearch = 
      sub.workerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.workerId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.taskTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = selectedStatus === 'All' || sub.status === selectedStatus;
    return matchesSearch && matchesStatus;
  });

  const getTaskForSubmission = (sub: Submission) => {
    return tasks.find(t => t.id === sub.taskId);
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedSubmissions(filteredSubmissions.map(s => s.id));
    } else {
      setSelectedSubmissions([]);
    }
  };

  const handleSelectSub = (subId: string, checked: boolean) => {
    if (checked) {
      setSelectedSubmissions([...selectedSubmissions, subId]);
    } else {
      setSelectedSubmissions(selectedSubmissions.filter(id => id !== subId));
    }
  };

  // Submission controls
  const executeApprove = (sub: Submission) => {
    onApproveSubmission(sub.id);
    setActiveReviewSub(null);
    setActionType(null);
    setReviewNote('');

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Approve Submission',
      details: `Approved task submission ${sub.id} from worker ${sub.workerName}. Wallet credited.`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const executeReject = (sub: Submission) => {
    if (!reviewNote.trim()) return;
    onRejectSubmission(sub.id, reviewNote);
    setActiveReviewSub(null);
    setActionType(null);
    setReviewNote('');

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Reject Submission',
      details: `Rejected task submission ${sub.id} from worker ${sub.workerName}. Reason: ${reviewNote}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Warning'
    });
  };

  const executeRequestResubmit = (sub: Submission) => {
    if (!reviewNote.trim()) return;
    onRequestResubmission(sub.id, reviewNote);
    setActiveReviewSub(null);
    setActionType(null);
    setReviewNote('');

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Request Resubmission',
      details: `Requested changes/resubmission for ${sub.id} from worker ${sub.workerName}. Msg: ${reviewNote}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Warning'
    });
  };

  // Bulk submissions handlers
  const handleBulkApprove = () => {
    if (selectedSubmissions.length === 0) return;
    
    selectedSubmissions.forEach(id => {
      onApproveSubmission(id);
    });

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Bulk Approve Submissions',
      details: `Bulk approved ${selectedSubmissions.length} worker submissions: ${selectedSubmissions.join(', ')}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });

    setShowBulkSuccess(`Approved ${selectedSubmissions.length} submissions in bulk.`);
    setSelectedSubmissions([]);
    setTimeout(() => setShowBulkSuccess(''), 3000);
  };

  const handleBulkRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSubmissions.length === 0 || !bulkNote.trim()) return;

    selectedSubmissions.forEach(id => {
      onRejectSubmission(id, bulkNote);
    });

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Bulk Reject Submissions',
      details: `Bulk rejected ${selectedSubmissions.length} worker submissions. Reason: ${bulkNote}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Warning'
    });

    setShowBulkSuccess(`Rejected ${selectedSubmissions.length} submissions.`);
    setSelectedSubmissions([]);
    setBulkNote('');
    setIsBulkRejecting(false);
    setTimeout(() => setShowBulkSuccess(''), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header and Counters */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Manual Verification Queue</h1>
          <p className="text-sm text-muted-foreground">Audit proof screenshots, match target criteria, and approve payouts for completed tasks.</p>
        </div>
        <div className="bg-secondary/40 text-secondary-foreground border border-secondary text-sm rounded-xl px-3 py-1.5 font-medium flex items-center gap-1.5 self-stretch md:self-auto">
          <ClipboardList className="size-3.5" />
          <span>Active Pending Queue: <strong>{submissions.filter(s => s.status === 'Pending').length} requests</strong></span>
        </div>
      </div>

      {/* Filters Area */}
      <div className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search submissions by worker name, ID, or task title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all"
            />
          </div>

          {/* Status Tab filter */}
          <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold overflow-x-auto max-w-full">
            {(['Pending', 'Approved', 'Rejected', 'Resubmission Requested', 'All'] as const).map(status => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap ${
                  selectedStatus === status
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {status === 'Resubmission Requested' ? 'Resubmits' : status}
              </button>
            ))}
          </div>
        </div>

        {/* Bulk Action Controls */}
        {selectedSubmissions.length > 0 && (
          <div className="bg-secondary/40 border border-secondary text-secondary-foreground rounded-xl px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 animate-fade-in">
            <span className="text-sm font-semibold">
              ⚠️ {selectedSubmissions.length} task submissions selected for bulk moderation
            </span>
            <div className="flex gap-2">
              <button 
                onClick={handleBulkApprove}
                className="bg-primary hover:bg-primary/80 text-primary-foreground rounded px-3 py-1.5 text-sm font-bold transition-all flex items-center gap-1 cursor-pointer"
              >
                <Check className="size-3.5" />
                Approve & Credit All
              </button>
              <button 
                onClick={() => setIsBulkRejecting(true)}
                className="bg-card border-none text-rose-600 hover:bg-rose-50 rounded px-3 py-1.5 text-sm font-semibold transition-all flex items-center gap-1 dark:hover:bg-rose-950/20"
              >
                <X className="size-3.5" />
                Bulk Reject with Note
              </button>
            </div>
          </div>
        )}

        {showBulkSuccess && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3 text-sm font-semibold">
            {showBulkSuccess}
          </div>
        )}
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
                    checked={selectedSubmissions.length === filteredSubmissions.length && filteredSubmissions.length > 0}
                    onChange={handleSelectAll}
                    className="rounded border-none bg-muted text-primary focus:ring-primary size-4"
                  />
                </th>
                <th className="p-4">Submission ID</th>
                <th className="p-4">Worker / Earner</th>
                <th className="p-4">Task Listing</th>
                <th className="p-4">Payout</th>
                <th className="p-4">Submitted proof previews</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center">Diagnostics</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-sm text-muted-foreground">
                    Verification queue clear for status: <strong className="text-foreground">{selectedStatus}</strong>.
                  </td>
                </tr>
              ) : (
                filteredSubmissions.map(sub => {
                  const task = getTaskForSubmission(sub);
                  return (
                    <tr 
                      key={sub.id} 
                      className="hover:bg-muted/30 group transition-all cursor-pointer"
                      onClick={() => setActiveReviewSub(sub)}
                    >
                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedSubmissions.includes(sub.id)}
                          onChange={(e) => handleSelectSub(sub.id, e.target.checked)}
                          className="rounded border-none bg-muted text-primary focus:ring-primary size-4"
                        />
                      </td>
                      <td className="p-4 text-sm font-mono font-semibold text-muted-foreground">
                        {sub.id}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <img src={sub.workerAvatar} alt={sub.workerName} className="size-6 rounded-full" />
                          <div>
                            <span className="font-semibold text-sm text-foreground block">{sub.workerName}</span>
                            <span className="text-sm text-muted-foreground font-mono block">{sub.workerId}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-sm text-foreground font-medium">
                        <div className="max-w-[200px] truncate" title={sub.taskTitle}>
                          {sub.taskTitle}
                        </div>
                        <span className="text-sm text-muted-foreground font-mono block">Sponsor: {sub.advertiserName}</span>
                      </td>
                      <td className="p-4 font-bold text-sm font-mono text-foreground">
                        ₦{task?.reward || 0}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3 text-sm text-muted-foreground">
                          {sub.proof.screenshotUrl && (
                            <span className="flex items-center gap-1 text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded font-semibold">
                              <ImageIcon className="size-3" />
                              Img
                            </span>
                          )}
                          {sub.proof.profileHandle && (
                            <span className="bg-muted px-1.5 py-0.5 rounded font-mono font-medium">
                              @{sub.proof.profileHandle}
                            </span>
                          )}
                          {sub.proof.exactUrl && (
                            <span className="flex items-center gap-0.5 text-blue-500 hover:underline">
                              <LinkIcon className="size-3" />
                              Link
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          sub.status === 'Pending' 
                            ? 'bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-950/20' 
                            : sub.status === 'Approved' 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20' 
                            : sub.status === 'Rejected' 
                            ? 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20' 
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-100 dark:bg-indigo-950/20'
                        }`}>
                          {sub.status}
                        </span>
                      </td>
                      <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                        {sub.automatedVerificationLog && sub.automatedVerificationLog.length > 0 ? (
                          <span 
                            title={sub.automatedVerificationLog[0].details}
                            className={`inline-flex items-center gap-1 text-xs font-bold px-1.5 py-0.5 rounded-sm ${
                              sub.automatedVerificationLog[0].passed 
                                ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' 
                                : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                            }`}
                          >
                            <ShieldCheck className="size-3" />
                            {sub.automatedVerificationLog[0].passed ? 'API: PASS' : 'API: FAILED'}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/30 text-sm font-medium">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Side-by-Side Detail Moderation Panel (Overlay Drawer) */}
      {activeReviewSub && (
        <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => { setActiveReviewSub(null); setActionType(null); }} />
            
            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <div className="pointer-events-auto w-full max-w-3xl transform transition-all duration-300 ease-in-out bg-card shadow-2xl flex flex-col justify-between rounded-l-3xl">
                
                {/* Header */}
                <div className="px-6 py-5 bg-muted/20 flex items-center justify-between">
                  <div>
                    <span className="text-sm text-muted-foreground font-mono block">MODERATION WORKSTATION</span>
                    <h2 className="text-base font-heading font-semibold text-foreground">Review Submission {activeReviewSub.id}</h2>
                  </div>
                  <button 
                    onClick={() => { setActiveReviewSub(null); setActionType(null); }}
                    className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-muted transition-all"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {/* Split Panel Contents */}
                <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6 divide-y md:divide-y-0 md:divide-x divide-border">
                  
                  {/* Left Column: Instructions details */}
                  <div className="space-y-4 pr-0 md:pr-4">
                    <div className="border-b border-border/60 pb-3">
                      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Required Guidelines</h3>
                      <h4 className="font-heading font-bold text-base text-foreground mt-2">{activeReviewSub.taskTitle}</h4>
                      <span className="text-sm text-muted-foreground block mt-1">Sponsor: {activeReviewSub.advertiserName}</span>
                    </div>

                    {getTaskForSubmission(activeReviewSub) && (
                      <div className="space-y-3">
                        <div>
                          <span className="text-xs font-semibold text-muted-foreground uppercase">Target Link</span>
                          <div className="flex items-center gap-1 text-sm text-primary font-semibold mt-1">
                            <ExternalLink className="size-3" />
                            <a href={getTaskForSubmission(activeReviewSub)?.targetLink} target="_blank" rel="noreferrer" className="hover:underline break-all">
                              {getTaskForSubmission(activeReviewSub)?.targetLink}
                            </a>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-muted-foreground uppercase">Step Guidelines</span>
                          <ol className="list-decimal list-inside space-y-1 text-sm text-foreground bg-muted/10 border-none p-3 rounded-xl">
                            {getTaskForSubmission(activeReviewSub)?.instructions.map((inst, idx) => (
                              <li key={idx} className="font-sans leading-relaxed">{inst}</li>
                            ))}
                          </ol>
                        </div>

                        {getTaskForSubmission(activeReviewSub)?.requiredProofs.textDetail && (
                          <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl text-sm space-y-1">
                            <span className="font-bold text-blue-800 uppercase text-xs flex items-center gap-1">
                              <AlertCircle className="size-3" />
                              Sponsor note to workers
                            </span>
                            <p className="text-blue-950 font-medium">{getTaskForSubmission(activeReviewSub)?.requiredProofs.textDetail}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Pre check logs */}
                    {activeReviewSub.automatedVerificationLog && activeReviewSub.automatedVerificationLog.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-border/60">
                        <span className="text-xs font-semibold text-muted-foreground uppercase block">Automated Bot Diagnostics</span>
                        <div className="border-none rounded-xl bg-card overflow-hidden text-sm">
                          {activeReviewSub.automatedVerificationLog.map((log, idx) => (
                            <div key={idx} className="p-2.5 flex items-start gap-2 border-b last:border-b-0 border-border/50">
                              {log.passed ? (
                                <CheckCircle2 className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                              ) : (
                                <AlertTriangle className="size-4 text-rose-500 shrink-0 mt-0.5" />
                              )}
                              <div>
                                <span className="font-semibold block text-foreground">
                                  {log.passed ? 'API CHECK: PASS' : 'API CHECK: WARNING'}
                                </span>
                                <span className="text-muted-foreground text-sm block mt-0.5">{log.details}</span>
                                <span className="text-sm text-muted-foreground font-mono block mt-1">Checked at: {new Date(log.checkedAt).toLocaleTimeString()}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Worker Submitted proof */}
                  <div className="space-y-4 pl-0 md:pl-6 pt-6 md:pt-0">
                    <div className="border-b border-border/60 pb-3 flex items-center justify-between">
                      <div>
                        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Worker Submitted Evidence</h3>
                        <div className="flex items-center gap-2 mt-2">
                          <img src={activeReviewSub.workerAvatar} alt="" className="size-6 rounded-full" />
                          <span className="font-semibold text-sm text-foreground">{activeReviewSub.workerName}</span>
                        </div>
                      </div>
                      <span className="text-sm text-muted-foreground font-mono mt-1">
                        ⏰ {new Date(activeReviewSub.submittedTime).toLocaleString()}
                      </span>
                    </div>

                    <div className="space-y-4 text-sm">
                      {/* Social handles */}
                      {activeReviewSub.proof.profileHandle && (
                        <div className="bg-muted/10 border-none rounded-xl p-3">
                          <span className="text-xs font-semibold text-muted-foreground uppercase">Worker Social Username</span>
                          <span className="text-sm font-mono font-bold block text-foreground mt-0.5">
                            @{activeReviewSub.proof.profileHandle}
                          </span>
                        </div>
                      )}

                      {/* URL Proof */}
                      {activeReviewSub.proof.exactUrl && (
                        <div className="bg-muted/10 border-none rounded-xl p-3">
                          <span className="text-xs font-semibold text-muted-foreground uppercase">Verification URL Link</span>
                          <div className="flex items-center gap-1 mt-1 text-blue-500 font-semibold break-all">
                            <LinkIcon className="size-3" />
                            <a href={activeReviewSub.proof.exactUrl} target="_blank" rel="noreferrer" className="hover:underline">
                              {activeReviewSub.proof.exactUrl}
                            </a>
                          </div>
                        </div>
                      )}

                      {/* Screenshot with Click to Zoom */}
                      {activeReviewSub.proof.screenshotUrl && (
                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-muted-foreground uppercase block">Evidence Screenshot</span>
                          <div 
                            className="relative border-none rounded-xl overflow-hidden group cursor-zoom-in bg-slate-900 h-64 flex items-center justify-center shadow-inner"
                            onClick={() => setZoomScreenshot(activeReviewSub.proof.screenshotUrl || null)}
                          >
                            <img 
                              src={activeReviewSub.proof.screenshotUrl} 
                              alt="Proof evidence" 
                              className="max-h-full max-w-full object-contain group-hover:scale-[1.02] transition-transform" 
                            />
                            <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-sm font-semibold gap-1">
                              <ZoomIn className="size-4" />
                              Click to zoom screenshot
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                </div>

                {/* Inline Forms for Rejection / Resubmission requests */}
                {actionType && (
                  <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 space-y-3 animate-slide-up">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-foreground">
                        {actionType === 'Reject' ? 'Provide Rejection Violation Reason' : 'Describe Required Changes / Resubmit Guidelines'}
                      </h4>
                      <button 
                        type="button" 
                        onClick={() => { setActionType(null); setReviewNote(''); }} 
                        className="text-sm text-muted-foreground hover:text-foreground font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                    <textarea
                      placeholder={
                        actionType === 'Reject' 
                          ? 'e.g. Screenshot does not show you followed the page, comment content does not follow advertiser criteria...'
                          : 'e.g. Please re-upload screenshot showing the full browser address bar and username page followed...'
                      }
                      rows={2.5}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      className="w-full border-none p-2.5 rounded text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                    />
                    <div className="flex justify-end">
                      <button
                        onClick={() => {
                          if (actionType === 'Reject') executeReject(activeReviewSub);
                          if (actionType === 'Resubmit') executeRequestResubmit(activeReviewSub);
                        }}
                        className={`text-sm font-bold px-4 py-2 rounded-xl text-white ${
                          actionType === 'Reject' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-amber-500 hover:bg-amber-600'
                        }`}
                      >
                        Submit {actionType === 'Reject' ? 'Rejection' : 'Resubmit Request'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Drawer Footer Actions */}
                <div className="px-6 py-5 bg-muted/20 flex gap-3">
                  {activeReviewSub.status === 'Pending' && !actionType ? (
                    <>
                      <button
                        onClick={() => executeApprove(activeReviewSub)}
                        className="flex-1 bg-primary hover:bg-primary/80 text-primary-foreground text-center py-2 text-sm font-bold rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Check className="size-4" />
                        Approve & Credit NGN
                      </button>
                      <button
                        onClick={() => setActionType('Reject')}
                        className="flex-1 bg-card hover:bg-rose-50 border-none hover:border-rose-200 text-rose-600 text-center py-2 text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 dark:hover:bg-rose-950/20"
                      >
                        <X className="size-4" />
                        Reject Proof
                      </button>
                      <button
                        onClick={() => setActionType('Resubmit')}
                        className="flex-1 bg-card hover:bg-amber-50 border-none hover:border-amber-200 text-amber-600 text-center py-2 text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 dark:hover:bg-amber-950/20"
                      >
                        <RefreshCw className="size-4" />
                        Request Changes
                      </button>
                    </>
                  ) : (
                    /* Readonly states display */
                    <div className="w-full flex justify-between items-center text-sm">
                      <span className="text-muted-foreground font-medium">Moderation finalized:</span>
                      <span className={`font-bold uppercase ${
                        activeReviewSub.status === 'Approved' ? 'text-emerald-500' : activeReviewSub.status === 'Rejected' ? 'text-rose-500' : 'text-indigo-500'
                      }`}>
                        {activeReviewSub.status}
                      </span>
                    </div>
                  )}
                </div>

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
              Enter a generic feedback note. This explanation will be applied to all {selectedSubmissions.length} selected tasks.
            </p>

            <form onSubmit={handleBulkRejectSubmit} className="space-y-4 font-sans">
              <textarea
                placeholder="e.g. Insufficient proof screenshot uploaded, guidelines not matched correctly."
                rows={4}
                required
                value={bulkNote}
                onChange={(e) => setBulkNote(e.target.value)}
                className="w-full border-none p-3 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60"
              />

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setIsBulkRejecting(false)}
                  className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all"
                >
                  Reject Submissions
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Screenshot full size lightbox zoom */}
      {zoomScreenshot && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4" onClick={() => setZoomScreenshot(null)}>
          <div className="relative max-w-5xl max-h-[90vh] bg-transparent overflow-hidden rounded-xl flex items-center justify-center">
            <img src={zoomScreenshot} alt="Evidence Zoomed" className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl border border-slate-800" />
            <button 
              onClick={() => setZoomScreenshot(null)}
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
