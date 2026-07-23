import React, { useState } from 'react';
import { 
  Search, 
  CreditCard, 
  Plus, 
  Minus, 
  ArrowUpRight, 
  ArrowDownRight,
  TrendingUp,
  DollarSign,
  AlertTriangle
} from 'lucide-react';
import type { Worker, AuditLog } from '../types/admin';

interface WalletManagerProps {
  workers: Worker[];
  onUpdateWorker: (worker: Worker) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

export default function WalletManager({
  workers,
  onUpdateWorker,
  onAddAuditLog
}: WalletManagerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  
  // Adjustment state
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [adjustmentAmount, setAdjustmentAmount] = useState('');
  const [adjustmentType, setAdjustmentType] = useState<'Credit' | 'Debit'>('Credit');
  const [adjustmentReason, setAdjustmentReason] = useState('');
  
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Derived overall platform metrics
  const totalEarnedWorkerPool = workers.reduce((sum, w) => sum + w.walletBalance, 0);
  const totalPendingWorkerPool = workers.reduce((sum, w) => sum + w.pendingBalance, 0);
  const platformLiquidityReserve = 2500000; // Simulated platform total deposit reserve

  const handlePostAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!selectedWorkerId) { setFormError('Please select a worker'); return; }
    
    const amt = parseFloat(adjustmentAmount);
    if (isNaN(amt) || amt <= 0) { setFormError('Enter a valid positive amount'); return; }
    if (!adjustmentReason.trim()) { setFormError('Reason description is required'); return; }

    const targetWorker = workers.find(w => w.id === selectedWorkerId);
    if (!targetWorker) { setFormError('Worker not found'); return; }

    const multiplier = adjustmentType === 'Credit' ? 1 : -1;
    const finalBalance = targetWorker.walletBalance + (amt * multiplier);

    if (adjustmentType === 'Debit' && finalBalance < 0) {
      setFormError(`Insufficient balance. Worker only has ₦${targetWorker.walletBalance.toLocaleString()}`);
      return;
    }

