import React, { useState } from 'react';
import { 
  Search, 
  Check, 
  X, 
  ShieldAlert, 
  Lock,
  Plus,
  Trash2,
  ListFilter,
  Building2,
  Settings
} from 'lucide-react';
import type { Withdrawal, AuditLog } from '../types/admin';

interface LedgerEntry {
  id: string;
  workerId: string;
  workerName: string;
  type: 'Earning' | 'Bonus' | 'Withdrawal' | 'Referral Commission';
  amount: number;
  timestamp: string;
  status: 'Completed' | 'Pending' | 'Failed';
}

interface FinancialsManagerProps {
  withdrawals: Withdrawal[];
  ledgerLogs: LedgerEntry[];
  onUpdateWithdrawal: (withdrawal: Withdrawal) => void;
  onRefundWorkerWallet: (workerId: string, amount: number) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

interface BankItem {
  id: string;
  name: string;
  code: string;
}

export default function FinancialsManager({
  withdrawals,
  ledgerLogs,
  onUpdateWithdrawal,
  onRefundWorkerWallet,
  onAddAuditLog
}: FinancialsManagerProps) {
  const [activeSubTab, setActiveSubTab] = useState<'Ledger' | 'Queue' | 'Settings'>('Ledger');
  
  // Ledger states
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState('All');

  // Withdrawal Queue states
  const [queueSearch, setQueueSearch] = useState('');
  const [queueStatusFilter, setQueueStatusFilter] = useState('Pending');
  
  // Rejection/Hold states
  const [activeActionWithdrawal, setActiveActionWithdrawal] = useState<Withdrawal | null>(null);
  const [actionType, setActionType] = useState<'Reject' | 'Hold' | null>(null);
  const [actionReason, setActionReason] = useState('');

  // Configuration settings states
  const [minWithdrawal, setMinWithdrawal] = useState(15000);
  const [withdrawalFee, setWithdrawalFee] = useState(150); // NGN flat fee
  const [weeklyWithdrawalLimit, setWeeklyWithdrawalLimit] = useState(100000);
  const [configSaved, setConfigSaved] = useState(false);

  // Supported banks list
  const [banksList, setBanksList] = useState<BankItem[]>([
    { id: '1', name: 'GTBank', code: '058' },
    { id: '2', name: 'Kuda Bank', code: '50211' },
    { id: '3', name: 'Moniepoint', code: '50515' },
    { id: '4', name: 'OPay', code: '999992' },
    { id: '5', name: 'Zenith Bank', code: '057' },
    { id: '6', name: 'Access Bank', code: '044' },
    { id: '7', name: 'United Bank for Africa', code: '033' },
  ]);
  const [newBankName, setNewBankName] = useState('');
  const [newBankCode, setNewBankCode] = useState('');
  const [bankError, setBankError] = useState('');

  // Helpers
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0
    }).format(val);
  };

  // Ledger Filter
  const filteredLedger = ledgerLogs.filter(entry => {
    const matchesSearch = 
      entry.workerName.toLowerCase().includes(ledgerSearch.toLowerCase()) ||
      entry.workerId.toLowerCase().includes(ledgerSearch.toLowerCase()) ||
      entry.id.toLowerCase().includes(ledgerSearch.toLowerCase());
    
    const matchesType = ledgerTypeFilter === 'All' || entry.type === ledgerTypeFilter;
    return matchesSearch && matchesType;
  });

  // Queue Filter
  const filteredQueue = withdrawals.filter(req => {
    const matchesSearch = 
      req.workerName.toLowerCase().includes(queueSearch.toLowerCase()) ||
      req.workerId.toLowerCase().includes(queueSearch.toLowerCase()) ||
      req.id.toLowerCase().includes(queueSearch.toLowerCase());
    
    const matchesStatus = queueStatusFilter === 'All' || req.status === queueStatusFilter;
    return matchesSearch && matchesStatus;
  });

  // Action handlers
  const handleApprovePayout = (req: Withdrawal) => {
    // Approve payouts updates state
    const updated: Withdrawal = {
      ...req,
      status: 'Approved',
      dateProcessed: new Date().toISOString()
    };
    onUpdateWithdrawal(updated);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Approve Payout',
      details: `Processed withdrawal payout of ${formatCurrency(req.netPayout)} to ${req.workerName} via ${req.bankDetails.bankName}. Reference: ${req.id}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleActionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeActionWithdrawal || !actionReason.trim()) return;

    if (actionType === 'Reject') {
      const updated: Withdrawal = {
        ...activeActionWithdrawal,
        status: 'Rejected',
        failureReason: actionReason,
        dateProcessed: new Date().toISOString()
      };
      
      // Return funds back to the worker's balance
      onRefundWorkerWallet(activeActionWithdrawal.workerId, activeActionWithdrawal.amount);
      onUpdateWithdrawal(updated);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Reject Payout',
        details: `Rejected withdrawal ${activeActionWithdrawal.id} from ${activeActionWithdrawal.workerName}. Refunded ₦${activeActionWithdrawal.amount.toLocaleString()}. Reason: ${actionReason}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
    } else if (actionType === 'Hold') {
      const updated: Withdrawal = {
        ...activeActionWithdrawal,
        status: 'On Hold',
        failureReason: actionReason
      };
      onUpdateWithdrawal(updated);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Audit Hold Payout',
        details: `Placed withdrawal payout ${activeActionWithdrawal.id} on HOLD/AUDIT. Reason: ${actionReason}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
    }

    setActiveActionWithdrawal(null);
    setActionType(null);
    setActionReason('');
  };

  const handleSaveConfigs = (e: React.FormEvent) => {
    e.preventDefault();
    setConfigSaved(true);
    setTimeout(() => setConfigSaved(false), 3000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Update Payout Configurations',
      details: `Modified withdrawal rules: Min: ₦${minWithdrawal.toLocaleString()}, Fee: ₦${withdrawalFee}, Limit: ₦${weeklyWithdrawalLimit.toLocaleString()}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleAddBank = (e: React.FormEvent) => {
    e.preventDefault();
    setBankError('');

    if (!newBankName.trim()) { setBankError('Bank Name is required'); return; }
    if (!newBankCode.trim()) { setBankError('Routing Bank Code is required'); return; }

    if (banksList.find(b => b.code === newBankCode.trim())) {
      setBankError('Bank code already mapped');
      return;
    }

    const newBank = {
      id: `BNK-${Math.floor(1000 + Math.random() * 9000)}`,
      name: newBankName.trim(),
      code: newBankCode.trim()
    };

    setBanksList([...banksList, newBank]);
    setNewBankName('');
    setNewBankCode('');

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Add Settlement Bank',
      details: `Added new supported banking partner: ${newBank.name} (${newBank.code})`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleDeleteBank = (bankId: string) => {
    const bank = banksList.find(b => b.id === bankId);
    setBanksList(banksList.filter(b => b.id !== bankId));

    if (bank) {
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Delete Settlement Bank',
        details: `Deleted supported banking partner: ${bank.name}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and Sub tabs */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-heading font-semibold tracking-tight">Financial Operations</h1>
          <p className="text-sm text-muted-foreground">Verify pending payments queue, audit general ledgers, and adjust bank settlement configurations.</p>
        </div>
        <div className="flex gap-1.5 bg-card border border-border p-0.5 rounded-lg shadow-xs self-stretch md:self-auto">
          <button
            onClick={() => setActiveSubTab('Ledger')}
            className={`flex-1 md:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Ledger' 
                ? 'bg-primary text-primary-foreground shadow-xs' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            General Ledger
          </button>
          <button
            onClick={() => setActiveSubTab('Queue')}
            className={`flex-1 md:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all relative ${
              activeSubTab === 'Queue' 
                ? 'bg-primary text-primary-foreground shadow-xs' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Withdrawal Queue
            {withdrawals.filter(w => w.status === 'Pending').length > 0 && (
              <span className="absolute -top-1 -right-1 bg-rose-500 text-white size-4 rounded-full text-[9px] flex items-center justify-center font-bold font-mono">
                {withdrawals.filter(w => w.status === 'Pending').length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveSubTab('Settings')}
            className={`flex-1 md:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Settings' 
                ? 'bg-primary text-primary-foreground shadow-xs' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Payout Settings
          </button>
        </div>
      </div>

      {/* Content views */}
      {activeSubTab === 'Ledger' && (
        <div className="space-y-4">
          {/* Filter bars */}
          <div className="bg-card border border-border rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search ledger by transaction reference, worker name..."
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-border rounded-lg text-sm bg-background text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary placeholder-muted-foreground/60 transition-all"
              />
            </div>
            
            {/* Type selector */}
            <div className="flex items-center gap-2">
              <ListFilter className="size-4 text-muted-foreground" />
              <select
                value={ledgerTypeFilter}
                onChange={(e) => setLedgerTypeFilter(e.target.value)}
                className="text-xs border border-border rounded-lg px-2.5 py-2 bg-background font-medium focus:outline-none focus:border-primary text-foreground"
              >
                <option value="All">All Types</option>
                <option value="Earning">Earnings</option>
                <option value="Bonus">Streak Bonuses</option>
                <option value="Withdrawal">Withdrawals</option>
                <option value="Referral Commission">Referrals</option>
              </select>
            </div>
          </div>

          {/* Ledger Table */}
          <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Transaction Ref</th>
                    <th className="p-4">Worker ID / Profile</th>
                    <th className="p-4 text-center">Transfer Type</th>
                    <th className="p-4 text-right">Amount (₦)</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Date Executed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono text-xs">
                  {filteredLedger.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-sm font-sans text-muted-foreground">
                        No transactions registered under selected criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredLedger.map(entry => (
                      <tr key={entry.id} className="hover:bg-muted/10 transition-all">
                        <td className="p-4 text-foreground font-semibold">
                          {entry.id}
                        </td>
                        <td className="p-4 font-sans text-sm">
                          <div>
                            <span className="font-semibold block">{entry.workerName}</span>
                            <span className="text-[10px] text-muted-foreground font-mono block">{entry.workerId}</span>
                          </div>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded border ${
                            entry.type === 'Earning' 
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/20' 
                              : entry.type === 'Bonus' 
                              ? 'bg-purple-50 text-purple-700 border-purple-100 dark:bg-purple-950/20' 
                              : entry.type === 'Withdrawal' 
                              ? 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-950/20'
                              : 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-950/20'
                          }`}>
                            {entry.type}
                          </span>
                        </td>
                        <td className="p-4 text-right font-bold text-sm">
                          <span className={entry.type === 'Withdrawal' ? 'text-rose-500' : 'text-emerald-500'}>
                            {entry.type === 'Withdrawal' ? '-' : '+'}
                            ₦{entry.amount.toLocaleString()}
                          </span>
                        </td>
                        <td className="p-4 font-sans">
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            {entry.status}
                          </span>
                        </td>
                        <td className="p-4 text-right text-muted-foreground">
                          {new Date(entry.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'Queue' && (
        <div className="space-y-4">
          {/* Search queue */}
          <div className="bg-card border border-border rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search withdrawals queue by reference number, worker name..."
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-border rounded-lg text-sm bg-background text-foreground focus:outline-none focus:border-primary placeholder-muted-foreground/60 transition-all"
              />
            </div>
            
            <select
              value={queueStatusFilter}
              onChange={(e) => setQueueStatusFilter(e.target.value)}
              className="text-xs border border-border rounded-lg px-2.5 py-2 bg-background font-medium focus:outline-none focus:border-primary text-foreground"
            >
              <option value="All">All Requests</option>
              <option value="Pending">Pending Queue</option>
              <option value="Approved">Approved Log</option>
              <option value="Rejected">Rejected Log</option>
              <option value="On Hold">Hold Audits</option>
            </select>
          </div>

          {/* Queue Table */}
          <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Reference ID</th>
                    <th className="p-4">Worker ID / Profile</th>
                    <th className="p-4">Bank Settlement Account</th>
                    <th className="p-4 text-right">Requested</th>
                    <th className="p-4 text-right">Fee</th>
                    <th className="p-4 text-right">Net Payout</th>
                    <th className="p-4 text-center">Status</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono text-xs">
                  {filteredQueue.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-sm font-sans text-muted-foreground">
                        No withdrawal payouts listed.
                      </td>
                    </tr>
                  ) : (
                    filteredQueue.map(req => (
                      <tr key={req.id} className="hover:bg-muted/10 transition-all">
                        <td className="p-4 text-foreground font-semibold">
                          {req.id}
                        </td>
                        <td className="p-4 font-sans text-sm">
                          <div>
                            <span className="font-semibold block">{req.workerName}</span>
                            <span className="text-[10px] text-muted-foreground font-mono block">{req.workerId}</span>
                          </div>
                        </td>
                        <td className="p-4 font-sans">
                          <div className="text-xs">
                            <span className="font-semibold block">{req.bankDetails.bankName}</span>
                            <span className="text-[10px] text-muted-foreground block font-mono">
                              {req.bankDetails.accountNumber} • {req.bankDetails.accountName}
                            </span>
                          </div>
                        </td>
                        <td className="p-4 text-right text-muted-foreground">
                          ₦{req.amount.toLocaleString()}
                        </td>
                        <td className="p-4 text-right text-muted-foreground">
                          ₦{req.fee}
                        </td>
                        <td className="p-4 text-right font-bold text-foreground text-sm">
                          ₦{req.netPayout.toLocaleString()}
                        </td>
                        <td className="p-4 font-sans text-center">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            req.status === 'Pending' 
                              ? 'bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-950/20' 
                              : req.status === 'Approved' 
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20' 
                              : req.status === 'Rejected' 
                              ? 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20'
                              : 'bg-purple-50 text-purple-700 border border-purple-100 dark:bg-purple-950/20'
                          }`}>
                            {req.status}
                          </span>
                          {req.failureReason && (
                            <span className="block text-[9px] text-rose-500 mt-1 max-w-[120px] truncate" title={req.failureReason}>
                              {req.failureReason}
                            </span>
                          )}
                        </td>
                        <td className="p-4 font-sans text-center" onClick={(e) => e.stopPropagation()}>
                          {req.status === 'Pending' ? (
                            <div className="flex gap-1.5 justify-center">
                              <button
                                onClick={() => handleApprovePayout(req)}
                                title="Approve & Send Payout"
                                className="bg-primary hover:bg-primary/80 text-primary-foreground p-1.5 rounded transition-all cursor-pointer"
                              >
                                <Check className="size-3.5" />
                              </button>
                              <button
                                onClick={() => { setActiveActionWithdrawal(req); setActionType('Reject'); }}
                                title="Reject Payout Request"
                                className="bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 p-1.5 rounded transition-all dark:bg-rose-950/20 dark:border-rose-900/30"
                              >
                                <X className="size-3.5" />
                              </button>
                              <button
                                onClick={() => { setActiveActionWithdrawal(req); setActionType('Hold'); }}
                                title="Hold for Audit"
                                className="bg-muted hover:bg-slate-200 border border-border text-muted-foreground p-1.5 rounded transition-all"
                              >
                                <Lock className="size-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-muted-foreground/30 text-[10px] font-medium">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'Settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Rules Config */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Settings className="size-4 text-primary" />
              Platform Payout Configurations
            </h2>
            
            <form onSubmit={handleSaveConfigs} className="space-y-4 text-xs font-sans">
              <div className="space-y-1">
                <label className="font-semibold text-muted-foreground uppercase">Minimum Single Withdrawal Limit (₦)</label>
                <input
                  type="number"
                  value={minWithdrawal}
                  onChange={(e) => setMinWithdrawal(parseInt(e.target.value) || 0)}
                  className="w-full border border-border px-3 py-2 rounded-lg bg-background text-foreground focus:outline-none focus:border-primary font-mono text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-muted-foreground uppercase">Platform Fee per Payout (₦)</label>
                <input
                  type="number"
                  value={withdrawalFee}
                  onChange={(e) => setWithdrawalFee(parseInt(e.target.value) || 0)}
                  className="w-full border border-border px-3 py-2 rounded-lg bg-background text-foreground focus:outline-none focus:border-primary font-mono text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-muted-foreground uppercase">Weekly Max Withdrawal Limit (₦)</label>
                <input
                  type="number"
                  value={weeklyWithdrawalLimit}
                  onChange={(e) => setWeeklyWithdrawalLimit(parseInt(e.target.value) || 0)}
                  className="w-full border border-border px-3 py-2 rounded-lg bg-background text-foreground focus:outline-none focus:border-primary font-mono text-sm"
                />
              </div>

              {configSaved && (
                <div className="text-emerald-600 font-semibold">Configurations updated successfully.</div>
              )}

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary/80 text-primary-foreground py-2 text-xs font-bold rounded-lg shadow-xs transition-all cursor-pointer"
              >
                Save Withdrawal Rules
              </button>
            </form>
          </div>

          {/* Banks Directory */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Building2 className="size-4 text-primary" />
                Settlement Banks Directory
              </h2>
              
              <div className="border border-border rounded-lg max-h-[220px] overflow-y-auto bg-card divide-y divide-border text-xs">
                {banksList.map(bank => (
                  <div key={bank.id} className="p-2.5 flex items-center justify-between hover:bg-muted/10">
                    <div>
                      <span className="font-semibold text-foreground block">{bank.name}</span>
                      <span className="text-[10px] text-muted-foreground font-mono block">Code: {bank.code}</span>
                    </div>
                    <button
                      onClick={() => handleDeleteBank(bank.id)}
                      className="p-1 text-muted-foreground hover:text-rose-500 rounded"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Add Bank Form */}
            <form onSubmit={handleAddBank} className="border-t border-border pt-4 mt-4 space-y-3 font-sans text-xs">
              <span className="font-semibold text-muted-foreground uppercase text-[10px] block">Add New Banking Node</span>
              
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Bank Name (e.g. Zenith)"
                  value={newBankName}
                  onChange={(e) => setNewBankName(e.target.value)}
                  className="border border-border px-2.5 py-1.5 rounded bg-background text-foreground focus:outline-none focus:border-primary"
                />
                <input
                  type="text"
                  placeholder="Bank Routing Code"
                  value={newBankCode}
                  onChange={(e) => setNewBankCode(e.target.value)}
                  className="border border-border px-2.5 py-1.5 rounded bg-background text-foreground focus:outline-none focus:border-primary font-mono"
                />
              </div>

              {bankError && <div className="text-[10px] text-rose-500 font-semibold">{bankError}</div>}

              <button
                type="submit"
                className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-secondary py-1.5 font-bold rounded flex items-center justify-center gap-1 transition-all"
              >
                <Plus className="size-3.5" />
                Add Active Bank
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Action modal for rejection/hold */}
      {activeActionWithdrawal && actionType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden font-sans">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => { setActiveActionWithdrawal(null); setActionType(null); }} />
          
          <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <ShieldAlert className="size-5 text-rose-500" />
              {actionType === 'Reject' ? 'Reject Withdrawal Request' : 'Auditing Hold Security Enforcement'}
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              {actionType === 'Reject' 
                ? 'Specify the transaction audit failure reason. Funds will be refunded to worker wallet immediately.' 
                : 'Briefly input the reasoning for locking this transaction. Payout node will be frozen until resolved.'}
            </p>

            <form onSubmit={handleActionSubmit} className="space-y-4">
              <textarea
                placeholder={
                  actionType === 'Reject' 
                    ? 'e.g. Account number name does not match worker registration name, suspicious fast earnings duplicate ledger activity.'
                    : 'e.g. Awaiting KYC document manual checks. Audit verification triggered by transaction amount.'
                }
                rows={4}
                required
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                className="w-full border border-border p-3 rounded-lg text-xs bg-background text-foreground focus:outline-none focus:border-primary placeholder-muted-foreground/60"
              />

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => { setActiveActionWithdrawal(null); setActionType(null); }}
                  className="bg-card border border-border hover:bg-muted text-foreground text-xs font-semibold px-4 py-2 rounded-lg transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`text-xs font-bold px-4 py-2 rounded-lg text-white ${
                    actionType === 'Reject' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-purple-600 hover:bg-purple-700'
                  }`}
                >
                  Confirm {actionType === 'Reject' ? 'Rejection' : 'Audit Lock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
