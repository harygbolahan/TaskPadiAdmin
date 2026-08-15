import { useEffect, useState } from 'react';
import {
  Users,
  Wallet,
  TrendingUp,
  RefreshCw,
  ArrowRight,
  CheckSquare,
  ClipboardList,
  ShieldCheck,
  Eye,
  CircleCheck,
  Clock
} from 'lucide-react';
import { motion, type Variants } from 'framer-motion';
import { ApiError } from '../lib/apiClient';
import { workerApi } from '../lib/api/worker';
import { reportApi, type FinancialSummaryReport } from '../lib/api/report';
import { taskApi, type TaskListItem } from '../lib/api/task';
import { submissionApi, type SubmissionListItem } from '../lib/api/submission';
import { dashboardApi } from '../lib/api/dashboard';

interface DashboardHomeProps {
  setActiveTab: (tab: string) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Could not load platform totals. Retrying shortly.';
}

function formatKobo(kobo: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
  }).format(kobo / 100);
}

const REFRESH_INTERVAL_MS = 60_000;

const containerVariants: Variants = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut', when: 'beforeChildren', staggerChildren: 0.06 } },
};
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
};

const submissionStatusBadge: Record<string, string> = {
  PENDING_REVIEW: 'bg-amber-500/10 text-amber-600',
  APPROVED: 'bg-emerald-500/10 text-emerald-600',
  REJECTED: 'bg-rose-500/10 text-rose-600',
  AUTO_REJECTED: 'bg-rose-500/10 text-rose-600',
  CANCELLED: 'bg-muted text-muted-foreground',
};

const taskStatusBadge: Record<string, string> = {
  LIVE: 'bg-emerald-500/10 text-emerald-600',
  SCHEDULED: 'bg-blue-500/10 text-blue-600',
  DRAFT: 'bg-muted text-muted-foreground',
  PAUSED: 'bg-amber-500/10 text-amber-600',
  SLOTS_EXHAUSTED: 'bg-purple-500/10 text-purple-600',
  EXPIRED: 'bg-rose-500/10 text-rose-600',
  COMPLETED: 'bg-emerald-500/10 text-emerald-600',
  CANCELLED: 'bg-rose-500/10 text-rose-600',
};

