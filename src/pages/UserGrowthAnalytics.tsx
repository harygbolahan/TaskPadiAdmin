import { useState } from 'react';
import {
  Users,
  UserPlus,
  TrendingUp,
  Zap,
  Mail,
  Phone,
  ShieldCheck,
  Globe2
} from 'lucide-react';
import { motion } from 'framer-motion';
import TrendChart from '../components/TrendChart';
import type { Worker } from '../types/admin';

interface UserGrowthAnalyticsProps {
  workers: Worker[];
}

type TimeFilter = 'Today' | '7 Days' | '30 Days' | '90 Days' | '1 Year';

export default function UserGrowthAnalytics({ workers }: UserGrowthAnalyticsProps) {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('30 Days');

  const totalUsers = workers.length;

  const daysSinceJoin = (dateJoined: string) => (Date.now() - new Date(dateJoined).getTime()) / (1000 * 60 * 60 * 24);
  const newThisWeek = workers.filter(w => daysSinceJoin(w.dateJoined) <= 7).length;
  const newThisMonth = workers.filter(w => daysSinceJoin(w.dateJoined) <= 30).length;

  const activatedUsers = workers.filter(w => w.tasksCompleted > 0).length;
  const activationRate = totalUsers > 0 ? (activatedUsers / totalUsers) * 100 : 0;

  // Simulated growth rate vs prior period, anchored to the real current total
  const priorPeriodEstimate = Math.max(totalUsers - newThisMonth, 1);
  const growthRate = ((totalUsers - priorPeriodEstimate) / priorPeriodEstimate) * 100;

  // Verification funnel from real worker verification flags
  const emailVerified = workers.filter(w => w.verificationStatus.email).length;
  const phoneVerified = workers.filter(w => w.verificationStatus.email && w.verificationStatus.phone).length;
  const kycVerified = workers.filter(w => w.verificationStatus.identity).length;

  const funnelStages = [
    { label: 'Registered Accounts', count: totalUsers, icon: Users, color: 'bg-slate-400' },
    { label: 'Email Verified', count: emailVerified, icon: Mail, color: 'bg-blue-500' },
    { label: 'Phone Verified', count: phoneVerified, icon: Phone, color: 'bg-amber-500' },
    { label: 'KYC (Identity) Verified', count: kycVerified, icon: ShieldCheck, color: 'bg-emerald-500' }
  ];

  // Country distribution from real worker records
  const countryMap = new Map<string, number>();
  workers.forEach(w => countryMap.set(w.country, (countryMap.get(w.country) || 0) + 1));
  const countryDistribution = [...countryMap.entries()]
    .map(([country, count]) => ({ country, count, pct: totalUsers > 0 ? (count / totalUsers) * 100 : 0 }))
    .sort((a, b) => b.count - a.count);

  // Level distribution from real worker records
  const levelMap = new Map<number, number>();
  workers.forEach(w => levelMap.set(w.currentLevel, (levelMap.get(w.currentLevel) || 0) + 1));
  const levelDistribution = [...levelMap.entries()]
    .map(([level, count]) => ({ level, count, pct: totalUsers > 0 ? (count / totalUsers) * 100 : 0 }))
    .sort((a, b) => a.level - b.level);

  // Mock trend series anchored to the real current total (same convention as Dashboard)
  const getChartData = (filter: TimeFilter) => {
    const filters = {
      'Today': {
        labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
        signups: [Math.max(totalUsers - 5, 0), Math.max(totalUsers - 4, 0), Math.max(totalUsers - 3, 0), Math.max(totalUsers - 2, 0), Math.max(totalUsers - 2, 0), Math.max(totalUsers - 1, 0), totalUsers]
      },
      '7 Days': {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        signups: [
          Math.max(Math.round(totalUsers * 0.55), 0),
          Math.max(Math.round(totalUsers * 0.63), 0),
          Math.max(Math.round(totalUsers * 0.71), 0),
          Math.max(Math.round(totalUsers * 0.79), 0),
          Math.max(Math.round(totalUsers * 0.88), 0),
          Math.max(Math.round(totalUsers * 0.95), 0),
          totalUsers
        ]
      },
      '30 Days': {
        labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
        signups: [
          Math.max(Math.round(totalUsers * 0.35), 0),
          Math.max(Math.round(totalUsers * 0.58), 0),
          Math.max(Math.round(totalUsers * 0.8), 0),
          totalUsers
        ]
      },
      '90 Days': {
        labels: ['May', 'Jun', 'Jul'],
        signups: [Math.max(Math.round(totalUsers * 0.4), 0), Math.max(Math.round(totalUsers * 0.72), 0), totalUsers]
      },
      '1 Year': {
        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
        signups: [
          Math.max(Math.round(totalUsers * 0.15), 0),
          Math.max(Math.round(totalUsers * 0.4), 0),
          Math.max(Math.round(totalUsers * 0.7), 0),
          totalUsers
        ]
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
          <h1 className="text-2xl font-heading font-semibold tracking-tight">User Growth Analytics</h1>
          <p className="text-sm text-muted-foreground">Monitor signup velocity, verification funnel drop-off, and worker acquisition mix by region.</p>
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
                    layoutId="userGrowthActiveFilter"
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
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Users</span>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500">
              <Users className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold tracking-tight font-heading">{totalUsers.toLocaleString()}</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span>Registered worker accounts</span>
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">New This Month</span>
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-500">
              <UserPlus className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold tracking-tight font-heading">{newThisMonth}</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span className="text-blue-500 font-semibold bg-blue-500/10 px-1.5 py-0.5 rounded-md">{newThisWeek}</span>
              <span>joined this week</span>
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Growth Rate</span>
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-500">
              <TrendingUp className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold tracking-tight font-heading">{growthRate >= 0 ? '+' : ''}{growthRate.toFixed(1)}%</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span>Month-over-month acquisition</span>
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Activation Rate</span>
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500">
              <Zap className="size-4.5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-bold tracking-tight font-heading">{activationRate.toFixed(0)}%</span>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2.5">
              <span>{activatedUsers}/{totalUsers} completed a first task</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Trend + Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <motion.div variants={itemVariants} className="lg:col-span-3 bg-card rounded-2xl p-6 shadow-sm space-y-4">
          <div>
            <h3 className="font-heading font-semibold text-base">Cumulative Signup Growth</h3>
            <p className="text-sm text-muted-foreground mt-0.5">Total registered worker accounts over time</p>
          </div>
          <TrendChart id="signups" data={chartData.signups} labels={chartData.labels} strokeColor="var(--primary)" fillColor="rgba(16, 185, 129, 0.08)" />
        </motion.div>

        <motion.div variants={itemVariants} className="lg:col-span-2 bg-card rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="font-heading font-semibold text-base">Verification Funnel</h3>
          <div className="space-y-3">
            {funnelStages.map((stage, idx) => {
              const pct = totalUsers > 0 ? (stage.count / totalUsers) * 100 : 0;
              const Icon = stage.icon;
              return (
                <div key={stage.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground font-medium flex items-center gap-1.5">
                      <Icon className="size-3.5" />
                      {stage.label}
                    </span>
                    <span className="font-bold font-mono text-foreground">{stage.count}</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, delay: 0.1 + idx * 0.05 }}
                      className={`${stage.color} h-full rounded-full`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>

      {/* Country + Level Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-1.5">
            <Globe2 className="size-4.5 text-muted-foreground" />
            <h3 className="font-heading font-semibold text-base">Worker Distribution by Country</h3>
          </div>
          <div className="space-y-3">
            {countryDistribution.map(row => (
              <div key={row.country} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-foreground font-medium">{row.country}</span>
                  <span className="text-muted-foreground font-mono">{row.count} · {row.pct.toFixed(0)}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${row.pct}%` }}
                    transition={{ duration: 0.6, delay: 0.1 }}
                    className="bg-primary h-full rounded-full"
                  />
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="font-heading font-semibold text-base">Worker Level Distribution</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {levelDistribution.map(row => (
              <div key={row.level} className="bg-muted/40 rounded-xl p-4 text-center space-y-1">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Level {row.level}</span>
                <div className="text-xl font-bold font-mono text-foreground">{row.count}</div>
                <span className="text-xs text-muted-foreground">{row.pct.toFixed(0)}% of workers</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
