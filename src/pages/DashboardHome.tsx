import { useState } from 'react';
import {
  Users,
  TrendingUp,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  DollarSign,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Server,
  Zap,
  Building2,
  Flame,
  MessageSquare,
  ArrowRight,
  Trophy,
  Megaphone,
  UserPlus,
  ShieldCheck
} from 'lucide-react';
import { motion } from 'framer-motion';
import TrendChart from '../components/TrendChart';
import type { Worker, Task, Submission, Withdrawal, Advertiser, Campaign, AuditLog } from '../types/admin';

interface SupportTicket {
  id: string;
  workerName: string;
  subject: string;
  category: string;
  status: string;
  timestamp: string;
}

interface DashboardHomeProps {
  workers: Worker[];
  tasks: Task[];
  submissions: Submission[];
  withdrawals: Withdrawal[];
  advertisers: Advertiser[];
  campaigns?: Campaign[];
  auditLogs?: AuditLog[];
  supportTickets?: SupportTicket[];
  activeTab: string;
  setActiveTab: (tab: string) => void;
  setSubTab?: (tab: string) => void;
}

type TimeFilter = 'Today' | '7 Days' | '30 Days' | '90 Days' | '1 Year';

export default function DashboardHome({
  workers,
  tasks,
  submissions,
  withdrawals,
  advertisers,
  campaigns = [],
  auditLogs = [],
  supportTickets = [],
  setActiveTab,
  setSubTab
}: DashboardHomeProps) {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('7 Days');

  // Derive dynamic stats from our states to make everything feel real-time
  const totalWorkers = workers.length;
  const activeWorkers = workers.filter(w => w.isActive).length;
  const onlineWorkers = Math.floor(activeWorkers * 0.45); // simulated
  const newWorkersToday = workers.filter(w => new Date(w.dateJoined).toDateString() === new Date().toDateString()).length;
  const activeTasks = tasks.filter(t => t.status === 'Active').length;
  const totalSlotsNeeded = tasks.reduce((sum, t) => sum + t.slotsTotal, 0);
  const totalSlotsCompleted = tasks.reduce((sum, t) => sum + t.slotsCompleted, 0);
  const submissionsToday = submissions.filter(s => new Date(s.submittedTime).toDateString() === new Date().toDateString()).length;
  const pendingSubmissions = submissions.filter(s => s.status === 'Pending').length;

  const approvedSubmissions = submissions.filter(s => s.status === 'Approved').length;
  const rejectedSubmissions = submissions.filter(s => s.status === 'Rejected').length;
  const totalReviewable = approvedSubmissions + rejectedSubmissions;
  const todayApprovalRate = totalReviewable > 0 ? Math.round((approvedSubmissions / totalReviewable) * 100) : 92;

  // Platform wallet details
  const platformBalance = advertisers.reduce((sum, a) => sum + a.balance, 0) * 1.5; // simple markup
  const pendingWithdrawalsSum = withdrawals.filter(w => w.status === 'Pending').reduce((sum, w) => sum + w.amount, 0);
  const pendingWithdrawalsCount = withdrawals.filter(w => w.status === 'Pending').length;
  const totalRewardsPaid = withdrawals.filter(w => w.status === 'Approved').reduce((sum, w) => sum + w.amount, 0);
  const totalReferralPaid = workers.reduce((sum, w) => sum + (w.walletBalance * 0.08), 0); // simulated

  // Advertiser & campaign pipeline
  const activeAdvertisers = advertisers.filter(a => a.status === 'Active').length;
  const pendingCampaigns = campaigns.filter(c => c.status === 'Pending Verification').length;
  const totalActiveCampaignSpend = advertisers.reduce((sum, a) => sum + a.totalSpent, 0);

  // Worker engagement
  const workersOnStreak = workers.filter(w => w.currentStreak > 0).length;
  const avgStreak = totalWorkers > 0 ? Math.round(workers.reduce((sum, w) => sum + w.currentStreak, 0) / totalWorkers) : 0;
  const totalBadgesAwarded = workers.reduce((sum, w) => sum + w.badges.length, 0);
  const verifiedWorkers = workers.filter(w => w.verificationStatus.identity).length;

  // Support pipeline
  const openTickets = supportTickets.filter(t => t.status === 'Open').length;

  // Recent activity feed (latest audit log entries)
  const recentActivity = [...auditLogs]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 6);

  // Top workers leaderboard preview
  const topWorkers = [...workers]
    .sort((a, b) => b.xp - a.xp)
    .slice(0, 5);

  const timeAgo = (timestamp: string) => {
    const diffMs = Date.now() - new Date(timestamp).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  // Format currency
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0
    }).format(val);
  };

  // Mock series generator based on filter
  const getChartData = (_id: string, filter: TimeFilter) => {
    const filters = {
      'Today': {
        labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
        growth: [20, 24, 40, 85, 110, 140, 180],
        completions: [12, 10, 45, 98, 140, 80, 50],
        financials: [80000, 90000, 150000, 250000, 320000, 280000, 390000],
      },
      '7 Days': {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        growth: [2100, 2150, 2220, 2300, 2450, 2480, totalWorkers],
        completions: [180, 210, 320, 290, 420, 310, submissions.length],
        financials: [120000, 190000, 310000, 280000, 450000, 320000, platformBalance],
      },
      '30 Days': {
        labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
        growth: [1800, 2000, 2300, totalWorkers],
        completions: [850, 1200, 1100, submissions.length * 4],
        financials: [450000, 720000, 890000, platformBalance * 3],
      },
      '90 Days': {
        labels: ['May', 'Jun', 'Jul'],
        growth: [1200, 1800, totalWorkers],
        completions: [2400, 3100, submissions.length * 12],
        financials: [1500000, 2100000, platformBalance * 8],
      },
      '1 Year': {
        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
        growth: [800, 1500, 2200, totalWorkers],
        completions: [6000, 9500, 12000, submissions.length * 48],
        financials: [4200000, 6800000, 9100000, platformBalance * 24],
      }
    };
    return filters[filter];
  };

  const activeChartData = getChartData('growth', timeFilter);
  const completionsData = getChartData('completions', timeFilter);
  const financialsData = getChartData('financials', timeFilter);

  // Framer Motion staggered animation configurations
  const containerVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { 
        duration: 0.4, 
        ease: "easeOut",
        when: "beforeChildren",
        staggerChildren: 0.08
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    visible: { 
      opacity: 1, 
      y: 0, 
      transition: { duration: 0.35, ease: "easeOut" } 
    }
  };

  return (
    <motion.div 
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      

      {/* Time Filters Selector */}
      <motion.div variants={itemVariants} className="flex items-end justify-end">
        <div className="bg-card rounded-xl p-1 flex gap-1 shadow-xs relative overflow-x-auto max-w-full">
          {(['Today', '7 Days', '30 Days', '90 Days', '1 Year'] as TimeFilter[]).map((filter) => {
            const isActive = timeFilter === filter;
            return (
              <button
                key={filter}
                onClick={() => setTimeFilter(filter)}
                className={`relative px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-200 z-10 whitespace-nowrap ${
                  isActive
                    ? 'text-primary-foreground font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeFilter"
                    className="absolute inset-0 bg-primary rounded-lg -z-10"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                {filter}
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* Grid: 4 Metric Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Worker Metrics Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{
            y: -4,
            boxShadow: "0 20px 25px -5px rgba(16, 185, 129, 0.1), 0 10px 10px -5px rgba(16, 185, 129, 0.04)"
          }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between group transition-colors duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Workers Matrix</span>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500">
              <Users className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold tracking-tight font-heading">{totalWorkers.toLocaleString()}</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span className="text-emerald-500 font-semibold flex items-center gap-0.5 bg-emerald-500/10 px-1.5 py-0.5 rounded-md">
                <ArrowUpRight className="size-3.5" />
                +{newWorkersToday}
              </span>
              <span>joined today</span>
            </div>
          </div>
          <div className="border-t border-border/70 mt-5 pt-4 flex items-center justify-between text-sm text-muted-foreground">
            <span>Online now: <strong className="text-foreground font-mono">{onlineWorkers}</strong></span>
            <span>Active: <strong className="text-foreground font-mono">{activeWorkers}</strong></span>
          </div>
        </motion.div>

        {/* Task Activity Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{
            y: -4,
            boxShadow: "0 20px 25px -5px rgba(59, 130, 246, 0.1), 0 10px 10px -5px rgba(59, 130, 246, 0.04)"
          }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between group transition-colors duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Task Marketplace</span>
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-500">
              <Activity className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold tracking-tight font-heading">{activeTasks} Active</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span className="text-blue-500 font-semibold flex items-center gap-0.5 bg-blue-500/10 px-1.5 py-0.5 rounded-md">
                <TrendingUp className="size-3.5" />
                {Math.round((totalSlotsCompleted / (totalSlotsNeeded || 1)) * 100)}%
              </span>
              <span>overall fill rate</span>
            </div>
          </div>
          <div className="border-t border-border/70 mt-5 pt-4 flex items-center justify-between text-sm text-muted-foreground">
            <span>Submissions Today: <strong className="text-foreground font-mono">{submissionsToday}</strong></span>
            <span className="flex items-center gap-1">
              <Clock className="size-3.5 text-amber-500" />
              Queue: <strong className="text-foreground font-mono">{pendingSubmissions}</strong>
            </span>
          </div>
        </motion.div>

        {/* Approval Stats Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{
            y: -4,
            boxShadow: "0 20px 25px -5px rgba(139, 92, 246, 0.1), 0 10px 10px -5px rgba(139, 92, 246, 0.04)"
          }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between group transition-colors duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Review Metrics</span>
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-500">
              <CheckCircle className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold tracking-tight font-heading">{todayApprovalRate}% App. Rate</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span className="text-emerald-500 font-semibold flex items-center gap-0.5 bg-emerald-500/10 px-1.5 py-0.5 rounded-md">
                <CheckCircle className="size-3.5" />
                {approvedSubmissions}
              </span>
              <span>approved vs</span>
              <span className="text-rose-500 font-semibold flex items-center gap-0.5 bg-rose-500/10 px-1.5 py-0.5 rounded-md">
                <XCircle className="size-3.5" />
                {rejectedSubmissions}
              </span>
              <span>rejects</span>
            </div>
          </div>
          <div className="border-t border-border/70 mt-5 pt-4 flex items-center justify-between text-sm text-muted-foreground">
            <span>System Auto Check: <strong className="text-emerald-500 font-medium">Active</strong></span>
            <span>Errors: <strong className="text-foreground font-mono">0</strong></span>
          </div>
        </motion.div>

        {/* Platform Wealth Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{
            y: -4,
            boxShadow: "0 20px 25px -5px rgba(245, 158, 11, 0.1), 0 10px 10px -5px rgba(245, 158, 11, 0.04)"
          }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between group transition-colors duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Platform Wallet</span>
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500">
              <DollarSign className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl font-bold tracking-tight font-heading">{formatCurrency(platformBalance)}</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span className="text-rose-500 font-semibold flex items-center gap-0.5 bg-rose-500/10 px-1.5 py-0.5 rounded-md">
                <ArrowDownRight className="size-3.5" />
                {formatCurrency(pendingWithdrawalsSum)}
              </span>
              <span>pending payout</span>
            </div>
          </div>
          <div className="border-t border-border/70 mt-5 pt-4 flex items-center justify-between text-sm text-muted-foreground">
            <span>Rewards Paid: <strong className="text-foreground font-mono">{formatCurrency(totalRewardsPaid).replace('NGN', '₦')}</strong></span>
            <span>Referrals Paid: <strong className="text-foreground font-mono">{formatCurrency(totalReferralPaid).replace('NGN', '₦')}</strong></span>
          </div>
        </motion.div>
      </div>

      {/* Grid: 4 Secondary Compact Stat Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <motion.button
          variants={itemVariants}
          onClick={() => setActiveTab('Tasks')}
          whileHover={{ y: -3 }}
          className="text-left bg-card rounded-2xl p-5 shadow-sm flex items-center gap-4 transition-colors duration-200 cursor-pointer"
        >
          <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-500 shrink-0">
            <Building2 className="size-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-heading tracking-tight">{activeAdvertisers}</span>
              <span className="text-xs text-muted-foreground truncate">active advertisers</span>
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              {pendingCampaigns > 0 ? (
                <span className="text-amber-600 font-semibold">{pendingCampaigns} campaigns awaiting review</span>
              ) : (
                <span>Total spend: <strong className="text-foreground font-mono">{formatCurrency(totalActiveCampaignSpend).replace('NGN', '₦')}</strong></span>
              )}
            </div>
          </div>
        </motion.button>

        <motion.button
          variants={itemVariants}
          onClick={() => setActiveTab('Bonuses')}
          whileHover={{ y: -3 }}
          className="text-left bg-card rounded-2xl p-5 shadow-sm flex items-center gap-4 transition-colors duration-200 cursor-pointer"
        >
          <div className="p-3 rounded-xl bg-orange-500/10 text-orange-500 shrink-0">
            <Flame className="size-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-heading tracking-tight">{workersOnStreak}</span>
              <span className="text-xs text-muted-foreground truncate">on an active streak</span>
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              Avg streak: <strong className="text-foreground font-mono">{avgStreak}d</strong> · {totalBadgesAwarded} badges earned
            </div>
          </div>
        </motion.button>

        <motion.button
          variants={itemVariants}
          onClick={() => setActiveTab('Support Tickets')}
          whileHover={{ y: -3 }}
          className="text-left bg-card rounded-2xl p-5 shadow-sm flex items-center gap-4 transition-colors duration-200 cursor-pointer"
        >
          <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 shrink-0">
            <MessageSquare className="size-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-heading tracking-tight">{openTickets}</span>
              <span className="text-xs text-muted-foreground truncate">open support tickets</span>
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              {openTickets > 0 ? <span className="text-rose-500 font-semibold">Needs attention</span> : <span>All tickets resolved</span>}
            </div>
          </div>
        </motion.button>

        <motion.button
          variants={itemVariants}
          onClick={() => setActiveTab('Withdrawals')}
          whileHover={{ y: -3 }}
          className="text-left bg-card rounded-2xl p-5 shadow-sm flex items-center gap-4 transition-colors duration-200 cursor-pointer"
        >
          <div className="p-3 rounded-xl bg-teal-500/10 text-teal-500 shrink-0">
            <ShieldCheck className="size-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-heading tracking-tight">{pendingWithdrawalsCount}</span>
              <span className="text-xs text-muted-foreground truncate">payout requests queued</span>
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              {verifiedWorkers}/{totalWorkers} workers KYC verified
            </div>
          </div>
        </motion.button>
      </div>

      {/* Grid: SVG Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Growth */}
        <motion.div 
          variants={itemVariants}
          whileHover={{ 
            borderColor: "rgba(16, 185, 129, 0.2)",
            boxShadow: "0 10px 30px -10px rgba(0, 0, 0, 0.04)"
          }}
          className="bg-card rounded-2xl p-6 shadow-sm space-y-4 transition-all duration-300"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-semibold text-base">Worker Registrations & Uptime</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Total registered worker growth trends</p>
            </div>
            <div className="text-xs text-muted-foreground">
              Current: <strong className="text-foreground font-mono">{totalWorkers}</strong>
            </div>
          </div>
          <TrendChart id="growth" data={activeChartData.growth} labels={activeChartData.labels} strokeColor="var(--primary)" fillColor="rgba(16, 185, 129, 0.08)" />
        </motion.div>

        {/* Task Completions */}
        <motion.div 
          variants={itemVariants}
          whileHover={{ 
            borderColor: "rgba(59, 130, 246, 0.2)",
            boxShadow: "0 10px 30px -10px rgba(0, 0, 0, 0.04)"
          }}
          className="bg-card rounded-2xl p-6 shadow-sm space-y-4 transition-all duration-300"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-semibold text-base">Task Completion Volume</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Daily and weekly worker task logs</p>
            </div>
            <div className="text-xs text-muted-foreground">
              Total Submissions: <strong className="text-foreground font-mono">{submissions.length}</strong>
            </div>
          </div>
          <TrendChart id="completions" data={completionsData.completions} labels={completionsData.labels} strokeColor="#3b82f6" fillColor="rgba(59, 130, 246, 0.08)" />
        </motion.div>

        {/* Financial Flow */}
        <motion.div 
          variants={itemVariants}
          whileHover={{ 
            borderColor: "rgba(245, 158, 11, 0.2)",
            boxShadow: "0 10px 30px -10px rgba(0, 0, 0, 0.04)"
          }}
          className="bg-card rounded-2xl p-6 shadow-sm space-y-4 transition-all duration-300"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-semibold text-base">Platform Financial Flow</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Deposits vs payouts matching</p>
            </div>
            <div className="text-xs text-muted-foreground">
              Total Ledger Pool: <strong className="text-foreground font-mono">{formatCurrency(platformBalance).replace('NGN', '₦')}</strong>
            </div>
          </div>
          <TrendChart id="financials" data={financialsData.financials} labels={financialsData.labels} strokeColor="#f59e0b" fillColor="rgba(245, 158, 11, 0.08)" isCurrency />
        </motion.div>

        {/* System Load Diagnostics Panel */}
        <motion.div 
          variants={itemVariants}
          whileHover={{ 
            borderColor: "rgba(99, 102, 241, 0.2)",
            boxShadow: "0 10px 30px -10px rgba(0, 0, 0, 0.04)"
          }}
          className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between transition-all duration-300"
        >
          <div className="space-y-4">
            <h3 className="font-heading font-semibold text-base">System Diagnostics Summary</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <motion.div
                whileHover={{ scale: 1.03, backgroundColor: "rgba(16, 185, 129, 0.06)" }}
                className="bg-muted/40 rounded-xl p-3.5 space-y-1 transition-all duration-200 cursor-pointer"
              >
                <span className="text-muted-foreground">Database Write Latency</span>
                <div className="text-base font-bold font-mono text-emerald-500">2.4ms</div>
              </motion.div>
              <motion.div
                whileHover={{ scale: 1.03, backgroundColor: "rgba(16, 185, 129, 0.06)" }}
                className="bg-muted/40 rounded-xl p-3.5 space-y-1 transition-all duration-200 cursor-pointer"
              >
                <span className="text-muted-foreground">Redis Cache Hit-ratio</span>
                <div className="text-base font-bold font-mono text-emerald-500">99.4%</div>
              </motion.div>
              <motion.div
                whileHover={{ scale: 1.03, backgroundColor: "rgba(59, 130, 246, 0.06)" }}
                className="bg-muted/40 rounded-xl p-3.5 space-y-1 transition-all duration-200 cursor-pointer"
              >
                <span className="text-muted-foreground">Queue Congestion Level</span>
                <div className="text-base font-bold font-mono text-emerald-500 font-medium">Normal (0.01)</div>
              </motion.div>
              <motion.div
                whileHover={{ scale: 1.03, backgroundColor: "rgba(99, 102, 241, 0.06)" }}
                className="bg-muted/40 rounded-xl p-3.5 space-y-1 transition-all duration-200 cursor-pointer"
              >
                <span className="text-muted-foreground">Active Worker Streams</span>
                <div className="text-base font-bold font-mono text-blue-500">{onlineWorkers} active</div>
              </motion.div>
            </div>
          </div>

          <div className="border-t border-border/70 mt-5 pt-4 flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Zap className="size-4 text-emerald-500 animate-pulse" />
              <span>Jobs Dispatch Node: <strong>US-East-Vercel</strong></span>
            </div>
            <button
              onClick={() => { setActiveTab('System Health'); }}
              className="text-primary hover:underline font-semibold flex items-center gap-1"
            >
              Check System Health
              <ArrowUpRight className="size-3.5" />
            </button>
          </div>
        </motion.div>
      </div>

      {/* Grid: Recent Activity + Top Workers Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Recent Activity Feed */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-3 bg-card rounded-2xl p-6 shadow-sm"
        >
          <div className="flex items-center justify-between mb-1">
            <div>
              <h3 className="font-heading font-semibold text-base">Recent Activity</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Latest administrative and system actions</p>
            </div>
            <button
              onClick={() => setActiveTab('Audit Logs')}
              className="text-sm text-primary hover:underline font-semibold flex items-center gap-1 shrink-0"
            >
              View all
              <ArrowRight className="size-3.5" />
            </button>
          </div>

          <div className="divide-y divide-border/70 mt-3">
            {recentActivity.length === 0 && (
              <div className="py-8 text-center text-sm text-muted-foreground">No recent activity recorded yet.</div>
            )}
            {recentActivity.map(log => (
              <div key={log.id} className="py-3.5 flex items-start gap-3">
                <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                  log.status === 'Success' ? 'bg-emerald-500/10 text-emerald-500' :
                  log.status === 'Warning' ? 'bg-amber-500/10 text-amber-500' :
                  'bg-rose-500/10 text-rose-500'
                }`}>
                  {log.action.toLowerCase().includes('broadcast') ? <Megaphone className="size-4" /> :
                   log.action.toLowerCase().includes('worker') || log.action.toLowerCase().includes('group') ? <UserPlus className="size-4" /> :
                   log.status === 'Success' ? <CheckCircle className="size-4" /> :
                   log.status === 'Warning' ? <AlertCircle className="size-4" /> : <XCircle className="size-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground truncate">{log.action}</span>
                    <span className="text-xs text-muted-foreground shrink-0 font-mono">{timeAgo(log.timestamp)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground truncate mt-0.5">{log.details}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Top Workers Leaderboard Preview */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-2 bg-card rounded-2xl p-6 shadow-sm"
        >
          <div className="flex items-center justify-between mb-1">
            <div>
              <h3 className="font-heading font-semibold text-base">Top Workers</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Ranked by XP this period</p>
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
            {topWorkers.length === 0 && (
              <div className="py-8 text-center text-sm text-muted-foreground">No workers registered yet.</div>
            )}
            {topWorkers.map((worker, idx) => (
              <div key={worker.id} className="py-3 flex items-center gap-3">
                <span className={`size-6 rounded-full flex items-center justify-center text-xs font-bold font-mono shrink-0 ${
                  idx === 0 ? 'bg-amber-400/20 text-amber-600' :
                  idx === 1 ? 'bg-slate-300/30 text-slate-500' :
                  idx === 2 ? 'bg-orange-400/20 text-orange-600' :
                  'bg-muted text-muted-foreground'
                }`}>
                  {idx + 1}
                </span>
                <div className="size-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-xs shrink-0 select-none">
                  {worker.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-semibold text-foreground block truncate">{worker.name}</span>
                  <span className="text-xs text-muted-foreground">Level {worker.currentLevel} · {worker.tasksCompleted} tasks</span>
                </div>
                <span className="text-sm font-bold font-mono text-foreground shrink-0">{worker.xp.toLocaleString()} XP</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
