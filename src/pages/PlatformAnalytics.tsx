import { useEffect, useState } from 'react';
import {
  Users,
  CheckCircle,
  AlertCircle,
  DollarSign,
  Activity,
  ArrowUpRight,
  Server,
  ArrowRight,
  Trophy,
  RefreshCw,
  Wallet,
  ShieldAlert,
  ListChecks
} from 'lucide-react';
import { motion, type Variants } from 'framer-motion';
import TrendChart from '../components/TrendChart';
import { dashboardApi, type DashboardWidgets } from '../lib/api/dashboard';
import { workerApi, type WorkerListItem } from '../lib/api/worker';
import { taskApi, type TaskListItem } from '../lib/api/task';
import { withdrawalApi, type WithdrawalListItem } from '../lib/api/withdrawal';

interface PlatformAnalyticsProps {
  setActiveTab: (tab: string) => void;
}

interface ActivityItem {
  key: string;
  kind: 'worker' | 'task' | 'withdrawal';
  title: string;
  subtitle: string;
  timestamp: string;
}

const REFRESH_INTERVAL_MS = 60_000;

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export default function PlatformAnalytics({ setActiveTab }: PlatformAnalyticsProps) {
  const [dateFrom, setDateFrom] = useState(isoDaysAgo(0));
  const [dateTo, setDateTo] = useState(isoDaysAgo(0));
  const [widgets, setWidgets] = useState<DashboardWidgets | null>(null);
  const [widgetsError, setWidgetsError] = useState<string | null>(null);
  const [topWorkers, setTopWorkers] = useState<WorkerListItem[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const isCustomRange = dateFrom !== isoDaysAgo(0) || dateTo !== isoDaysAgo(0);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const [widgetData, topWorkersResult, recentWorkers, recentTasks, recentWithdrawals] = await Promise.all([
          dashboardApi.all({ date_from: dateFrom, date_to: dateTo }),
          workerApi.list({ sort: '-tasks_completed_count', per_page: 5 }),
          workerApi.list({ per_page: 5 }),
          taskApi.list({ per_page: 5 }),
          withdrawalApi.list({ status: 'ALL', sort: '-created_at', per_page: 5 }),
        ]);

        if (cancelled) return;

        setWidgets(widgetData);
        setWidgetsError(null);
        setTopWorkers(topWorkersResult.data);

        const workerEvents: ActivityItem[] = recentWorkers.data
          .filter((w: WorkerListItem) => w.created_at)
          .map((w: WorkerListItem) => ({
            key: `worker-${w.uuid}`,
            kind: 'worker',
            title: `${w.full_name} registered as a worker`,
            subtitle: `Level ${w.level} · ${w.tasks_completed_count} completed tasks so far`,
            timestamp: w.created_at as string,
          }));

        const taskEvents: ActivityItem[] = recentTasks.data
          .filter((t: TaskListItem) => t.created_at)
          .map((t: TaskListItem) => ({
            key: `task-${t.uuid}`,
            kind: 'task',
            title: `New task posted: ${t.title}`,
            subtitle: `${t.status} · ${t.slots_taken}/${t.total_slots} slots filled`,
            timestamp: t.created_at as string,
          }));

        const withdrawalEvents: ActivityItem[] = recentWithdrawals.data
          .filter((w: WithdrawalListItem) => w.created_at)
          .map((w: WithdrawalListItem) => ({
            key: `withdrawal-${w.uuid}`,
            kind: 'withdrawal',
            title: `Payout requested: ${w.amount.formatted}`,
            subtitle: `${w.worker?.full_name ?? 'Unknown worker'} · ${w.status}`,
            timestamp: w.created_at as string,
          }));

        const merged = [...workerEvents, ...taskEvents, ...withdrawalEvents]
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 8);

        setActivity(merged);
        setLastUpdated(new Date());
      } catch {
        if (!cancelled) setWidgetsError('Could not fetch platform analytics. Retrying shortly.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    const interval = setInterval(load, REFRESH_INTERVAL_MS);
    return () => { cancelled = true; clearInterval(interval); };
  }, [refreshKey, dateFrom, dateTo]);

  const timeAgo = (timestamp: string) => {
    const diffMs = now - new Date(timestamp).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  const ageFromSeconds = (seconds: number | null) => {
    if (seconds === null) return '—';
    const mins = Math.floor(seconds / 60);
    if (mins < 60) return `${mins}m`;
    return `${Math.floor(mins / 60)}h`;
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0, y: 15 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, ease: "easeOut", when: "beforeChildren", staggerChildren: 0.06 }
    }
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" } }
  };

  const sparkline = widgets?.earnings_flow.sparkline ?? [];
  const sparklineData = sparkline.map(d => d.approved_kobo / 100);
  const sparklineLabels = sparkline.map(d => new Date(d.date).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' }));
  const sparklineTitle = isCustomRange ? 'Approved Worker Rewards (Selected Range)' : 'Approved Worker Rewards (Last 7 Days)';
  const rangeTooWide = isCustomRange && sparklineData.length === 0 && widgets !== null;

  const queueDepthEntries = Object.entries(widgets?.system_health.queue_depths ?? {});

  const queueFriendlyNames: Record<string, string> = {
    withdrawals: 'Payout Transfers',
    payouts: 'Bank Payouts',
    notifications: 'Push & SMS Alerts',
    submissions: 'Task Verifications',
    default: 'General Tasks',
    webhooks: 'External Webhooks',
  };

  const widgetCards: {
    key: string;
    label: string;
    icon: typeof Users;
    accent: string;
    value: string;
    detail: string;
    isLive?: boolean;
    onClick?: () => void;
  }[] = widgets ? [
    {
      key: 'review_queue',
      label: 'Task Approvals',
      icon: ListChecks,
      accent: 'purple',
      value: `${widgets.review_queue.pending_count} pending`,
      detail: `Oldest: ${ageFromSeconds(widgets.review_queue.oldest_age_seconds)} ago · ${widgets.review_queue.sla_breaches} overdue reviews`,
      isLive: true,
      onClick: () => setActiveTab('Task Submissions'),
    },
    {
      key: 'withdrawal_queue',
      label: 'Payout Requests',
      icon: Wallet,
      accent: 'amber',
      value: `${widgets.withdrawal_queue.pending_count} awaiting payout`,
      detail: `Total held: ${widgets.withdrawal_queue.total_held.formatted}`,
      isLive: true,
      onClick: () => setActiveTab('Withdrawals'),
    },
    {
      key: 'workers_today',
      label: isCustomRange ? 'Worker Signups' : "Today's Worker Signups",
      icon: Users,
      accent: 'emerald',
      value: `${widgets.workers_today.signups} new workers`,
      detail: `${widgets.workers_today.dau} active ${isCustomRange ? 'in range' : 'today'} · ${widgets.workers_today.verified_bank_conversions} bank-verified`,
      onClick: () => setActiveTab('Workers'),
    },
    {
      key: 'tasks_live',
      label: 'Live Running Tasks',
      icon: Activity,
      accent: 'blue',
      value: `${widgets.tasks_live.live_count} active`,
      detail: `${widgets.tasks_live.open_slots} open slots remaining · ${widgets.tasks_live.fill_rate}% filled`,
      isLive: true,
      onClick: () => setActiveTab('Tasks'),
    },
    {
      key: 'payout_health',
      label: 'Payout Delivery Status',
      icon: ShieldAlert,
      accent: 'rose',
      value: `${widgets.payout_health.failed_today} failed payouts ${isCustomRange ? 'in range' : 'today'}`,
      detail: `${widgets.payout_health.sent_over_threshold} delayed bank payouts (live)`,
      onClick: () => setActiveTab('Withdrawals'),
    },
    {
      key: 'risk_alerts',
      label: 'Security & Risk Flags',
      icon: AlertCircle,
      accent: 'rose',
      value: `${widgets.risk_alerts.new_high_or_critical_24h} high-risk alerts`,
      detail: isCustomRange ? 'Flagged suspicious activity in selected range' : 'Flagged suspicious activity in last 24h',
      onClick: () => setActiveTab('Workers'),
    },
    {
      key: 'system_health',
      label: 'System & Queue Health',
      icon: Server,
      accent: 'indigo',
      value: `${widgets.system_health.failed_jobs} failed system jobs`,
      detail: `${widgets.system_health.webhook_backlog} background tasks processing`,
      isLive: true,
    },
    {
      key: 'earnings_today',
      label: isCustomRange ? 'Worker Earnings' : "Today's Worker Earnings",
      icon: DollarSign,
      accent: 'amber',
      value: widgets.earnings_flow.approved_today.formatted,
      detail: `Withdrawn: ${widgets.earnings_flow.withdrawn_today.formatted}`,
    },
  ] : [];

  const accentClasses: Record<string, string> = {
    purple: 'bg-purple-500/10 text-purple-500',
    amber: 'bg-amber-500/10 text-amber-500',
    emerald: 'bg-emerald-500/10 text-emerald-500',
    blue: 'bg-blue-500/10 text-blue-500',
    rose: 'bg-rose-500/10 text-rose-500',
    indigo: 'bg-indigo-500/10 text-indigo-500',
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-4 sm:space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-card rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-sm border border-border/60">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold tracking-tight font-heading text-foreground">
            Platform Analytics
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
            Live operational view of TaskFarm queues, worker activity, and payouts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0 self-start sm:self-auto">
          <div className="bg-muted/40 rounded-xl p-2.5 sm:p-3 flex items-center gap-2 text-xs sm:text-sm border border-border/50">
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="border-none bg-card rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary/45" />
            <span className="text-muted-foreground">to</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="border-none bg-card rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary/45" />
          </div>
          <div className="text-[11px] sm:text-xs font-mono text-muted-foreground bg-muted/50 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-border/50">
            {lastUpdated ? `Updated ${timeAgo(lastUpdated.toISOString())}` : loading ? 'Fetching live data…' : 'Live'}
          </div>
          <button
            onClick={() => setRefreshKey(k => k + 1)}
            className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted rounded-lg px-2.5 sm:px-3.5 py-1 sm:py-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="text-[11px] sm:text-xs text-muted-foreground -mt-2 sm:-mt-3">
        Signups, earnings, and risk-flag tiles reflect the date range above. Queue backlogs, live task counts, and system health always show the current, live state regardless of the range.
      </motion.div>

      {widgetsError && (
        <motion.div variants={itemVariants} className="bg-rose-500/10 text-rose-600 text-xs sm:text-sm rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3">
          {widgetsError}
        </motion.div>
      )}

      {/* Grid: 8 Real Widget Tiles - 2 columns on mobile, 4 on desktop */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
        {(widgetCards.length > 0 ? widgetCards : Array.from({ length: 8 })).map((card, idx) => {
          if (!card || typeof card !== 'object' || !('key' in card)) {
            return (
              <div key={idx} className="bg-card rounded-xl sm:rounded-2xl p-3.5 sm:p-5 shadow-sm h-28 sm:h-38 animate-pulse" />
            );
          }
          const typedCard = card as typeof widgetCards[number];
          const Icon = typedCard.icon;
          const Wrapper = typedCard.onClick ? motion.button : motion.div;
          return (
            <Wrapper
              key={typedCard.key}
              variants={itemVariants}
              onClick={typedCard.onClick}
              whileHover={typedCard.onClick ? { y: -3 } : undefined}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
              className={`text-left bg-card rounded-xl sm:rounded-2xl p-3.5 sm:p-5 md:p-6 shadow-sm flex flex-col justify-between border border-border/40 transition-all duration-200 ${typedCard.onClick ? 'cursor-pointer hover:border-primary/40' : ''}`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate flex items-center gap-1.5">
                  {typedCard.label}
                  {typedCard.isLive && (
                    <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-bold normal-case tracking-normal">
                      <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
                    </span>
                  )}
                </span>
                <div className={`p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl shrink-0 ${accentClasses[typedCard.accent]}`}>
                  <Icon className="size-3.5 sm:size-4.5" />
                </div>
              </div>
              <div className="mt-2.5 sm:mt-4">
                <span className="text-base sm:text-xl lg:text-2xl font-bold tracking-tight font-heading block truncate">{typedCard.value}</span>
                <p className="text-[11px] sm:text-sm text-muted-foreground mt-0.5 sm:mt-2 truncate">{typedCard.detail}</p>
              </div>
            </Wrapper>
          );
        })}
      </div>

      {/* Earnings sparkline + System queue depths */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm space-y-3 sm:space-y-4 border border-border/40">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-semibold text-sm sm:text-base">{sparklineTitle}</h3>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Daily total rewards approved for completed tasks across the platform</p>
            </div>
          </div>
          {sparklineData.length > 0 ? (
            <TrendChart id="earnings" data={sparklineData} labels={sparklineLabels} strokeColor="#f59e0b" fillColor="rgba(245, 158, 11, 0.08)" isCurrency />
          ) : rangeTooWide ? (
            <div className="h-45 flex items-center justify-center text-xs sm:text-sm text-muted-foreground text-center px-4">Selected range is over 60 days — pick a narrower range to see the daily chart.</div>
          ) : (
            <div className="h-45 flex items-center justify-center text-xs sm:text-sm text-muted-foreground">Loading chart…</div>
          )}
        </motion.div>

        <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col justify-between border border-border/40">
          <div className="space-y-3 sm:space-y-4">
            <h3 className="font-heading font-semibold text-sm sm:text-base">Background Job Queues</h3>
            {queueDepthEntries.length === 0 ? (
              <p className="text-xs sm:text-sm text-muted-foreground">No background jobs in queue right now.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 text-xs">
                {queueDepthEntries.map(([queue, count]) => (
                  <div key={queue} className="bg-muted/40 rounded-lg sm:rounded-xl p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1">
                    <span className="text-muted-foreground text-[11px] sm:text-xs truncate block">{queueFriendlyNames[queue] ?? queue}</span>
                    <div className="text-sm sm:text-base font-bold font-mono">{count}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="border-t border-border/70 mt-4 sm:mt-5 pt-3 sm:pt-4 flex items-center justify-between text-xs sm:text-sm text-muted-foreground">
            <span>Failed system jobs: <strong className="text-foreground font-mono">{widgets?.system_health.failed_jobs ?? '0'}</strong></span>
            <span>Pending background tasks: <strong className="text-foreground font-mono">{widgets?.system_health.webhook_backlog ?? '0'}</strong></span>
          </div>
        </motion.div>
      </div>

      {/* Recent Activity + Top Workers */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-6">
        <motion.div variants={itemVariants} className="lg:col-span-3 bg-card rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm border border-border/40">
          <div className="flex items-center justify-between mb-1">
            <div>
              <h3 className="font-heading font-semibold text-sm sm:text-base">Live Platform Activity</h3>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Real-time updates on worker registrations, new tasks, and payout requests</p>
            </div>
          </div>

          <div className="divide-y divide-border/70 mt-2 sm:mt-3">
            {activity.length === 0 && !loading && (
              <div className="py-6 sm:py-8 text-center text-xs sm:text-sm text-muted-foreground">No platform activity recorded yet.</div>
            )}
            {activity.map(item => (
              <div key={item.key} className="py-2.5 sm:py-3.5 flex items-start gap-2.5 sm:gap-3">
                <div className={`p-1.5 sm:p-2 rounded-lg shrink-0 mt-0.5 ${
                  item.kind === 'worker' ? 'bg-emerald-500/10 text-emerald-500' :
                  item.kind === 'task' ? 'bg-blue-500/10 text-blue-500' :
                  'bg-amber-500/10 text-amber-500'
                }`}>
                  {item.kind === 'worker' ? <Users className="size-3.5 sm:size-4" /> :
                   item.kind === 'task' ? <CheckCircle className="size-3.5 sm:size-4" /> :
                   <Wallet className="size-3.5 sm:size-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-semibold text-foreground truncate">{item.title}</span>
                    <span className="text-[10px] sm:text-xs text-muted-foreground shrink-0 font-mono">{timeAgo(item.timestamp)}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground truncate mt-0.5">{item.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="lg:col-span-2 bg-card rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm border border-border/40">
          <div className="flex items-center justify-between mb-1">
            <div>
              <h3 className="font-heading font-semibold text-sm sm:text-base">Top Performing Workers</h3>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Ranked by total completed tasks and approval rate</p>
            </div>
            <button
              onClick={() => setActiveTab('Leaderboards')}
              className="text-primary hover:opacity-70 transition-opacity shrink-0"
              title="See full leaderboard"
            >
              <Trophy className="size-4 sm:size-4.5" />
            </button>
          </div>

          <div className="divide-y divide-border/70 mt-2 sm:mt-3">
            {topWorkers.length === 0 && !loading && (
              <div className="py-6 sm:py-8 text-center text-xs sm:text-sm text-muted-foreground">No workers registered yet.</div>
            )}
            {topWorkers.map((worker, idx) => (
              <div key={worker.uuid} className="py-2.5 sm:py-3 flex items-center gap-2.5 sm:gap-3">
                <span className={`size-5 sm:size-6 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold font-mono shrink-0 ${
                  idx === 0 ? 'bg-amber-400/20 text-amber-600' :
                  idx === 1 ? 'bg-slate-300/30 text-slate-500' :
                  idx === 2 ? 'bg-orange-400/20 text-orange-600' :
                  'bg-muted text-muted-foreground'
                }`}>
                  {idx + 1}
                </span>
                <div className="size-7 sm:size-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-[10px] sm:text-xs shrink-0 select-none">
                  {worker.full_name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-xs sm:text-sm font-semibold text-foreground block truncate">{worker.full_name}</span>
                  <span className="text-[11px] sm:text-xs text-muted-foreground">Level {worker.level} · {Math.round(worker.approval_rate)}% approval</span>
                </div>
                <span className="text-xs sm:text-sm font-bold font-mono text-foreground shrink-0 flex items-center gap-1">
                  <ArrowUpRight className="size-3 sm:size-3.5 text-emerald-500" />
                  {worker.tasks_completed_count}
                </span>
              </div>
            ))}
          </div>

          <button
            onClick={() => setActiveTab('Leaderboards')}
            className="w-full mt-3 text-sm text-primary hover:underline font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            See full leaderboard
            <ArrowRight className="size-3.5" />
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}
