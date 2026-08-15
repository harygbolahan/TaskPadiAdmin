import { useEffect, useState, type FormEvent } from 'react';
import {
  Search,
  CreditCard,
  Plus,
  Minus,
  Loader2,
  Lock,
  Wallet,
  Clock,
  Sparkles,
  ShieldCheck,
  History,
  AlertCircle
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { workerApi, type WorkerListItem, type WorkerWalletDetail } from '../lib/api/worker';
import { walletApi, type LedgerBucket } from '../lib/api/wallet';

interface WalletManagerProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

const BUCKETS: { value: LedgerBucket; label: string }[] = [
  { value: 'AVAILABLE', label: 'Available Wallet' },
  { value: 'PENDING', label: 'Pending Escrow' },
  { value: 'BONUS', label: 'Bonus Reward Pool' },
];

export default function WalletManager({ onAddAuditLog }: WalletManagerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [workers, setWorkers] = useState<WorkerListItem[]>([]);
  const [workersLoading, setWorkersLoading] = useState(false);
  const [workersError, setWorkersError] = useState('');

  const [selectedWorker, setSelectedWorker] = useState<WorkerListItem | null>(null);
  const [walletDetail, setWalletDetail] = useState<WorkerWalletDetail | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState('');

  // Adjustment form
  const [bucket, setBucket] = useState<LedgerBucket>('AVAILABLE');
  const [adjustmentType, setAdjustmentType] = useState<'Credit' | 'Debit'>('Credit');
  const [adjustmentAmount, setAdjustmentAmount] = useState('');
  const [adjustmentReason, setAdjustmentReason] = useState('');
  const [approverUuid, setApproverUuid] = useState('');
  const [needsSecondApprover, setNeedsSecondApprover] = useState(false);

  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm), 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setWorkersLoading(true);
      setWorkersError('');
      try {
        const result = await workerApi.list({ search: debouncedSearch || undefined, per_page: 10, sort: '-created_at' });
        if (!cancelled) setWorkers(result.data);
      } catch (err) {
        if (!cancelled) setWorkersError(errorMessage(err));
      } finally {
        if (!cancelled) setWorkersLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [debouncedSearch]);

  async function loadWallet(worker: WorkerListItem) {
    setSelectedWorker(worker);
    setWalletDetail(null);
    setWalletLoading(true);
    setWalletError('');
    setFormError('');
    setFormSuccess('');
    setNeedsSecondApprover(false);
    setApproverUuid('');
    try {
      const detail = await workerApi.wallet(worker.uuid);
      setWalletDetail(detail);
    } catch (err) {
      setWalletError(errorMessage(err));
    } finally {
      setWalletLoading(false);
    }
  }

  async function handlePostAdjustment(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!selectedWorker || !walletDetail) { setFormError('Select a worker first.'); return; }

    const amt = parseFloat(adjustmentAmount);
    if (isNaN(amt) || amt <= 0) { setFormError('Enter a valid positive amount in Naira.'); return; }
    if (!adjustmentReason.trim()) { setFormError('An explicit reason is required for audit logs.'); return; }
    if (needsSecondApprover && !approverUuid.trim()) { setFormError('A second approver admin UUID is required for dual control.'); return; }

    const amountKobo = Math.round(amt * 100) * (adjustmentType === 'Credit' ? 1 : -1);

    setSubmitting(true);
    try {
      const idempotencyKey = crypto.randomUUID();
      const tx = await walletApi.adjust(walletDetail.wallet.uuid, {
        bucket,
        amount_kobo: amountKobo,
        reason: adjustmentReason.trim(),
        approver_admin_uuid: needsSecondApprover ? approverUuid.trim() : undefined,
      }, idempotencyKey);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: `Wallet Adjustment (${adjustmentType})`,
        details: `${adjustmentType === 'Credit' ? 'Credited' : 'Debited'} ₦${amt.toLocaleString()} (${bucket}) for ${selectedWorker.full_name} (${selectedWorker.uuid}). Reason: ${adjustmentReason.trim()}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });

      setFormSuccess(`Ledger entry #${tx.uuid.slice(0, 8)} posted successfully.`);
      setAdjustmentAmount('');
      setAdjustmentReason('');
      setApproverUuid('');
      setNeedsSecondApprover(false);

      // Refresh wallet snapshot
      const refreshed = await workerApi.wallet(selectedWorker.uuid);
      setWalletDetail(refreshed);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DUAL_CONTROL_REQUIRED') {
        setNeedsSecondApprover(true);
        setFormError('This amount exceeds the dual-control threshold. Provide a second super_admin approver UUID to proceed.');
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">Worker Wallet & Ledger Management</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Search worker accounts, review live balance snapshots (Available, Pending, Bonus), and record manual ledger credits or debits.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Worker Directory Column (Col 5) */}
        <div className="lg:col-span-5 bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden h-[540px] flex flex-col">
          <div className="p-4 bg-muted/20 border-b border-border/30">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search worker by name, email, or UUID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-3 py-2.5 border-none rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 shadow-xs"
              />
            </div>
          </div>

          {workersError && <div className="p-4 text-xs font-bold text-rose-500 bg-rose-50">{workersError}</div>}

          <div className="flex-1 overflow-y-auto divide-y divide-border/20">
            {workersLoading ? (
              <div className="flex flex-col items-center justify-center py-16 gap-2">
                <Loader2 className="size-6 animate-spin text-primary" />
                <span className="text-xs font-medium text-muted-foreground">Searching worker accounts...</span>
              </div>
            ) : workers.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">No matching worker accounts found.</div>
            ) : workers.map((w) => {
              const isSelected = selectedWorker?.uuid === w.uuid;
              return (
                <div
                  key={w.uuid}
                  onClick={() => void loadWallet(w)}
                  className={`p-4 flex items-center justify-between gap-3 hover:bg-muted/30 transition-all cursor-pointer ${
                    isSelected ? 'bg-primary/10 border-l-4 border-primary' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-10 rounded-2xl bg-primary/10 text-primary font-bold text-sm flex items-center justify-center shrink-0 border border-primary/20">
                      {initials(w.full_name)}
                    </div>
                    <div className="min-w-0">
                      <span className="font-heading font-bold text-sm text-foreground block truncate">{w.full_name}</span>
                      <span className="text-xs text-muted-foreground font-mono truncate block">#{w.uuid.slice(0, 8)}</span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-muted text-muted-foreground shrink-0 uppercase tracking-wider">
                    {w.standing}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Wallet Snapshot & Ledger Form Column (Col 7) */}
        <div className="lg:col-span-7 space-y-6">
          {!selectedWorker ? (
            <div className="bg-card rounded-2xl p-12 shadow-sm border border-border/40 text-center space-y-3">
              <Wallet className="size-12 text-muted-foreground/30 mx-auto" />
              <div className="text-base font-bold text-foreground">No Worker Selected</div>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Select a worker account from the left directory to view their live wallet snapshot and post ledger adjustments.
              </p>
            </div>
          ) : walletLoading ? (
            <div className="bg-card rounded-2xl p-16 shadow-sm border border-border/40 flex flex-col items-center justify-center gap-3">
              <Loader2 className="size-8 animate-spin text-primary" />
              <span className="text-sm font-medium text-muted-foreground">Loading wallet snapshot...</span>
            </div>
          ) : walletError ? (
            <div className="bg-card rounded-2xl p-6 shadow-sm border border-rose-200 text-sm text-rose-500 font-semibold">
              {walletError}
            </div>
          ) : walletDetail ? (
            <>
              {/* Wallet Live Snapshot */}
              <div className="bg-card rounded-2xl p-5 sm:p-6 shadow-sm border border-border/40 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-heading font-bold text-base text-foreground">{selectedWorker.full_name}'s Wallet</h3>
                    <span className="text-xs text-muted-foreground font-mono block">UUID: #{selectedWorker.uuid}</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full border ${
                      walletDetail.wallet.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200/50'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border-rose-200/50'
                    }`}
                  >
                    {walletDetail.wallet.status === 'FROZEN' ? <Lock className="size-3.5" /> : <ShieldCheck className="size-3.5" />}
                    {walletDetail.wallet.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-muted/30 rounded-2xl p-4 border border-border/40 space-y-1">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block flex items-center gap-1">
                      <Wallet className="size-3 text-emerald-500" /> Available
                    </span>
                    <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400 text-lg block truncate">
                      {walletDetail.wallet.available.formatted}
                    </span>
                  </div>

                  <div className="bg-muted/30 rounded-2xl p-4 border border-border/40 space-y-1">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block flex items-center gap-1">
                      <Clock className="size-3 text-amber-500" /> Pending
                    </span>
                    <span className="font-bold font-mono text-amber-600 dark:text-amber-400 text-lg block truncate">
                      {walletDetail.wallet.pending.formatted}
                    </span>
                  </div>

                  <div className="bg-muted/30 rounded-2xl p-4 border border-border/40 space-y-1">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block flex items-center gap-1">
                      <Sparkles className="size-3 text-purple-500" /> Bonus
                    </span>
                    <span className="font-bold font-mono text-purple-600 dark:text-purple-400 text-lg block truncate">
                      {walletDetail.wallet.bonus.formatted}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border/30">
                  <span>Lifetime Earned: <strong className="text-foreground font-mono">₦{(walletDetail.wallet.lifetime_earned_kobo / 100).toLocaleString()}</strong></span>
                  <span>Lifetime Withdrawn: <strong className="text-foreground font-mono">₦{(walletDetail.wallet.lifetime_withdrawn_kobo / 100).toLocaleString()}</strong></span>
                </div>
              </div>

              {/* Manual Ledger Adjustment Form */}
              <div className="bg-card rounded-2xl p-5 sm:p-6 shadow-sm border border-border/40 space-y-4">
                <h3 className="font-heading font-bold text-sm text-foreground uppercase tracking-wider flex items-center gap-2">
                  <CreditCard className="size-4 text-primary" />
                  Manual Ledger Adjustment
                </h3>

                <form onSubmit={handlePostAdjustment} className="space-y-4 text-xs sm:text-sm">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-muted-foreground uppercase">Target Bucket</label>
                    <select
                      value={bucket}
                      onChange={(e) => setBucket(e.target.value as LedgerBucket)}
                      className="w-full p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-medium"
                    >
                      {BUCKETS.map((b) => (
                        <option key={b.value} value={b.value}>{b.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAdjustmentType('Credit')}
                      className={`flex-1 py-2.5 text-xs sm:text-sm font-bold rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        adjustmentType === 'Credit'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          : 'bg-muted/40 text-muted-foreground border-transparent'
                      }`}
                    >
                      <Plus className="size-4" /> Credit (+ Add Funds)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustmentType('Debit')}
                      className={`flex-1 py-2.5 text-xs sm:text-sm font-bold rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        adjustmentType === 'Debit'
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                          : 'bg-muted/40 text-muted-foreground border-transparent'
                      }`}
                    >
                      <Minus className="size-4" /> Debit (- Deduct Funds)
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-muted-foreground uppercase">Adjustment Amount (NGN ₦)</label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      placeholder="e.g. 1000"
                      required
                      value={adjustmentAmount}
                      onChange={(e) => setAdjustmentAmount(e.target.value)}
                      className="w-full p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-muted-foreground uppercase">Reason for Adjustment</label>
                    <input
                      type="text"
                      placeholder="e.g. Manual compensation for failed automated payout..."
                      required
                      value={adjustmentReason}
                      onChange={(e) => setAdjustmentReason(e.target.value)}
                      className="w-full p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>

                  {needsSecondApprover && (
                    <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/50 rounded-xl space-y-1.5">
                      <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 text-xs font-bold">
                        <AlertCircle className="size-4 shrink-0" /> Dual-Control Confirmation Required
                      </div>
                      <label className="text-[11px] font-bold text-muted-foreground uppercase block">Second Super Admin Approver UUID</label>
                      <input
                        type="text"
                        placeholder="Paste second admin UUID..."
                        value={approverUuid}
                        onChange={(e) => setApproverUuid(e.target.value)}
                        className="w-full p-2.5 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-amber-500/45 border-none font-mono"
                      />
                    </div>
                  )}

                  {formError && <div className="text-xs font-bold text-rose-500 bg-rose-50 p-3 rounded-xl">{formError}</div>}
                  {formSuccess && <div className="text-xs font-bold text-emerald-600 bg-emerald-50 p-3 rounded-xl">{formSuccess}</div>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-primary hover:bg-primary/95 disabled:opacity-40 text-primary-foreground font-bold text-xs sm:text-sm py-2.5 rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 border-none"
                  >
                    {submitting && <Loader2 className="size-4 animate-spin" />}
                    Post Manual Ledger Entry
                  </button>
                </form>
              </div>

              {/* Recent Wallet Transactions */}
              {walletDetail.recent_transactions.length > 0 && (
                <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden space-y-2 p-5">
                  <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                    <History className="size-4 text-primary" />
                    Recent Wallet Transactions
                  </h3>
                  <div className="divide-y divide-border/20 text-xs sm:text-sm">
                    {walletDetail.recent_transactions.map((t) => (
                      <div key={t.uuid} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <span className="font-semibold text-foreground block">{t.description ?? t.type}</span>
                          <span className="text-xs text-muted-foreground font-mono">ID: #{t.uuid.slice(0, 8)}</span>
                        </div>
                        <span className="text-xs text-muted-foreground font-mono shrink-0">
                          {t.created_at ? new Date(t.created_at).toLocaleString() : '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
