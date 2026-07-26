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

interface DashboardHomeProps {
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

export default function DashboardHome({ setActiveTab }: DashboardHomeProps) {
  const [widgets, setWidgets] = useState<DashboardWidgets | null>(null);
  const [widgetsError, setWidgetsError] = useState<string | null>(null);
  const [topWorkers, setTopWorkers] = useState<WorkerListItem[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());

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
          dashboardApi.all(),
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
            title: `${w.full_name} joined`,
            subtitle: `Level ${w.level} · ${w.tasks_completed_count} tasks completed`,
            timestamp: w.created_at as string,
          }));

        const taskEvents: ActivityItem[] = recentTasks.data
          .filter((t: TaskListItem) => t.created_at)
          .map((t: TaskListItem) => ({
            key: `task-${t.uuid}`,
            kind: 'task',
            title: `Task created: ${t.title}`,
            subtitle: `${t.status} · ${t.slots_taken}/${t.total_slots} slots filled`,
            timestamp: t.created_at as string,
          }));

        const withdrawalEvents: ActivityItem[] = recentWithdrawals.data
          .filter((w: WithdrawalListItem) => w.created_at)
          .map((w: WithdrawalListItem) => ({
            key: `withdrawal-${w.uuid}`,
            kind: 'withdrawal',
            title: `Withdrawal requested: ${w.amount.formatted}`,
            subtitle: `${w.worker?.full_name ?? 'Unknown worker'} · ${w.status}`,
            timestamp: w.created_at as string,
          }));

        const merged = [...workerEvents, ...taskEvents, ...withdrawalEvents]
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 8);

        setActivity(merged);
        setLastUpdated(new Date());
      } catch {
        if (!cancelled) setWidgetsError('Could not load dashboard data. Retrying shortly.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    const interval = setInterval(load, REFRESH_INTERVAL_MS);
    return () => { cancelled = true; clearInterval(interval); };
  }, [refreshKey]);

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

  const sparkline = widgets?.earnings_flow.sparkline_7d ?? [];
  const sparklineData = sparkline.map(d => d.approved_kobo / 100);
  const sparklineLabels = sparkline.map(d => new Date(d.date).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' }));

  const queueDepthEntries = Object.entries(widgets?.system_health.queue_depths ?? {});

  const widgetCards: {
    key: string;
    label: string;
    icon: typeof Users;
    accent: string;
    value: string;
    detail: string;
    onClick?: () => void;
  }[] = widgets ? [
    {
      key: 'review_queue',
      label: 'Review Queue',
      icon: ListChecks,
      accent: 'purple',
      value: `${widgets.review_queue.pending_count} pending`,
      detail: `Oldest: ${ageFromSeconds(widgets.review_queue.oldest_age_seconds)} · ${widgets.review_queue.sla_breaches} SLA breaches`,
      onClick: () => setActiveTab('Task Submissions'),
    },
    {
      key: 'withdrawal_queue',
      label: 'Withdrawal Queue',
      icon: Wallet,
      accent: 'amber',
      value: `${widgets.withdrawal_queue.pending_count} pending`,
      detail: `Held: ${widgets.withdrawal_queue.total_held.formatted}`,
      onClick: () => setActiveTab('Withdrawals'),
    },
    {
      key: 'workers_today',
      label: 'Workers Today',
      icon: Users,
      accent: 'emerald',
      value: `${widgets.workers_today.signups} signups`,
      detail: `${widgets.workers_today.dau} active · ${widgets.workers_today.verified_bank_conversions} bank-verified`,
      onClick: () => setActiveTab('Workers'),
    },
    {
      key: 'tasks_live',
      label: 'Tasks Live',
      icon: Activity,
      accent: 'blue',
      value: `${widgets.tasks_live.live_count} live`,
      detail: `${widgets.tasks_live.open_slots} open slots · ${widgets.tasks_live.fill_rate}% fill rate`,
      onClick: () => setActiveTab('Tasks'),
    },
    {
      key: 'payout_health',
      label: 'Payout Health',
      icon: ShieldAlert,
      accent: 'rose',
      value: `${widgets.payout_health.failed_today} failed today`,
      detail: `${widgets.payout_health.sent_over_threshold} stalled sends`,
      onClick: () => setActiveTab('Withdrawals'),
    },
    {
      key: 'risk_alerts',
      label: 'Risk Alerts',
      icon: AlertCircle,
      accent: 'rose',
      value: `${widgets.risk_alerts.new_high_or_critical_24h}`,
      detail: 'High/critical events, last 24h',
      onClick: () => setActiveTab('Workers'),
    },
    {
      key: 'system_health',
      label: 'System Health',
      icon: Server,
      accent: 'indigo',
      value: `${widgets.system_health.failed_jobs} failed jobs`,
      detail: `${widgets.system_health.webhook_backlog} webhooks queued`,
    },
    {
      key: 'earnings_today',
      label: 'Earnings Today',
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
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          {lastUpdated ? `Updated ${timeAgo(lastUpdated.toISOString())}` : loading ? 'Loading live data…' : ''}
        </div>
        <button
          onClick={() => setRefreshKey(k => k + 1)}
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground bg-card rounded-lg px-3 py-1.5 shadow-xs transition-colors"
        >
          <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </motion.div>

      {widgetsError && (
        <motion.div variants={itemVariants} className="bg-rose-500/10 text-rose-600 text-sm rounded-xl px-4 py-3">
          {widgetsError}
        </motion.div>
      )}

      {/* Grid: 8 Real Widget Tiles */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {(widgetCards.length > 0 ? widgetCards : Array.from({ length: 8 })).map((card, idx) => {
          if (!card || typeof card !== 'object' || !('key' in card)) {
            return (
              <div key={idx} className="bg-card rounded-2xl p-6 shadow-sm h-38 animate-pulse" />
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
              whileHover={typedCard.onClick ? { y: -4 } : undefined}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
              className={`text-left bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between transition-colors duration-200 ${typedCard.onClick ? 'cursor-pointer' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{typedCard.label}</span>
                <div className={`p-2.5 rounded-xl shrink-0 ${accentClasses[typedCard.accent]}`}>
                  <Icon className="size-4.5" />
                </div>
              </div>
              <div className="mt-4">
                <span className="text-2xl font-bold tracking-tight font-heading">{typedCard.value}</span>
                <p className="text-sm text-muted-foreground mt-2">{typedCard.detail}</p>
              </div>
            </Wrapper>
          );
        })}
      </div>

      {/* Earnings sparkline + System queue depths */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-semibold text-base">Approved Rewards, Last 7 Days</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Daily approved task-reward volume</p>
            </div>
          </div>
          {sparklineData.length > 0 ? (
            <TrendChart id="earnings" data={sparklineData} labels={sparklineLabels} strokeColor="#f59e0b" fillColor="rgba(245, 158, 11, 0.08)" isCurrency />
          ) : (
            <div className="h-45 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
          )}
        </motion.div>

        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="font-heading font-semibold text-base">Queue Depths</h3>
            {queueDepthEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground">No queued jobs.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs">
                {queueDepthEntries.map(([queue, count]) => (
                  <div key={queue} className="bg-muted/40 rounded-xl p-3.5 space-y-1">
                    <span className="text-muted-foreground">{queue}</span>
                    <div className="text-base font-bold font-mono">{count}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="border-t border-border/70 mt-5 pt-4 flex items-center justify-between text-sm text-muted-foreground">
            <span>Failed jobs: <strong className="text-foreground font-mono">{widgets?.system_health.failed_jobs ?? '—'}</strong></span>
            <span>Webhook backlog: <strong className="text-foreground font-mono">{widgets?.system_health.webhook_backlog ?? '—'}</strong></span>
          </div>
        </motion.div>
      </div>

      {/* Recent Activity + Top Workers */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <motion.div variants={itemVariants} className="lg:col-span-3 bg-card rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <div>
              <h3 className="font-heading font-semibold text-base">Recent Activity</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Newest worker signups, tasks and withdrawals</p>
            </div>
          </div>

          <div className="divide-y divide-border/70 mt-3">
            {activity.length === 0 && !loading && (
              <div className="py-8 text-center text-sm text-muted-foreground">No recent activity.</div>
            )}
            {activity.map(item => (
              <div key={item.key} className="py-3.5 flex items-start gap-3">
                <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                  item.kind === 'worker' ? 'bg-emerald-500/10 text-emerald-500' :
                  item.kind === 'task' ? 'bg-blue-500/10 text-blue-500' :
                  'bg-amber-500/10 text-amber-500'
                }`}>
                  {item.kind === 'worker' ? <Users className="size-4" /> :
                   item.kind === 'task' ? <CheckCircle className="size-4" /> :
                   <Wallet className="size-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground truncate">{item.title}</span>
                    <span className="text-xs text-muted-foreground shrink-0 font-mono">{timeAgo(item.timestamp)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground truncate mt-0.5">{item.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="lg:col-span-2 bg-card rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <div>
              <h3 className="font-heading font-semibold text-base">Top Workers</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Ranked by tasks completed</p>
            </div>
            <button
              onClick={() => setActiveTab('Leaderboards')}
              className="text-primary hover:opacity-70 transition-opacity shrink-0"
              title="View full leaderboard"
            >
              <Trophy className="size-4.5" />
            </button>
          </div>

          <div className="divide-y divide-border/70 mt-3">
            {topWorkers.length === 0 && !loading && (
              <div className="py-8 text-center text-sm text-muted-foreground">No workers registered yet.</div>
            )}
            {topWorkers.map((worker, idx) => (
              <div key={worker.uuid} className="py-3 flex items-center gap-3">
                <span className={`size-6 rounded-full flex items-center justify-center text-xs font-bold font-mono shrink-0 ${
                  idx === 0 ? 'bg-amber-400/20 text-amber-600' :
                  idx === 1 ? 'bg-slate-300/30 text-slate-500' :
                  idx === 2 ? 'bg-orange-400/20 text-orange-600' :
                  'bg-muted text-muted-foreground'
                }`}>
                  {idx + 1}
                </span>
                <div className="size-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-xs shrink-0 select-none">
                  {worker.full_name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-semibold text-foreground block truncate">{worker.full_name}</span>
                  <span className="text-xs text-muted-foreground">Level {worker.level} · {Math.round(worker.approval_rate)}% approval</span>
                </div>
                <span className="text-sm font-bold font-mono text-foreground shrink-0 flex items-center gap-1">
                  <ArrowUpRight className="size-3.5 text-emerald-500" />
                  {worker.tasks_completed_count}
                </span>
              </div>
            ))}
          </div>

          <button
            onClick={() => setActiveTab('Leaderboards')}
            className="w-full mt-3 text-sm text-primary hover:underline font-semibold flex items-center justify-center gap-1"
          >
            View full leaderboard
            <ArrowRight className="size-3.5" />
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}