export default function DashboardHome({ setActiveTab }: DashboardHomeProps) {
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalTasks, setTotalTasks] = useState(0);
  const [totalSubmissions, setTotalSubmissions] = useState(0);
  const [pendingReviews, setPendingReviews] = useState(0);
  const [financial, setFinancial] = useState<FinancialSummaryReport | null>(null);
  const [recentTasks, setRecentTasks] = useState<TaskListItem[]>([]);
  const [recentSubmissions, setRecentSubmissions] = useState<SubmissionListItem[]>([]);
  const [recentApprovals, setRecentApprovals] = useState<SubmissionListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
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
        const [usersResult, financialResult, tasksResult, submissionsResult, approvalsResult, reviewQueue] = await Promise.all([
          workerApi.list({ per_page: 1 }),
          reportApi.view('financial_summary'),
          taskApi.list({ sort: '-created_at', per_page: 5 }),
          submissionApi.list({ status: 'ALL', sort: '-submitted_at', per_page: 5 }),
          submissionApi.list({ status: 'APPROVED', sort: '-reviewed_at', per_page: 5 }),
          dashboardApi.widget('review_queue'),
        ]);
        if (cancelled) return;
        setTotalUsers(usersResult.pageInfo?.total ?? 0);
        setFinancial(financialResult);
        setRecentTasks(tasksResult.data);
        setTotalTasks(tasksResult.pageInfo?.total ?? 0);
        setRecentSubmissions(submissionsResult.data);
        setTotalSubmissions(submissionsResult.pageInfo?.total ?? 0);
        setRecentApprovals(approvalsResult.data);
        setPendingReviews(reviewQueue.pending_count);
        setError('');
        setLastUpdated(new Date());
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    const interval = setInterval(load, REFRESH_INTERVAL_MS);
    return () => { cancelled = true; clearInterval(interval); };
  }, [refreshKey]);

  const timeAgo = (timestamp: string | null) => {
    if (!timestamp) return '—';
    const diffMs = now - new Date(timestamp).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  const totalWalletKobo = financial ? financial.pending_total_kobo + financial.available_total_kobo : 0;
  const totalProfitKobo = financial?.fees_earned_kobo ?? 0;

  const tiles = [
    {
      key: 'total_users',
      label: 'Total Users',
      icon: Users,
      accent: 'emerald',
      value: totalUsers.toLocaleString(),
      detail: 'Registered workers on the platform',
      onClick: () => setActiveTab('Workers'),
    },
    {
      key: 'total_wallet',
      label: 'Total Money in Platform',
      icon: Wallet,
      accent: 'blue',
      value: financial ? formatKobo(totalWalletKobo) : '—',
      detail: 'Combined pending + available wallet balances',
      onClick: () => setActiveTab('Wallet'),
    },
    {
      key: 'total_profit',
      label: 'Total Profit',
      icon: TrendingUp,
      accent: 'amber',
      value: financial ? formatKobo(totalProfitKobo) : '—',
      detail: 'Lifetime platform fees earned',
      onClick: () => setActiveTab('Platform Analytics'),
    },
    {
      key: 'total_tasks',
      label: 'Total Tasks',
      icon: CheckSquare,
      accent: 'indigo',
      value: totalTasks.toLocaleString(),
      detail: 'Tasks posted to the marketplace, all time',
      onClick: () => setActiveTab('Tasks'),
    },
    {
      key: 'total_submissions',
      label: 'Total Submissions',
      icon: ClipboardList,
      accent: 'purple',
      value: totalSubmissions.toLocaleString(),
      detail: 'Task proofs submitted by workers, all time',
      onClick: () => setActiveTab('Task Submissions'),
    },
    {
      key: 'pending_reviews',
      label: 'Pending Reviews',
      icon: ShieldCheck,
      accent: 'rose',
      value: pendingReviews.toLocaleString(),
      detail: 'Submissions awaiting a review decision',
      onClick: () => setActiveTab('Submission Review'),
    },
  ];

  const accentClasses: Record<string, string> = {
    emerald: 'bg-emerald-500/10 text-emerald-500',
    blue: 'bg-blue-500/10 text-blue-500',
    amber: 'bg-amber-500/10 text-amber-500',
    indigo: 'bg-indigo-500/10 text-indigo-500',
    purple: 'bg-purple-500/10 text-purple-500',
    rose: 'bg-rose-500/10 text-rose-500',
  };

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-4 sm:space-y-6">
      {/* Welcome Header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-card rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-sm border border-border/60">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold tracking-tight font-heading text-foreground">
            Welcome back 👋
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
            Platform-wide totals and recent activity at a glance.
          </p>
        </div>
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 self-start sm:self-auto">
          <div className="text-[11px] sm:text-xs font-mono text-muted-foreground bg-muted/50 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-border/50">
            {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}` : loading ? 'Fetching live data…' : 'Live'}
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

      {error && (
        <motion.div variants={itemVariants} className="bg-rose-500/10 text-rose-600 text-xs sm:text-sm rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3">
          {error}
        </motion.div>
      )}

      {/* Totals grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 md:gap-5">
        {tiles.map(tile => {
          const Icon = tile.icon;
          return (
            <motion.button
              key={tile.key}
              variants={itemVariants}
              onClick={tile.onClick}
              whileHover={{ y: -3 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              className="text-left bg-card rounded-xl sm:rounded-2xl p-3.5 sm:p-5 md:p-6 shadow-sm flex flex-col justify-between border border-border/40 cursor-pointer hover:border-primary/40 transition-all duration-200"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate">{tile.label}</span>
                <div className={`p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl shrink-0 ${accentClasses[tile.accent]}`}>
                  <Icon className="size-3.5 sm:size-4.5" />
                </div>
              </div>
              <div className="mt-2.5 sm:mt-4">
                <span className="text-lg sm:text-xl lg:text-2xl font-bold tracking-tight font-heading block truncate">{tile.value}</span>
                <p className="text-[11px] sm:text-sm text-muted-foreground mt-0.5 sm:mt-2 truncate">{tile.detail}</p>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Recent activity: Tasks, Submissions, Approvals */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6">
        {/* Recent Tasks */}
        <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm border border-border/40">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-heading font-semibold text-sm sm:text-base flex items-center gap-2">
              <CheckSquare className="size-4 text-muted-foreground" />
              Recent Tasks
            </h3>
            <button onClick={() => setActiveTab('Tasks')} className="text-primary hover:opacity-70 transition-opacity shrink-0" title="View all tasks">
              <ArrowRight className="size-4" />
            </button>
          </div>
          <div className="divide-y divide-border/70 mt-2 sm:mt-3">
            {recentTasks.length === 0 && !loading && (
              <div className="py-6 sm:py-8 text-center text-xs sm:text-sm text-muted-foreground">No tasks posted yet.</div>
            )}
            {recentTasks.map(task => (
              <div key={task.uuid} className="py-2.5 sm:py-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-semibold text-foreground truncate">{task.title}</span>
                  <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 uppercase ${taskStatusBadge[task.status] ?? 'bg-muted text-muted-foreground'}`}>
                    {task.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] sm:text-xs text-muted-foreground">
                  <span>{task.reward.formatted} · {task.slots_taken}/{task.total_slots} slots</span>
                  <span className="font-mono flex items-center gap-1"><Clock className="size-3" />{timeAgo(task.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Recent Submissions */}
        <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm border border-border/40">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-heading font-semibold text-sm sm:text-base flex items-center gap-2">
              <ClipboardList className="size-4 text-muted-foreground" />
              Recent Submissions
            </h3>
            <button onClick={() => setActiveTab('Task Submissions')} className="text-primary hover:opacity-70 transition-opacity shrink-0" title="View all submissions">
              <ArrowRight className="size-4" />
            </button>
          </div>
          <div className="divide-y divide-border/70 mt-2 sm:mt-3">
            {recentSubmissions.length === 0 && !loading && (
              <div className="py-6 sm:py-8 text-center text-xs sm:text-sm text-muted-foreground">No submissions yet.</div>
            )}
            {recentSubmissions.map(sub => (
              <div key={sub.uuid} className="py-2.5 sm:py-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-semibold text-foreground truncate">{sub.worker?.name ?? 'Unknown worker'}</span>
                  <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 uppercase ${submissionStatusBadge[sub.status] ?? 'bg-muted text-muted-foreground'}`}>
                    {sub.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] sm:text-xs text-muted-foreground">
                  <span className="truncate max-w-40">{sub.task?.title ?? 'Unknown task'}</span>
                  <span className="font-mono flex items-center gap-1 shrink-0"><Clock className="size-3" />{timeAgo(sub.submitted_at)}</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Recent Approvals */}
        <motion.div variants={itemVariants} className="bg-card rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm border border-border/40">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-heading font-semibold text-sm sm:text-base flex items-center gap-2">
              <CircleCheck className="size-4 text-muted-foreground" />
              Recent Approvals
            </h3>
            <button onClick={() => setActiveTab('Submission Review')} className="text-primary hover:opacity-70 transition-opacity shrink-0" title="Go to review queue">
              <Eye className="size-4" />
            </button>
          </div>
          <div className="divide-y divide-border/70 mt-2 sm:mt-3">
            {recentApprovals.length === 0 && !loading && (
              <div className="py-6 sm:py-8 text-center text-xs sm:text-sm text-muted-foreground">No approvals yet.</div>
            )}
            {recentApprovals.map(sub => (
              <div key={sub.uuid} className="py-2.5 sm:py-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-semibold text-foreground truncate flex items-center gap-1.5">
                    <CircleCheck className="size-3.5 text-emerald-500 shrink-0" />
                    {sub.worker?.name ?? 'Unknown worker'}
                  </span>
                  <span className="text-xs sm:text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                    {sub.reward_posted?.formatted ?? ''}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] sm:text-xs text-muted-foreground">
                  <span className="truncate max-w-40">{sub.task?.title ?? 'Unknown task'}</span>
                  <span className="font-mono flex items-center gap-1 shrink-0"><Clock className="size-3" />{timeAgo(sub.reviewed_at)}</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <motion.button
        variants={itemVariants}
        onClick={() => setActiveTab('Platform Analytics')}
        className="w-full sm:w-auto flex items-center justify-center gap-2 text-sm font-semibold text-primary hover:underline cursor-pointer"
      >
        View full platform analytics
        <ArrowRight className="size-3.5" />
      </motion.button>
    </motion.div>
  );
}
