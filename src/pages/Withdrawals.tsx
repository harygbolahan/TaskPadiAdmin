import React, { useState } from 'react';
import { 
  Search, 
  Check, 
  X, 
  AlertTriangle, 
  Lock,
  Plus,
  Trash2,
  Sliders,
  DollarSign,
  TrendingUp,
  ArrowUpRight,
  ShieldCheck,
  Building
} from 'lucide-react';
import type { Withdrawal, AuditLog } from '../types/admin';

interface WithdrawalsProps {
  withdrawals: Withdrawal[];
  onUpdateWithdrawal: (withdrawal: Withdrawal) => void;
  onRefundWorkerWallet: (workerId: string, amount: number) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

interface BankItem {
  id: string;
  name: string;
  code: string;
}

export default function Withdrawals({
  withdrawals,
  onUpdateWithdrawal,
  onRefundWorkerWallet,
  onAddAuditLog
}: WithdrawalsProps) {
  const [activeTab, setActiveTab] = useState<'Queue' | 'Banks'>('Queue');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Pending');

  // Modal forms
  const [activeActionWithdrawal, setActiveActionWithdrawal] = useState<Withdrawal | null>(null);
  const [actionType, setActionType] = useState<'Reject' | 'Hold' | 'Reverse' | null>(null);
  const [actionReason, setActionReason] = useState('');

  // Supported Banks
  const [banksList, setBanksList] = useState<BankItem[]>([
    { id: '1', name: 'GTBank', code: '058' },
    { id: '2', name: 'Kuda Bank', code: '50211' },
    { id: '3', name: 'Moniepoint', code: '50515' },
    { id: '4', name: 'OPay', code: '999992' },
    { id: '5', name: 'Zenith Bank', code: '057' }
  ]);
  const [newBankName, setNewBankName] = useState('');
  const [newBankCode, setNewBankCode] = useState('');
  const [bankError, setBankError] = useState('');

  const filteredWithdrawals = withdrawals.filter(req => {
    const matchesSearch = 
      req.workerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.workerId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'All' || req.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleApprovePayout = (req: Withdrawal) => {
    const updated: Withdrawal = {
      ...req,
      status: 'Approved',
      dateProcessed: new Date().toISOString()
    };
    onUpdateWithdrawal(updated);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Approve Payout',
      details: `Processed withdrawal payout of ₦${req.netPayout.toLocaleString()} to ${req.workerName} via ${req.bankDetails.bankName}. Reference: ${req.id}`,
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
      
      // Refund wallet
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
    } else if (actionType === 'Reverse') {
      const updated: Withdrawal = {
        ...activeActionWithdrawal,
        status: 'Rejected',
        failureReason: `Payout Reversed by admin: ${actionReason}`,
        dateProcessed: new Date().toISOString()
      };
      
      // Refund wallet
      onRefundWorkerWallet(activeActionWithdrawal.workerId, activeActionWithdrawal.amount);
      onUpdateWithdrawal(updated);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Reverse Payout',
        details: `REVERSED processed withdrawal ${activeActionWithdrawal.id} for ${activeActionWithdrawal.workerName}. Re-credited worker balance. Reason: ${actionReason}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
    }

    setActiveActionWithdrawal(null);
    setActionType(null);
    setActionReason('');
  };

  const handleAddBank = (e: React.FormEvent) => {
    e.preventDefault();
    setBankError('');

    if (!newBankName.trim() || !newBankCode.trim()) {
      setBankError('Fill all routing bank inputs');
      return;
    }

    const newBank = {
      id: `BNK-${Math.floor(100 + Math.random() * 900)}`,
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Withdrawal Requests Payouts</h1>
          <p className="text-sm text-muted-foreground">Approve automated bank settlements, post manual holds, and map routing settlement partners.</p>
        </div>

        <div className="flex bg-card border-none p-0.5 rounded-xl shadow-sm text-sm font-semibold">
          <button
            onClick={() => setActiveTab('Queue')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'Queue' 
                ? 'bg-primary text-primary-foreground shadow-sm' 
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            Withdrawals Queue
          </button>
          <button
            onClick={() => setActiveTab('Banks')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'Banks' 
                ? 'bg-primary text-primary-foreground shadow-sm' 
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            Settlement Banks
          </button>
        </div>
      </div>

      {activeTab === 'Queue' ? (
        <div className="space-y-6">
          {/* Filters */}
          <div className="bg-card rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search payout logs by reference ID, worker ID, or name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
              />
            </div>

            <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold overflow-x-auto max-w-full">
              {(['Pending', 'Approved', 'Rejected', 'On Hold', 'All'] as const).map(status => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap ${
                    statusFilter === status
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Reference ID</th>
                    <th className="p-4">Worker ID / Name</th>
                    <th className="p-4">Settlement Bank</th>
                    <th className="p-4 text-right">Requested</th>
                    <th className="p-4 text-right">Fees</th>
                    <th className="p-4 text-right">Net Payout</th>
                    <th className="p-4">Date Requested</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {filteredWithdrawals.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-sm text-muted-foreground">
                        No withdrawals found matching current parameters.
                      </td>
                    </tr>
                  ) : (
                    filteredWithdrawals.map(req => (
                      <tr key={req.id} className="hover:bg-muted/10 transition-all font-sans font-medium text-foreground">
                        <td className="p-4 font-mono text-muted-foreground">{req.id}</td>
                        <td className="p-4">
                          <div>
                            <span className="font-semibold block">{req.workerName}</span>
                            <span className="text-sm text-muted-foreground font-mono">{req.workerId}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div>
                            <span className="font-semibold block">{req.bankDetails.bankName}</span>
                            <span className="text-sm text-muted-foreground font-mono">{req.bankDetails.accountNumber}</span>
                          </div>
                        </td>
                        <td className="p-4 text-right font-mono">₦{req.amount.toLocaleString()}</td>
                        <td className="p-4 text-right font-mono text-muted-foreground">₦{req.fee}</td>
                        <td className="p-4 text-right font-mono font-bold text-primary">₦{req.netPayout.toLocaleString()}</td>
                        <td className="p-4 text-muted-foreground">{new Date(req.dateRequested).toLocaleDateString()}</td>
                        <td className="p-4">
                          <div className="flex gap-1.5 justify-center">
                            {req.status === 'Pending' && (
                              <>
                                <button
                                  onClick={() => handleApprovePayout(req)}
                                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-2 py-1 rounded shadow-sm"
                                >
                                  Pay
                                </button>
                                <button
                                  onClick={() => { setActiveActionWithdrawal(req); setActionType('Reject'); }}
                                  className="bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold px-2 py-1 rounded shadow-sm"
                                >
                                  Reject
                                </button>
                                <button
                                  onClick={() => { setActiveActionWithdrawal(req); setActionType('Hold'); }}
                                  className="bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold px-2 py-1 rounded shadow-sm"
                                >
                                  Hold
                                </button>
                              </>
                            )}
                            {req.status === 'Approved' && (
                              <button
                                onClick={() => { setActiveActionWithdrawal(req); setActionType('Reverse'); }}
                                className="border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-bold px-2.5 py-1 rounded transition-all dark:hover:bg-rose-950/20"
                              >
                                Reverse Payout
                              </button>
                            )}
                            {req.status === 'Rejected' && (
                              <span className="text-rose-500 font-bold uppercase text-xs">{req.status}</span>
                            )}
                            {req.status === 'On Hold' && (
                              <span className="text-amber-500 font-bold uppercase text-xs">Auditing</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start max-w-4xl">
          {/* Creator Form (Col 5) */}
          <div className="lg:col-span-5 bg-card rounded-2xl p-6 shadow-sm">
            <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Building className="size-4 text-primary" />
              Add Settlement Bank
            </h3>
            <form onSubmit={handleAddBank} className="space-y-4 text-sm font-sans">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Bank Name</label>
                <input
                  type="text"
                  placeholder="e.g. Moniepoint Microfinance Bank"
                  required
                  value={newBankName}
                  onChange={(e) => setNewBankName(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Bank CBN Routing Code</label>
                <input
                  type="text"
                  placeholder="e.g. 50515"
                  required
                  value={newBankCode}
                  onChange={(e) => setNewBankCode(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>

              {bankError && (
                <div className="text-sm text-rose-500 font-semibold">{bankError}</div>
              )}

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary/95 text-primary-foreground font-bold text-sm py-2.5 rounded-xl shadow-sm transition-all cursor-pointer"
              >
                Map Bank Partner
              </button>
            </form>
          </div>

          {/* Banks list (Col 7) */}
          <div className="lg:col-span-7 bg-card rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 bg-muted/20">
              <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Settlement Routing Nodes</h3>
            </div>
            <div className="divide-y divide-border text-sm">
              {banksList.map(bank => (
                <div key={bank.id} className="p-4 flex items-center justify-between hover:bg-muted/10 transition-all">
                  <div>
                    <h4 className="font-bold text-foreground font-sans">{bank.name}</h4>
                    <span className="text-sm text-muted-foreground font-mono">Routing Code: {bank.code}</span>
                  </div>
                  
                  <button
                    onClick={() => setBanksList(banksList.filter(b => b.id !== bank.id))}
                    className="p-1.5 hover:bg-rose-50 text-rose-500 rounded border border-transparent hover:border-rose-100 transition-all cursor-pointer"
                    title="Remove bank partner"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Action Dialog Overlay */}
      {activeActionWithdrawal && actionType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => { setActiveActionWithdrawal(null); setActionType(null); }} />
          
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <AlertTriangle className="size-5 text-rose-500" />
              Reason for Payout {actionType}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Briefly describe why this payout request is being {actionType === 'Reject' ? 'rejected' : actionType === 'Hold' ? 'placed on hold' : 'reversed and refunded'}.
            </p>

            <form onSubmit={handleActionSubmit} className="space-y-4 font-sans text-sm">
              <textarea
                placeholder="e.g. Account number could not be validated by bank router, or suspicious bot activity flagged..."
                rows={3}
                required
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                className="w-full border-none p-3 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60"
              />

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => { setActiveActionWithdrawal(null); setActionType(null); setActionReason(''); }}
                  className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all"
                >
                  Confirm {actionType}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
