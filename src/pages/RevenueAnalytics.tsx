import { useState } from 'react';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Percent,
  Wallet,
  Award,
  GitMerge,
  Building2,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import TrendChart from '../components/TrendChart';
import type { Advertiser, Withdrawal, LedgerEntry, DepositLog } from '../types/admin';

interface RevenueAnalyticsProps {
  advertisers: Advertiser[];
  withdrawals: Withdrawal[];
  ledgerLogs: LedgerEntry[];
  depositLogs: DepositLog[];
}

type TimeFilter = 'Today' | '7 Days' | '30 Days' | '90 Days' | '1 Year';

export default function RevenueAnalytics({
  advertisers,
  withdrawals,
  ledgerLogs,
  depositLogs
}: RevenueAnalyticsProps) {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('30 Days');

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0
    }).format(val);
  };

  // Revenue: cumulative advertiser campaign spend
  const totalRevenue = advertisers.reduce((sum, a) => sum + a.totalSpent, 0);

  // Costs: money paid out to workers, broken down by ledger entry type
  const totalEarningsPaid = ledgerLogs.filter(l => l.type === 'Earning').reduce((sum, l) => sum + l.amount, 0);
  const totalBonusesPaid = ledgerLogs.filter(l => l.type === 'Bonus').reduce((sum, l) => sum + l.amount, 0);
  const totalReferralPaid = ledgerLogs.filter(l => l.type === 'Referral Commission').reduce((sum, l) => sum + l.amount, 0);
  const totalWithdrawalFees = withdrawals.reduce((sum, w) => sum + w.fee, 0);
  const totalCosts = totalEarningsPaid + totalBonusesPaid + totalReferralPaid;

  const netProfit = totalRevenue - totalCosts;
  const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  const pendingWithdrawalsSum = withdrawals.filter(w => w.status === 'Pending').reduce((sum, w) => sum + w.amount, 0);
  const completedDeposits = depositLogs.filter(d => d.status === 'Completed').reduce((sum, d) => sum + d.amount, 0);

  const topAdvertisers = [...advertisers].sort((a, b) => b.totalSpent - a.totalSpent);

  // Cost breakdown for the mix bar
  const costBuckets = [
    { label: 'Worker Task Earnings', value: totalEarningsPaid, color: 'bg-primary' },
    { label: 'Bonuses & Streaks', value: totalBonusesPaid, color: 'bg-amber-500' },
    { label: 'Referral Commissions', value: totalReferralPaid, color: 'bg-blue-500' }
  ];
  const costTotal = costBuckets.reduce((sum, b) => sum + b.value, 0) || 1;

  // Mock series generator anchored to real totals (same convention as Dashboard trend charts)
  const getChartData = (filter: TimeFilter) => {
    const filters = {
      'Today': {
        labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
        revenue: [12000, 28000, 45000, 62000, 78000, 91000, totalRevenue],
        costs: [4000, 9000, 15000, 21000, 26000, 30000, totalCosts]
      },
      '7 Days': {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        revenue: [totalRevenue * 0.62, totalRevenue * 0.7, totalRevenue * 0.78, totalRevenue * 0.83, totalRevenue * 0.91, totalRevenue * 0.96, totalRevenue],
        costs: [totalCosts * 0.55, totalCosts * 0.64, totalCosts * 0.72, totalCosts * 0.8, totalCosts * 0.88, totalCosts * 0.95, totalCosts]
      },
      '30 Days': {
        labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
        revenue: [totalRevenue * 0.4, totalRevenue * 0.62, totalRevenue * 0.81, totalRevenue],
        costs: [totalCosts * 0.35, totalCosts * 0.58, totalCosts * 0.8, totalCosts]
      },
      '90 Days': {
        labels: ['May', 'Jun', 'Jul'],
        revenue: [totalRevenue * 0.45, totalRevenue * 0.74, totalRevenue],
        costs: [totalCosts * 0.4, totalCosts * 0.7, totalCosts]
      },
      '1 Year': {
        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
        revenue: [totalRevenue * 0.22, totalRevenue * 0.48, totalRevenue * 0.76, totalRevenue],
        costs: [totalCosts * 0.18, totalCosts * 0.44, totalCosts * 0.72, totalCosts]
      }
    };
    return filters[filter];
  };

  const chartData = getChartData(timeFilter);

  const containerVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, ease: "easeOut", when: "beforeChildren", staggerChildren: 0.08 }
    }
  };
  const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" } }
  };

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Revenue & Profit Analytics</h1>
          <p className="text-sm text-muted-foreground">Track advertiser revenue against worker payouts to monitor platform margins and cash flow.</p>
        </div>
        <div className="bg-card rounded-xl p-1 flex gap-1 shadow-xs relative overflow-x-auto max-w-full">
          {(['Today', '7 Days', '30 Days', '90 Days', '1 Year'] as TimeFilter[]).map((filter) => {
            const isActive = timeFilter === filter;
            return (
              <button
                key={filter}
                onClick={() => setTimeFilter(filter)}
                className={`relative px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-200 z-10 whitespace-nowrap ${
                  isActive ? 'text-primary-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="revenueActiveFilter"
                    className="absolute inset-0 bg-primary rounded-lg -z-10"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                {filter}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Revenue</span>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500">
              <DollarSign className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl font-bold tracking-tight font-heading">{formatCurrency(totalRevenue)}</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span className="text-emerald-500 font-semibold flex items-center gap-0.5 bg-emerald-500/10 px-1.5 py-0.5 rounded-md">
                <ArrowUpRight className="size-3.5" />
                {formatCurrency(completedDeposits)}
              </span>
              <span>settled deposits</span>
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Payouts</span>
            <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-500">
              <Wallet className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl font-bold tracking-tight font-heading">{formatCurrency(totalCosts)}</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span className="text-rose-500 font-semibold flex items-center gap-0.5 bg-rose-500/10 px-1.5 py-0.5 rounded-md">
                <ArrowDownRight className="size-3.5" />
                {formatCurrency(pendingWithdrawalsSum)}
              </span>
              <span>pending payout</span>
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Net Profit</span>
            <div className={`p-2.5 rounded-xl ${netProfit >= 0 ? 'bg-primary/10 text-primary' : 'bg-rose-500/10 text-rose-500'}`}>
              {netProfit >= 0 ? <TrendingUp className="size-4.5" /> : <TrendingDown className="size-4.5" />}
            </div>
          </div>
          <div className="mt-4">
            <span className={`text-2xl font-bold tracking-tight font-heading ${netProfit >= 0 ? 'text-foreground' : 'text-rose-500'}`}>
              {formatCurrency(netProfit)}
            </span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span>Revenue minus worker payouts</span>
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Profit Margin</span>
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-500">
              <Percent className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl font-bold tracking-tight font-heading">{profitMargin.toFixed(1)}%</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span>Withdrawal fees collected: <strong className="text-foreground font-mono">{formatCurrency(totalWithdrawalFees)}</strong></span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Trend + Cost Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <motion.div variants={itemVariants} className="lg:col-span-3 bg-card rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-heading font-semibold text-base">Revenue vs Payouts</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Advertiser spend against worker cost obligations</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2 rounded-full bg-emerald-500" />Revenue</span>
              <span className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2 rounded-full bg-rose-400" />Payouts</span>
            </div>
          </div>
          <TrendChart id="revenue" data={chartData.revenue} labels={chartData.labels} strokeColor="#10b981" fillColor="rgba(16, 185, 129, 0.08)" isCurrency />
          <div className="pt-2 border-t border-border/70">
            <TrendChart id="costs" data={chartData.costs} labels={chartData.labels} strokeColor="#fb7185" fillColor="rgba(251, 113, 133, 0.08)" isCurrency />
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="lg:col-span-2 bg-card rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="font-heading font-semibold text-base">Payout Cost Breakdown</h3>
          <div className="space-y-4">
            {costBuckets.map(bucket => {
              const pct = Math.round((bucket.value / costTotal) * 100);
              return (
                <div key={bucket.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground font-medium">{bucket.label}</span>
                    <span className="font-bold font-mono text-foreground">{formatCurrency(bucket.value)}</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, delay: 0.1 }}
                      className={`${bucket.color} h-full rounded-full`}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">{pct}% of total payouts</span>
                </div>
              );
            })}
          </div>

          <div className="border-t border-border/70 pt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="bg-muted/40 rounded-xl p-3.5 space-y-1">
              <span className="text-muted-foreground text-xs flex items-center gap-1"><Award className="size-3.5" />Bonuses</span>
              <div className="font-bold font-mono text-foreground">{formatCurrency(totalBonusesPaid)}</div>
            </div>
            <div className="bg-muted/40 rounded-xl p-3.5 space-y-1">
              <span className="text-muted-foreground text-xs flex items-center gap-1"><GitMerge className="size-3.5" />Referrals</span>
              <div className="font-bold font-mono text-foreground">{formatCurrency(totalReferralPaid)}</div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Revenue by Advertiser */}
      <motion.div variants={itemVariants} className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="p-6 pb-0 flex items-center justify-between">
          <div>
            <h3 className="font-heading font-semibold text-base">Revenue by Advertiser</h3>
            <p className="text-sm text-muted-foreground mt-0.5">Cumulative campaign spend ranked by top sponsors</p>
          </div>
          <Building2 className="size-4.5 text-muted-foreground" />
        </div>
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Advertiser</th>
                <th className="p-4 text-center">Active Campaigns</th>
                <th className="p-4 text-right">Wallet Balance</th>
                <th className="p-4 text-right">Total Spent</th>
                <th className="p-4">Revenue Share</th>
                <th className="p-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {topAdvertisers.map(adv => {
                const share = totalRevenue > 0 ? (adv.totalSpent / totalRevenue) * 100 : 0;
                return (
                  <tr key={adv.id} className="hover:bg-muted/20 transition-all">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img src={adv.avatar} alt={adv.name} className="size-8 rounded-full object-cover bg-slate-200" />
                        <div>
                          <span className="font-semibold text-sm text-foreground block">{adv.name}</span>
                          <span className="text-xs text-muted-foreground font-mono">{adv.id}</span>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-center font-mono text-sm text-foreground">{adv.activeCampaignsCount}</td>
                    <td className="p-4 text-right font-mono text-sm text-foreground">{formatCurrency(adv.balance)}</td>
                    <td className="p-4 text-right font-bold font-mono text-sm text-foreground">{formatCurrency(adv.totalSpent)}</td>
                    <td className="p-4 w-40">
                      <div className="flex items-center gap-2">
                        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                          <div className="bg-primary h-full rounded-full" style={{ width: `${share}%` }} />
                        </div>
                        <span className="text-xs font-mono text-muted-foreground shrink-0">{share.toFixed(0)}%</span>
                      </div>
                    </td>
                    <td className="p-4 text-center">
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                        adv.status === 'Active' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/20'
                      }`}>
                        <span className={`size-1.5 rounded-full ${adv.status === 'Active' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                        {adv.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </motion.div>
    </motion.div>
  );
}
