import { useEffect, useState } from 'react';
import {
  Users,
  UserPlus,
  ShieldCheck,
  Zap,
  Landmark,
  Repeat,
  Globe2,
  Loader2
} from 'lucide-react';
import { motion } from 'framer-motion';
import TrendChart from '../components/TrendChart';
import { ApiError } from '../lib/apiClient';
import { reportApi, type WorkerGrowthReport } from '../lib/api/report';
import { workerApi, type WorkerListItem } from '../lib/api/worker';
import { kycApi } from '../lib/api/kyc';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function metaTotal(meta: Record<string, unknown>): number {
  const pagination = meta.pagination as Record<string, unknown> | undefined;
  return typeof pagination?.total === 'number' ? pagination.total : 0;
}

const SAMPLE_SIZE = 100;

const containerVariants = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' as const, when: 'beforeChildren', staggerChildren: 0.08 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
};

export default function UserGrowthAnalytics() {
  const [dateFrom, setDateFrom] = useState(isoDaysAgo(30));
  const [dateTo, setDateTo] = useState(isoDaysAgo(0));

  const [growth, setGrowth] = useState<WorkerGrowthReport | null>(null);
  const [totalWorkers, setTotalWorkers] = useState(0);
  const [kycApproved, setKycApproved] = useState(0);
  const [sample, setSample] = useState<WorkerListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [growthResult, totalResult, sampleResult, kycResult] = await Promise.all([
          reportApi.view('worker_growth', { date_from: dateFrom, date_to: dateTo }),
          workerApi.list({ per_page: 1 }),
          workerApi.list({ registered_from: dateFrom, registered_to: dateTo, sort: '-created_at', per_page: SAMPLE_SIZE }),
          kycApi.list({ status: 'APPROVED', page: 1 }),
        ]);
        if (cancelled) return;
        setGrowth(growthResult);
        setTotalWorkers(totalResult.pageInfo?.total ?? 0);
        setSample(sampleResult.data);
        setKycApproved(metaTotal(kycResult.meta));
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [dateFrom, dateTo]);

  const kycRate = totalWorkers > 0 ? (kycApproved / totalWorkers) * 100 : 0;

  // Daily signup bucketing over the bounded recent sample (no per-day signup endpoint exists).
  const dayBuckets = new Map<string, number>();
  for (const w of sample) {
    if (!w.created_at) continue;
    const day = w.created_at.slice(0, 10);
    dayBuckets.set(day, (dayBuckets.get(day) ?? 0) + 1);
  }
  const sortedDays = [...dayBuckets.keys()].sort();
  const signupLabels = sortedDays.map(d => new Date(d).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' }));
  const signupCounts = sortedDays.map(d => dayBuckets.get(d) ?? 0);

  const countryMap = new Map<string, number>();
  for (const w of sample) {
    const key = w.country_code ?? 'Unknown';
    countryMap.set(key, (countryMap.get(key) ?? 0) + 1);
  }
  const countryDistribution = [...countryMap.entries()]
    .map(([country, count]) => ({ country, count, pct: sample.length > 0 ? (count / sample.length) * 100 : 0 }))
    .sort((a, b) => b.count - a.count);

  const levelMap = new Map<number, number>();
  for (const w of sample) levelMap.set(w.level, (levelMap.get(w.level) ?? 0) + 1);
  const levelDistribution = [...levelMap.entries()]
    .map(([level, count]) => ({ level, count, pct: sample.length > 0 ? (count / sample.length) * 100 : 0 }))
    .sort((a, b) => a.level - b.level);

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-heading font-bold tracking-tight">Worker Growth & Acquisition Analytics</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
            Monitor new worker signups, account activation rates, bank verification conversions, and earner retention across regions.
          </p>
        </div>
        <div className="bg-card rounded-xl p-2.5 sm:p-3 flex items-center gap-2 shadow-xs text-xs sm:text-sm shrink-0 self-stretch sm:self-auto justify-between sm:justify-start border border-border/60">
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="border-none bg-muted/40 rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary/45" />
          <span className="text-muted-foreground">to</span>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="border-none bg-muted/40 rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary/45" />
        </div>
      </div>

      {error && <div className="text-xs sm:text-sm text-rose-500 font-semibold">{error}</div>}

      {loading && !growth ? (
        <div className="text-center py-16"><Loader2 className="size-6 animate-spin text-primary inline" /></div>
      ) : growth ? (
        <>
          {/* KPI Row - 2 columns on mobile, 4 on desktop */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
            <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-3.5 sm:p-5 md:p-6 shadow-sm border border-border/40 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate">New Signups</span>
                <div className="p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl bg-emerald-500/10 text-emerald-500 shrink-0"><UserPlus className="size-3.5 sm:size-4.5" /></div>
              </div>
              <div className="mt-2.5 sm:mt-4">
                <span className="text-base sm:text-2xl lg:text-3xl font-bold tracking-tight font-heading block truncate">{growth.signups.toLocaleString()}</span>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-2 truncate">{growth.email_activated} email-activated in range</p>
              </div>
            </motion.div>

            <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-3.5 sm:p-5 md:p-6 shadow-sm border border-border/40 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate">Activation Rate</span>
                <div className="p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl bg-amber-500/10 text-amber-500 shrink-0"><Zap className="size-3.5 sm:size-4.5" /></div>
              </div>
              <div className="mt-2.5 sm:mt-4">
                <span className="text-base sm:text-2xl lg:text-3xl font-bold tracking-tight font-heading block truncate">{growth.activation_rate.toFixed(1)}%</span>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-2 truncate">Activated within range</p>
              </div>
            </motion.div>

            <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-3.5 sm:p-5 md:p-6 shadow-sm border border-border/40 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate">Bank Verification</span>
                <div className="p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl bg-blue-500/10 text-blue-500 shrink-0"><Landmark className="size-3.5 sm:size-4.5" /></div>
              </div>
              <div className="mt-2.5 sm:mt-4">
                <span className="text-base sm:text-2xl lg:text-3xl font-bold tracking-tight font-heading block truncate">{growth.bank_conversion_rate.toFixed(1)}%</span>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-2 truncate">{growth.verified_bank_conversions} verified bank accounts</p>
              </div>
            </motion.div>

            <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-3.5 sm:p-5 md:p-6 shadow-sm border border-border/40 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate">Earner Retention</span>
                <div className="p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl bg-purple-500/10 text-purple-500 shrink-0"><Repeat className="size-3.5 sm:size-4.5" /></div>
              </div>
              <div className="mt-2.5 sm:mt-4">
                <span className="text-base sm:text-2xl lg:text-3xl font-bold tracking-tight font-heading block truncate">{growth.retention_rate.toFixed(1)}%</span>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-2 truncate">Active after first week</p>
              </div>
            </motion.div>
          </div>

          {/* KYC banner */}
          <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border border-border/40">
            <div className="flex items-center gap-3">
              <div className="p-2 sm:p-2.5 rounded-lg sm:rounded-xl bg-emerald-500/10 text-emerald-500 shrink-0"><ShieldCheck className="size-4 sm:size-4.5" /></div>
              <div>
                <span className="text-xs sm:text-sm font-semibold text-foreground block">{kycApproved.toLocaleString()} of {totalWorkers.toLocaleString()} workers identity-verified (KYC)</span>
                <span className="text-[11px] sm:text-xs text-muted-foreground">Platform-wide government ID verification coverage across all registered workers</span>
              </div>
            </div>
            <span className="text-xl sm:text-2xl font-bold font-heading text-emerald-600 dark:text-emerald-400 shrink-0 self-end sm:self-auto">{kycRate.toFixed(1)}%</span>
          </motion.div>

          {/* Trend + distributions */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-6">
            <motion.div variants={itemVariants} className="lg:col-span-3 bg-card rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm space-y-3 sm:space-y-4 border border-border/40">
              <div>
                <h3 className="font-heading font-semibold text-sm sm:text-base">Daily Worker Registrations</h3>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Daily signup counts over recent worker registrations in this range</p>
              </div>
              {signupCounts.length > 0 ? (
                <TrendChart id="signups" data={signupCounts} labels={signupLabels} strokeColor="var(--primary)" fillColor="rgba(16, 185, 129, 0.08)" />
              ) : (
                <p className="text-xs sm:text-sm text-muted-foreground text-center py-12">No signups in this range.</p>
              )}
            </motion.div>

            <motion.div variants={itemVariants} className="lg:col-span-2 bg-card rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm space-y-3 sm:space-y-4 border border-border/40">
              <div className="flex items-center gap-1.5">
                <Globe2 className="size-4 sm:size-4.5 text-muted-foreground" />
                <h3 className="font-heading font-semibold text-sm sm:text-base">Worker Distribution by Country</h3>
              </div>
              <div className="space-y-3">
                {countryDistribution.length === 0 ? (
                  <p className="text-xs sm:text-sm text-muted-foreground">No country data for this range.</p>
                ) : countryDistribution.map(row => (
                  <div key={row.country} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-foreground font-medium">{row.country}</span>
                      <span className="text-muted-foreground font-mono text-xs">{row.count} · {row.pct.toFixed(0)}%</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-1.5 sm:h-2 overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${row.pct}%` }} transition={{ duration: 0.6 }} className="bg-primary h-full rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

          <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm space-y-3 sm:space-y-4 border border-border/40">
            <div className="flex items-center gap-1.5">
              <Users className="size-4 sm:size-4.5 text-muted-foreground" />
              <h3 className="font-heading font-semibold text-sm sm:text-base">Worker Experience Level Distribution</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3">
              {levelDistribution.length === 0 ? (
                <p className="text-xs sm:text-sm text-muted-foreground col-span-full">No level data for this range.</p>
              ) : levelDistribution.map(row => (
                <div key={row.level} className="bg-muted/40 rounded-lg sm:rounded-xl p-3 sm:p-4 text-center space-y-0.5 sm:space-y-1">
                  <span className="text-[10px] sm:text-xs font-bold text-muted-foreground uppercase tracking-wider">Level {row.level}</span>
                  <div className="text-base sm:text-xl font-bold font-mono text-foreground">{row.count}</div>
                  <span className="text-[10px] sm:text-xs text-muted-foreground">{row.pct.toFixed(0)}%</span>
                </div>
              ))}
            </div>
          </motion.div>
        </>
      ) : null}
    </motion.div>
  );
}
