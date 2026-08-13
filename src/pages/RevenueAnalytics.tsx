import { useEffect, useState } from 'react';
import {
  DollarSign,
  Lock,
  Gift,
  Wallet,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Building2,
  Handshake
} from 'lucide-react';
import { motion } from 'framer-motion';
import TrendChart from '../components/TrendChart';
import { ApiError } from '../lib/apiClient';
import { reportApi, type FinancialSummaryReport, type WithdrawalPayoutReport, type IntegrationProfitReport } from '../lib/api/report';
import { dashboardApi } from '../lib/api/dashboard';
import { ledgerApi, type LedgerReconciliation } from '../lib/api/ledger';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function formatKobo(kobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
  }).format(kobo / 100);
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

const containerVariants = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' as const, when: 'beforeChildren', staggerChildren: 0.08 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
};

export default function RevenueAnalytics() {
  const [dateFrom, setDateFrom] = useState(isoDaysAgo(30));
  const [dateTo, setDateTo] = useState(isoDaysAgo(0));

  const [financial, setFinancial] = useState<FinancialSummaryReport | null>(null);
  const [payout, setPayout] = useState<WithdrawalPayoutReport | null>(null);
  const [integrationProfit, setIntegrationProfit] = useState<IntegrationProfitReport | null>(null);
  const [reconciliation, setReconciliation] = useState<LedgerReconciliation | null>(null);
  const [sparklineData, setSparklineData] = useState<number[]>([]);
  const [sparklineLabels, setSparklineLabels] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [financialResult, payoutResult, reconciliationResult, widgets] = await Promise.all([
          reportApi.view('financial_summary', { date_from: dateFrom, date_to: dateTo }),
          reportApi.view('withdrawal_payout', { date_from: dateFrom, date_to: dateTo }),
          ledgerApi.reconciliation(),
          dashboardApi.widget('earnings_flow'),
        ]);
        if (cancelled) return;
        setFinancial(financialResult);
        setPayout(payoutResult);
        setReconciliation(reconciliationResult);
        setSparklineData(widgets.sparkline_7d.map(d => d.approved_kobo / 100));
        setSparklineLabels(widgets.sparkline_7d.map(d => new Date(d.date).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' })));
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [dateFrom, dateTo]);

  // Integration Profit is a lifetime cumulative report (backend ignores date
  // params for it), so it's fetched once and isn't tied to the date-range state.
  const [integrationProfitLoading, setIntegrationProfitLoading] = useState(true);
  const [integrationProfitError, setIntegrationProfitError] = useState('');
  useEffect(() => {
    let cancelled = false;
    async function loadIntegrationProfit() {
      setIntegrationProfitLoading(true);
      setIntegrationProfitError('');
      try {
        const result = await reportApi.view('integration_profit');
        if (!cancelled) setIntegrationProfit(result);
      } catch (err) {
        if (!cancelled) setIntegrationProfitError(errorMessage(err));
      } finally {
        if (!cancelled) setIntegrationProfitLoading(false);
      }
    }
    void loadIntegrationProfit();
    return () => { cancelled = true; };
  }, []);

  const avgSlaHours = payout ? (payout.avg_approval_sla_seconds / 3600) : 0;
  const postingsTotal = financial ? financial.postings_by_type.reduce((sum, p) => sum + Math.abs(p.total_kobo), 0) || 1 : 1;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Revenue & Cost Analytics</h1>
          <p className="text-sm text-muted-foreground">The platform's real cost side — ledger postings, withdrawal payouts and fees — sourced from the live financial/withdrawal-payout reports, plus the margin TaskFarm keeps from integration-sourced task types (below). There is still no advertiser-revenue domain in this backend, so this reads platform fees earned and integration profit as the revenue proxy, not advertiser billing.</p>
        </div>
        <div className="bg-card rounded-xl p-3 flex items-center gap-2 shadow-xs text-sm">
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="border-none bg-muted/40 rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary/45" />
          <span className="text-muted-foreground">to</span>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="border-none bg-muted/40 rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary/45" />
        </div>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      {reconciliation && (
        <div className={`rounded-2xl p-4 flex items-center gap-2 text-sm font-semibold ${reconciliation.balanced ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400'}`}>
          {reconciliation.balanced ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}
          Ledger is {reconciliation.balanced ? 'balanced' : `out of balance (${reconciliation.drift.length} drift entries)`}
        </div>
      )}

      {loading && !financial ? (
        <div className="text-center py-16"><Loader2 className="size-6 animate-spin text-primary inline" /></div>
      ) : financial && payout ? (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Fees Earned</span>
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500"><DollarSign className="size-4.5" /></div>
              </div>
              <span className="text-2xl font-bold tracking-tight font-heading mt-4 block">{formatKobo(financial.fees_earned_kobo)}</span>
              <p className="text-xs text-muted-foreground mt-2">SYSTEM_FEES ledger balance for this range</p>
            </motion.div>

            <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Withdrawal Volume</span>
                <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-500"><Wallet className="size-4.5" /></div>
              </div>
              <span className="text-2xl font-bold tracking-tight font-heading mt-4 block">{formatKobo(payout.volume_kobo)}</span>
              <p className="text-xs text-muted-foreground mt-2">{payout.count} withdrawals · {payout.reversals} reversed</p>
            </motion.div>

            <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Escrow Balance</span>
                <div className="p-2.5 rounded-xl bg-primary/10 text-primary"><Lock className="size-4.5" /></div>
              </div>
              <span className="text-2xl font-bold tracking-tight font-heading mt-4 block">{formatKobo(financial.escrow_balance_kobo)}</span>
              <p className="text-xs text-muted-foreground mt-2">Task rewards still locked, unreleased</p>
            </motion.div>

            <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Bonus Liability</span>
                <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500"><Gift className="size-4.5" /></div>
              </div>
              <span className="text-2xl font-bold tracking-tight font-heading mt-4 block">{formatKobo(financial.bonus_liability_kobo)}</span>
              <p className="text-xs text-muted-foreground mt-2">Avg approval SLA: {avgSlaHours.toFixed(1)}h</p>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <motion.div variants={itemVariants} className="lg:col-span-3 bg-card rounded-2xl p-6 shadow-sm space-y-4">
              <div>
                <h3 className="font-heading font-semibold text-base">Approved Earnings (7 days)</h3>
                <p className="text-sm text-muted-foreground mt-0.5">Real daily approved-reward totals — the same widget the Dashboard uses</p>
              </div>
              <TrendChart id="revenue-earnings" data={sparklineData} labels={sparklineLabels} strokeColor="#10b981" fillColor="rgba(16, 185, 129, 0.08)" isCurrency />
            </motion.div>

            <motion.div variants={itemVariants} className="lg:col-span-2 bg-card rounded-2xl p-6 shadow-sm space-y-4">
              <h3 className="font-heading font-semibold text-base">Ledger Postings by Type</h3>
              <div className="space-y-3">
                {financial.postings_by_type.map(p => {
                  const pct = Math.round((Math.abs(p.total_kobo) / postingsTotal) * 100);
                  return (
                    <div key={p.type} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground font-mono">{p.type}</span>
                        <span className="font-bold font-mono text-foreground">{formatKobo(p.total_kobo)}</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} className="bg-primary h-full rounded-full" />
                      </div>
                      <span className="text-xs text-muted-foreground">{p.leg_count} legs</span>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>

          {/* Withdrawal failures by bank */}
          <motion.div variants={itemVariants} className="bg-card rounded-2xl shadow-sm overflow-hidden">
            <div className="p-6 pb-0 flex items-center justify-between">
              <div>
                <h3 className="font-heading font-semibold text-base">Withdrawal Failures by Bank</h3>
                <p className="text-sm text-muted-foreground mt-0.5">Failed payout attempts, grouped by destination bank, for this range</p>
              </div>
              <Building2 className="size-4.5 text-muted-foreground" />
            </div>
            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Bank</th>
                    <th className="p-4 text-right pr-6">Failures</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payout.failures_by_bank.length === 0 ? (
                    <tr><td colSpan={2} className="p-8 text-center text-sm text-muted-foreground">No payout failures in this range.</td></tr>
                  ) : (
                    payout.failures_by_bank.map(f => (
                      <tr key={f.bank} className="hover:bg-muted/20 transition-all">
                        <td className="p-4 font-semibold text-sm text-foreground">{f.bank}</td>
                        <td className="p-4 text-right pr-6 font-bold font-mono text-rose-500">{f.failures}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        </>
      ) : null}

      {/* Integration Profit — lifetime cumulative report, independent of the date-range/financial-summary state above */}
      <motion.div variants={itemVariants} initial="hidden" animate="visible" className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="p-6 pb-0 flex items-center justify-between">
          <div>
            <h3 className="font-heading font-semibold text-base">Integration Profit</h3>
            <p className="text-sm text-muted-foreground mt-0.5">
              Per task-type breakdown of what TaskFarm keeps versus pays out on tasks sourced from integration
              partners like CampaignHQ — a lifetime cumulative total since launch, not limited to the date range above.
            </p>
          </div>
          <Handshake className="size-4.5 text-muted-foreground" />
        </div>
        <div className="mt-4">
          {integrationProfitLoading ? (
            <div className="text-center py-10"><Loader2 className="size-5 animate-spin text-primary inline" /></div>
          ) : integrationProfitError ? (
            <div className="p-6 text-sm text-rose-500 font-semibold">{integrationProfitError}</div>
          ) : integrationProfit ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Task Type</th>
                    <th className="p-4">Rate Source</th>
                    <th className="p-4">Keep Type</th>
                    <th className="p-4 text-right">Keep Value</th>
                    <th className="p-4 text-right">Received</th>
                    <th className="p-4 text-right">Paid to Workers</th>
                    <th className="p-4 text-right pr-6">Kept as Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {integrationProfit.by_task_type.length === 0 ? (
                    <tr><td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">No integration-sourced task types have earned profit yet.</td></tr>
                  ) : (
                    integrationProfit.by_task_type.map((row) => (
                      <tr key={row.type} className="hover:bg-muted/20 transition-all">
                        <td className="p-4">
                          <span className="font-semibold text-sm text-foreground block">{row.name}</span>
                          <span className="text-xs font-mono text-muted-foreground">{row.type}</span>
                        </td>
                        <td className="p-4 text-xs">
                          <span className={`font-bold px-2.5 py-0.5 rounded-full ${row.rate_source === 'sync' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                            {row.rate_source === 'sync' ? 'Sync' : 'Fixed'}
                          </span>
                        </td>
                        <td className="p-4 text-xs text-muted-foreground capitalize">{row.platform_keep_type}</td>
                        <td className="p-4 text-right font-mono text-foreground">
                          {row.platform_keep_type === 'percentage' ? `${row.platform_keep_value}%` : formatKobo(row.platform_keep_value)}
                        </td>
                        <td className="p-4 text-right font-mono text-foreground">{formatKobo(row.received_kobo)}</td>
                        <td className="p-4 text-right font-mono text-muted-foreground">{formatKobo(row.worker_paid_kobo)}</td>
                        <td className="p-4 text-right pr-6 font-bold font-mono text-emerald-600 dark:text-emerald-400">{formatKobo(row.platform_kept_kobo)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                {integrationProfit.by_task_type.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-border bg-muted/20 font-bold">
                      <td className="p-4 text-sm text-foreground" colSpan={4}>Total</td>
                      <td className="p-4 text-right font-mono text-foreground">{formatKobo(integrationProfit.total_received_kobo)}</td>
                      <td className="p-4 text-right font-mono text-muted-foreground">{formatKobo(integrationProfit.total_worker_paid_kobo)}</td>
                      <td className="p-4 text-right pr-6 font-mono text-emerald-600 dark:text-emerald-400">{formatKobo(integrationProfit.total_platform_kept_kobo)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          ) : null}
        </div>
      </motion.div>
    </motion.div>
  );
}