    // Update worker state
    onUpdateWorker({
      ...targetWorker,
      walletBalance: finalBalance
    });

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: `Wallet Adjustment (${adjustmentType})`,
      details: `Manually ${adjustmentType === 'Credit' ? 'credited' : 'debited'} ₦${amt.toLocaleString()} to ${targetWorker.name} (${targetWorker.id}). Reason: ${adjustmentReason}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });

    setFormSuccess(`Wallet successfully adjusted by ₦${amt.toLocaleString()}`);
    setAdjustmentAmount('');
    setAdjustmentReason('');
    setSelectedWorkerId('');
  };

  const filteredWorkers = workers.filter(w => 
    w.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    w.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Platform Wallet & Liquidity</h1>
          <p className="text-sm text-muted-foreground">Monitor platform deposits, evaluate escrow reserve allocations, and post ledger adjustments.</p>
        </div>
      </div>

      {/* Stats Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-center text-muted-foreground text-xs font-semibold uppercase">
            <span>Platform Deposit Pool</span>
            <DollarSign className="size-4 text-primary" />
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold font-mono tracking-tight text-foreground">₦{platformLiquidityReserve.toLocaleString()}</span>
            <div className="text-sm text-muted-foreground mt-1.5 flex items-center gap-1">
              <span className="text-emerald-500 font-semibold flex items-center gap-0.5"><TrendingUp className="size-3" /> +15.4%</span>
              since last month
            </div>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-center text-muted-foreground text-xs font-semibold uppercase">
            <span>Worker Wallet Balance Pool</span>
            <ArrowUpRight className="size-4 text-emerald-500" />
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold font-mono tracking-tight text-foreground">₦{totalEarnedWorkerPool.toLocaleString()}</span>
            <span className="text-sm text-muted-foreground block mt-1.5">
              Liability to {workers.length} active registered earners
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-center text-muted-foreground text-xs font-semibold uppercase">
            <span>Pending Escrow Checked Pool</span>
            <ArrowDownRight className="size-4 text-amber-500" />
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold font-mono tracking-tight text-amber-500">₦{totalPendingWorkerPool.toLocaleString()}</span>
            <span className="text-sm text-muted-foreground block mt-1.5">
              Held in validation review queues
            </span>
          </div>
        </div>
      </div>

      {/* Adjustment Form & Worker List Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Ledger Adjustment Form (Col 5) */}
        <div className="lg:col-span-5 bg-card rounded-2xl p-6 shadow-sm h-fit">
          <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-1.5">
            <CreditCard className="size-4 text-primary" />
            Manual Ledger Adjustments
          </h3>

          <form onSubmit={handlePostAdjustment} className="space-y-4 text-sm font-sans">
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">Target Worker / Earner</label>
              <select
                value={selectedWorkerId}
                onChange={(e) => setSelectedWorkerId(e.target.value)}
                required
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
              >
                <option value="">-- Choose Worker --</option>
                {workers.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.id}) - ₦{w.walletBalance.toLocaleString()}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAdjustmentType('Credit')}
                className={`flex-1 py-2 text-sm font-bold rounded-xl border transition-all ${
                  adjustmentType === 'Credit'
                    ? 'bg-primary/10 text-primary border-primary/30'
                    : 'bg-card text-muted-foreground'
                }`}
              >
                <Plus className="inline size-3.5 mr-1" />
                Credit Balance
              </button>
              <button
                type="button"
                onClick={() => setAdjustmentType('Debit')}
                className={`flex-1 py-2 text-sm font-bold rounded-xl border transition-all ${
                  adjustmentType === 'Debit'
                    ? 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 border-rose-200 dark:border-rose-900/30'
                    : 'bg-card text-muted-foreground'
                }`}
              >
                <Minus className="inline size-3.5 mr-1" />
                Debit Balance
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">Adjustment Amount (NGN)</label>
              <input
                type="number"
                min="1"
                placeholder="1000"
                required
                value={adjustmentAmount}
                onChange={(e) => setAdjustmentAmount(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">Audit Explanation notes</label>
              <input
                type="text"
                placeholder="e.g. Compensation for campaign tracking discrepancy..."
                required
                value={adjustmentReason}
                onChange={(e) => setAdjustmentReason(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
              />
            </div>

            {formError && (
              <div className="text-sm text-rose-500 font-semibold">{formError}</div>
            )}
            {formSuccess && (
              <div className="text-sm text-emerald-600 font-semibold">{formSuccess}</div>
            )}

            <button
              type="submit"
              className="w-full bg-primary hover:bg-primary/95 text-primary-foreground font-bold text-sm py-2.5 rounded-xl shadow-sm transition-all cursor-pointer"
            >
              Post Ledger Entry
            </button>
          </form>
        </div>

        {/* Worker Balance Sheet Directory (Col 7) */}
        <div className="lg:col-span-7 bg-card rounded-2xl shadow-sm overflow-hidden h-[450px] flex flex-col justify-between">
          <div className="p-4 bg-muted/20 flex flex-col md:flex-row md:items-center justify-between gap-2">
            <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Earner Balances Ledger</h3>
            <div className="relative w-full max-w-[200px]">
              <Search className="absolute left-2.5 top-2 size-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search earner..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1 border-none rounded-xl text-sm bg-muted/40 focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border">
            {filteredWorkers.map(w => (
              <div key={w.id} className="p-4 flex items-center justify-between text-sm hover:bg-muted/10 transition-all">
                <div className="flex items-center gap-3">
                  <img src={w.avatar} alt="" className="size-8 rounded-full" />
                  <div>
                    <span className="font-semibold text-foreground block">{w.name}</span>
                    <span className="text-sm text-muted-foreground font-mono">{w.id}</span>
                  </div>
                </div>
                
                <div className="text-right">
                  <span className="font-bold font-mono text-foreground block">₦{w.walletBalance.toLocaleString()}</span>
                  {w.pendingBalance > 0 && (
                    <span className="text-sm text-amber-500 font-medium font-mono">
                      (₦{w.pendingBalance.toLocaleString()} pending)
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
