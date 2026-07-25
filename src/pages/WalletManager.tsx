import { useEffect, useState, type FormEvent } from 'react';
import {
  Search,
  CreditCard,
  Plus,
  Minus,
  Loader2,
  Lock,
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
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'BONUS', label: 'Bonus' },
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
    if (isNaN(amt) || amt <= 0) { setFormError('Enter a valid positive amount.'); return; }
    if (!adjustmentReason.trim()) { setFormError('A reason is required.'); return; }
    if (needsSecondApprover && !approverUuid.trim()) { setFormError('A second approver admin UUID is required for this amount.'); return; }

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

      setFormSuccess(`Ledger entry ${tx.uuid} posted successfully.`);
      setAdjustmentAmount('');
      setAdjustmentReason('');
      setApproverUuid('');
      setNeedsSecondApprover(false);

      // Refresh the wallet snapshot so the new balance is reflected.
      const refreshed = await workerApi.wallet(selectedWorker.uuid);
      setWalletDetail(refreshed);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DUAL_CONTROL_REQUIRED') {
        setNeedsSecondApprover(true);
        setFormError('This amount exceeds the dual-control threshold. Provide a second super_admin approver to proceed.');
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Wallet Adjustments</h1>
          <p className="text-sm text-muted-foreground">Search a worker, review their live wallet snapshot, and post manual ledger adjustments.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Worker search & directory (Col 5) */}
        <div className="lg:col-span-5 bg-card rounded-2xl shadow-sm overflow-hidden h-130 flex flex-col">
          <div className="p-4 bg-muted/20">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search worker by name, username, email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-2 border-none rounded-xl text-sm bg-muted/40 focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
              />
            </div>
          </div>

          {workersError && <div className="px-4 py-2 text-sm text-rose-500 font-semibold">{workersError}</div>}

          <div className="flex-1 overflow-y-auto divide-y divide-border">
            {workersLoading ? (
              <div className="flex justify-center py-10"><Loader2 className="size-5 animate-spin text-primary" /></div>
            ) : workers.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">No matching workers found.</div>
            ) : workers.map(w => (
              <div
                key={w.uuid}
                onClick={() => void loadWallet(w)}
                className={`p-4 flex items-center gap-3 text-sm hover:bg-muted/10 transition-all cursor-pointer ${selectedWorker?.uuid === w.uuid ? 'bg-primary/5' : ''}`}
              >
                <div className="size-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">
                  {initials(w.full_name)}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-foreground block truncate">{w.full_name}</span>
                  <span className="text-sm text-muted-foreground font-mono truncate block">{w.uuid}</span>
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">{w.standing}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Wallet snapshot + adjustment form (Col 7) */}
        <div className="lg:col-span-7 space-y-6">
          {!selectedWorker ? (
            <div className="bg-card rounded-2xl p-10 shadow-sm text-center text-sm text-muted-foreground">
              Select a worker from the directory to view their wallet and post an adjustment.
            </div>
          ) : walletLoading ? (
            <div className="bg-card rounded-2xl p-10 shadow-sm flex justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>
          ) : walletError ? (
            <div className="bg-card rounded-2xl p-6 shadow-sm text-sm text-rose-500 font-semibold">{walletError}</div>
          ) : walletDetail ? (
            <>
              <div className="bg-card rounded-2xl p-6 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading font-semibold text-sm text-foreground">{selectedWorker.full_name}'s Wallet</h3>
                  <span className={`inline-flex text-xs font-bold px-2 py-0.5 rounded-full ${walletDetail.wallet.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400'}`}>
                    {walletDetail.wallet.status === 'FROZEN' && <Lock className="size-3 mr-1 inline" />}
                    {walletDetail.wallet.status}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div className="bg-muted/20 rounded-xl p-3"><span className="text-muted-foreground block text-xs">Available</span><span className="font-bold font-mono">{walletDetail.wallet.available.formatted}</span></div>
                  <div className="bg-muted/20 rounded-xl p-3"><span className="text-muted-foreground block text-xs">Pending</span><span className="font-bold font-mono text-amber-500">{walletDetail.wallet.pending.formatted}</span></div>
                  <div className="bg-muted/20 rounded-xl p-3"><span className="text-muted-foreground block text-xs">Bonus</span><span className="font-bold font-mono">{walletDetail.wallet.bonus.formatted}</span></div>
                </div>
                <div className="text-sm text-muted-foreground">
                  Lifetime earned <strong className="text-foreground font-mono">₦{(walletDetail.wallet.lifetime_earned_kobo / 100).toLocaleString()}</strong> · withdrawn <strong className="text-foreground font-mono">₦{(walletDetail.wallet.lifetime_withdrawn_kobo / 100).toLocaleString()}</strong>
                </div>
              </div>

              <div className="bg-card rounded-2xl p-6 shadow-sm">
                <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-1.5">
                  <CreditCard className="size-4 text-primary" />
                  Manual Ledger Adjustment
                </h3>

                <form onSubmit={handlePostAdjustment} className="space-y-4 text-sm font-sans">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-muted-foreground uppercase">Bucket</label>
                    <select
                      value={bucket}
                      onChange={(e) => setBucket(e.target.value as LedgerBucket)}
                      className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                    >
                      {BUCKETS.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAdjustmentType('Credit')}
                      className={`flex-1 py-2 text-sm font-bold rounded-xl border transition-all cursor-pointer ${adjustmentType === 'Credit' ? 'bg-primary/10 text-primary border-primary/30' : 'bg-card text-muted-foreground'}`}
                    >
                      <Plus className="inline size-3.5 mr-1" /> Credit
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustmentType('Debit')}
                      className={`flex-1 py-2 text-sm font-bold rounded-xl border transition-all cursor-pointer ${adjustmentType === 'Debit' ? 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 border-rose-200 dark:border-rose-900/30' : 'bg-card text-muted-foreground'}`}
                    >
                      <Minus className="inline size-3.5 mr-1" /> Debit
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-muted-foreground uppercase">Adjustment Amount (NGN)</label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      placeholder="1000"
                      required
                      value={adjustmentAmount}
                      onChange={(e) => setAdjustmentAmount(e.target.value)}
                      className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-muted-foreground uppercase">Reason</label>
                    <input
                      type="text"
                      placeholder="e.g. Compensation for tracking discrepancy..."
                      required
                      value={adjustmentReason}
                      onChange={(e) => setAdjustmentReason(e.target.value)}
                      className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                    />
                  </div>

                  {needsSecondApprover && (
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Second Approver (super_admin) UUID</label>
                      <input
                        type="text"
                        placeholder="Admin UUID confirming this large adjustment"
                        value={approverUuid}
                        onChange={(e) => setApproverUuid(e.target.value)}
                        className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                      />
                    </div>
                  )}

                  {formError && <div className="text-sm text-rose-500 font-semibold">{formError}</div>}
                  {formSuccess && <div className="text-sm text-emerald-600 font-semibold">{formSuccess}</div>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-primary hover:bg-primary/95 disabled:opacity-40 text-primary-foreground font-bold text-sm py-2.5 rounded-xl shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {submitting && <Loader2 className="size-3.5 animate-spin" />}
                    Post Ledger Entry
                  </button>
                </form>
              </div>

              {walletDetail.recent_transactions.length > 0 && (
                <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
                  <div className="p-4 bg-muted/20"><h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Recent Transactions</h3></div>
                  <div className="divide-y divide-border text-sm">
                    {walletDetail.recent_transactions.map(t => (
                      <div key={t.uuid} className="p-3 flex justify-between items-center">
                        <span className="font-medium text-foreground">{t.description ?? t.type}</span>
                        <span className="text-xs text-muted-foreground font-mono">{t.created_at ? new Date(t.created_at).toLocaleString() : '—'}</span>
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
