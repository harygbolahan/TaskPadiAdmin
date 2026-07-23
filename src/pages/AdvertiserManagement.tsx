import React, { useState } from 'react';
import { 
  Search, 
  Check, 
  X, 
  ExternalLink,
  CheckCircle2,
  Calendar,
  ShieldAlert
} from 'lucide-react';
import type { Advertiser, Campaign, DepositLog, AuditLog } from '../types/admin';

interface AdvertiserManagementProps {
  advertisers: Advertiser[];
  campaigns: Campaign[];
  depositLogs: DepositLog[];
  onUpdateAdvertiser: (advertiser: Advertiser) => void;
  onApproveCampaign: (campaignId: string) => void;
  onRejectCampaign: (campaignId: string, reason: string) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

export default function AdvertiserManagement({
  advertisers,
  campaigns,
  depositLogs,
  onUpdateAdvertiser,
  onApproveCampaign,
  onRejectCampaign,
  onAddAuditLog
}: AdvertiserManagementProps) {
  const [activeSubTab, setActiveSubTab] = useState<'Accounts' | 'CampaignQueue' | 'Deposits'>('Accounts');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Rejection dialog state
  const [rejectionCampaignId, setRejectionCampaignId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Helpers
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0
    }).format(val);
  };

  const handleToggleAdvertiserStatus = (adv: Advertiser) => {
    const updated = { ...adv, status: adv.status === 'Active' ? 'Suspended' as const : 'Active' as const };
    onUpdateAdvertiser(updated);
    
    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: updated.status === 'Suspended' ? 'Suspend Advertiser' : 'Unsuspend Advertiser',
      details: `${updated.status === 'Suspended' ? 'Suspended' : 'Activated'} advertiser brand account: ${adv.name}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleApproveCampaign = (camp: Campaign) => {
    onApproveCampaign(camp.id);
    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Approve Campaign',
      details: `Approved campaign "${camp.title}" from sponsor ID: ${camp.advertiserId}. Converted into live Marketplace task.`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const submitRejection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectionCampaignId || !rejectionReason.trim()) return;

    onRejectCampaign(rejectionCampaignId, rejectionReason);
    const camp = campaigns.find(c => c.id === rejectionCampaignId);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Reject Campaign',
      details: `Rejected campaign "${camp?.title || 'Unknown'}" from sponsor ID: ${camp?.advertiserId}. Reason: ${rejectionReason}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Warning'
    });

    setRejectionCampaignId(null);
    setRejectionReason('');
  };

  return (
    <div className="space-y-6">
      {/* Header and Sub Tabs */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-heading font-semibold tracking-tight">Sponsor & Advertiser Control</h1>
          <p className="text-sm text-muted-foreground">Manage marketing partners, approve campaign listings, and reconcile invoice funding.</p>
        </div>
        <div className="flex gap-1.5 bg-card border border-border p-0.5 rounded-lg shadow-xs self-stretch md:self-auto">
          <button
            onClick={() => setActiveSubTab('Accounts')}
            className={`flex-1 md:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Accounts' 
                ? 'bg-primary text-primary-foreground shadow-xs' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Sponsor Accounts
          </button>
          <button
            onClick={() => setActiveSubTab('CampaignQueue')}
            className={`flex-1 md:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all relative ${
              activeSubTab === 'CampaignQueue' 
                ? 'bg-primary text-primary-foreground shadow-xs' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Campaign Queue
            {campaigns.filter(c => c.status === 'Pending Verification').length > 0 && (
              <span className="absolute -top-1 -right-1 bg-rose-500 text-white size-4 rounded-full text-[9px] flex items-center justify-center font-bold font-mono">
                {campaigns.filter(c => c.status === 'Pending Verification').length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveSubTab('Deposits')}
            className={`flex-1 md:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Deposits' 
                ? 'bg-primary text-primary-foreground shadow-xs' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Deposit Audit
          </button>
        </div>
      </div>

      {/* View Switcher */}
      {activeSubTab === 'Accounts' && (
        <div className="space-y-4">
          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search sponsors by brand name or contact email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full max-w-md pl-9 pr-4 py-2 border border-border rounded-lg text-sm bg-background text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary placeholder-muted-foreground/60 transition-all"
            />
          </div>

          {/* Advertiser Accounts Table */}
          <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/40 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Brand Logo / Contact</th>
                  <th className="p-4 text-right">Available Budget</th>
                  <th className="p-4 text-center">Active Campaigns</th>
                  <th className="p-4 text-right">Lifetime Spent</th>
                  <th className="p-4 text-center">Account Status</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {advertisers.filter(a => a.name.toLowerCase().includes(searchTerm.toLowerCase()) || a.email.toLowerCase().includes(searchTerm.toLowerCase())).map(adv => (
                  <tr key={adv.id} className="hover:bg-muted/10 transition-all">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img src={adv.avatar} alt={adv.name} className="size-9 rounded-md border border-border bg-slate-200" />
                        <div>
                          <span className="font-semibold text-sm text-foreground block">{adv.name}</span>
                          <span className="text-xs text-muted-foreground block font-mono">{adv.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-right font-semibold text-sm font-mono text-foreground">
                      {formatCurrency(adv.balance)}
                    </td>
                    <td className="p-4 text-center font-semibold text-sm text-foreground">
                      {adv.activeCampaignsCount}
                    </td>
                    <td className="p-4 text-right text-sm font-mono text-muted-foreground">
                      {formatCurrency(adv.totalSpent).replace('NGN', '₦')}
                    </td>
                    <td className="p-4 text-center">
                      <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        adv.status === 'Active' 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-400' 
                          : 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/30 dark:text-rose-400'
                      }`}>
                        <span className={`size-1.5 rounded-full ${adv.status === 'Active' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                        {adv.status}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <button 
                        onClick={() => handleToggleAdvertiserStatus(adv)}
                        className={`text-xs font-semibold px-2.5 py-1.5 rounded border transition-all ${
                          adv.status === 'Active' 
                            ? 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/20 dark:border-rose-900/30' 
                            : 'bg-emerald-50 border-emerald-200 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:border-emerald-900/30'
                        }`}
                      >
                        {adv.status === 'Active' ? 'Freeze' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'CampaignQueue' && (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Pending Campaign Submissions</h2>
          
          <div className="grid grid-cols-1 gap-4">
            {campaigns.filter(c => c.status === 'Pending Verification').length === 0 ? (
              <div className="bg-card border border-border rounded-xl p-8 text-center text-sm text-muted-foreground flex flex-col items-center justify-center gap-2">
                <CheckCircle2 className="size-8 text-emerald-500" />
                <span>Verification queue is fully cleared. No pending sponsor campaigns.</span>
              </div>
            ) : (
              campaigns.filter(c => c.status === 'Pending Verification').map(camp => (
                <div key={camp.id} className="bg-card border border-border rounded-xl p-5 shadow-xs flex flex-col md:flex-row justify-between gap-4 hover:border-primary/50 transition-all">
                  <div className="space-y-3 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                        Review Needed
                      </span>
                      <span className="text-xs text-muted-foreground font-mono">{camp.id}</span>
                      <span className="text-xs text-muted-foreground font-mono flex items-center gap-1">
                        <Calendar className="size-3" />
                        {new Date(camp.submittedAt).toLocaleDateString()}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-heading font-bold text-base text-foreground">{camp.title}</h3>
                      <p className="text-xs text-muted-foreground mt-1">
                        Submitted by: <strong className="text-foreground">{camp.advertiserName}</strong> (ID: {camp.advertiserId})
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="bg-muted px-2 py-1 rounded font-medium text-foreground">
                        Platform: <strong>{camp.platform}</strong>
                      </span>
                      <span className="bg-muted px-2 py-1 rounded font-medium text-foreground">
                        Category: <strong>{camp.category}</strong>
                      </span>
                      <span className="bg-primary/10 text-primary border border-primary/20 px-2 py-1 rounded font-bold">
                        Reward/Task: ₦{camp.reward}
                      </span>
                      <span className="bg-muted px-2 py-1 rounded font-medium text-foreground">
                        Total Budget Slots: <strong>{camp.slotsTotal}</strong>
                      </span>
                      <span className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/50 px-2 py-1 rounded font-bold font-mono">
                        Total Locked: {formatCurrency(camp.reward * camp.slotsTotal)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-primary font-semibold">
                      <ExternalLink className="size-3" />
                      <a href={camp.targetLink} target="_blank" rel="noreferrer" className="hover:underline break-all">
                        {camp.targetLink}
                      </a>
                    </div>
                  </div>

                  <div className="flex md:flex-col items-center justify-end gap-2 border-t md:border-t-0 border-border pt-3 md:pt-0">
                    <button 
                      onClick={() => handleApproveCampaign(camp)}
                      className="w-full md:w-32 bg-primary hover:bg-primary/80 text-primary-foreground text-xs font-semibold py-2 rounded-lg transition-all flex items-center justify-center gap-1"
                    >
                      <Check className="size-3.5" />
                      Approve & Publish
                    </button>
                    <button 
                      onClick={() => setRejectionCampaignId(camp.id)}
                      className="w-full md:w-32 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-xs font-semibold py-2 rounded-lg transition-all flex items-center justify-center gap-1 dark:bg-rose-950/20 dark:border-rose-900/30"
                    >
                      <X className="size-3.5" />
                      Reject Listing
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'Deposits' && (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Advertiser Funding Audits</h2>

          {/* Audit Logs list */}
          <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/40 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Invoice #</th>
                  <th className="p-4">Advertiser Sponsor</th>
                  <th className="p-4 text-right">Amount Funded</th>
                  <th className="p-4">Payment Node</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono text-xs">
                {depositLogs.map(log => (
                  <tr key={log.id} className="hover:bg-muted/10 transition-all">
                    <td className="p-4 text-foreground font-semibold">
                      {log.invoiceNumber}
                    </td>
                    <td className="p-4 font-sans text-sm">
                      <div>
                        <span className="font-semibold block">{log.advertiserName}</span>
                        <span className="text-[10px] text-muted-foreground font-mono block">{log.advertiserId}</span>
                      </div>
                    </td>
                    <td className="p-4 text-right text-foreground font-bold font-mono">
                      {formatCurrency(log.amount)}
                    </td>
                    <td className="p-4 font-sans text-muted-foreground">
                      {log.paymentMethod}
                    </td>
                    <td className="p-4 font-sans">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        log.status === 'Completed' 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20' 
                          : log.status === 'Pending' 
                          ? 'bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-950/20' 
                          : 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="p-4 text-right text-muted-foreground">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Campaign rejection popup modal */}
      {rejectionCampaignId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setRejectionCampaignId(null)} />
          
          <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <ShieldAlert className="size-5 text-rose-500" />
              Campaign Rejection Review
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              Please enter the exact policy violation reason. This will be transmitted directly to the sponsor dashboard so they can adjust and resubmit.
            </p>

            <form onSubmit={submitRejection} className="space-y-4">
              <textarea
                placeholder="e.g. Broken target URL link, tasks request offensive feedback comments, incorrect slots budget allocation, reward tier violation."
                rows={4}
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full border border-border p-3 rounded-lg text-xs bg-background text-foreground focus:outline-none focus:border-primary placeholder-muted-foreground/60"
              />

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setRejectionCampaignId(null)}
                  className="bg-card border border-border hover:bg-muted text-foreground text-xs font-semibold px-4 py-2 rounded-lg transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-all"
                >
                  Reject & Notify Brand
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
