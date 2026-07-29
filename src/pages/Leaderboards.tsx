import { useEffect, useState, useMemo } from 'react';
import {
  Award,
  Zap,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Trophy,
  Crown,
  LayoutGrid,
  List
} from 'lucide-react';

import { ApiError } from '../lib/apiClient';
import { workerApi, type WorkerListItem, type PageInfo } from '../lib/api/worker';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

type Metric = 'XP' | 'Active';
// Labeled by join-date window, not activity window — there is no per-period
// XP/task aggregation on the backend, only a `registered_from` filter on the
// worker list. A worker's XP/task totals shown here are always lifetime
// totals; this only narrows *which* workers are ranked, by when they signed up.
type Period = 'All Time' | 'Joined Last 30 Days' | 'Joined Last 7 Days' | 'Joined Last 24h';

function registeredFromFor(period: Period): string | undefined {
  if (period === 'All Time') return undefined;
  const now = new Date();
  const from = new Date(now);
  if (period === 'Joined Last 24h') from.setDate(from.getDate() - 1);
  else if (period === 'Joined Last 7 Days') from.setDate(from.getDate() - 7);
  else if (period === 'Joined Last 30 Days') from.setDate(from.getDate() - 30);
  return from.toISOString();
}

export default function Leaderboards() {
  const [metricTab, setMetricTab] = useState<Metric>('XP');
  const [periodTab, setPeriodTab] = useState<Period>('All Time');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [workers, setWorkers] = useState<WorkerListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 15;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await workerApi.list({
          sort: metricTab === 'XP' ? '-xp_total' : '-tasks_completed_count',
          registered_from: registeredFromFor(periodTab),
          page,
          per_page: perPage,
        });
        if (!cancelled) {
          setWorkers(result.data);
          setPageInfo(result.pageInfo);
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [metricTab, periodTab, page]);

  const baseRank = pageInfo ? (pageInfo.currentPage - 1) * pageInfo.perPage : 0;

  // Split top 3 podium contenders
  const topThree = useMemo(() => {
    return page === 1 ? workers.slice(0, 3) : [];
  }, [workers, page]);

  const remainingWorkers = useMemo(() => {
    return page === 1 ? workers.slice(3) : workers;
  }, [workers, page]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Gamified Leaderboards & Rankings
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <Trophy className="size-3 text-amber-500" /> Live Rankings
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Rank earners by lifetime XP or lifetime task volume. The date filter narrows the pool to workers who <em>joined</em> within that window — it does not recompute XP/tasks earned in-period.
          </p>
        </div>

        {/* View Switcher */}
        <div className="flex bg-muted/60 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 shrink-0 self-stretch sm:self-auto justify-center">
          <button
            onClick={() => setViewMode('cards')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'cards' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <LayoutGrid className="size-4" />
            Cards
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'table' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <List className="size-4" />
            Table
          </button>
        </div>
      </div>

      {/* Control Toolbar Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Metric Selector */}
          <div className="flex bg-muted/40 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1">
            <button
              onClick={() => {
                setMetricTab('XP');
                setPage(1);
              }}
              className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                metricTab === 'XP' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Award className="size-4 text-amber-500" />
              Highest XP
            </button>
            <button
              onClick={() => {
                setMetricTab('Active');
                setPage(1);
              }}
              className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                metricTab === 'Active' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Zap className="size-4 text-primary" />
              Most Tasks Completed
            </button>
          </div>

          {/* Join-date window selector — see subtitle: this filters by signup date, not activity period */}
          <div className="flex bg-muted/40 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 overflow-x-auto max-w-full">
            {(['All Time', 'Joined Last 30 Days', 'Joined Last 7 Days', 'Joined Last 24h'] as const).map((period) => (
              <button
                key={period}
                onClick={() => {
                  setPeriodTab(period);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  periodTab === period ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {period}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 p-4 rounded-2xl text-sm font-semibold border border-rose-200 dark:border-rose-800/40">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Calculating leaderboard rankings...</span>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top 3 Podium Showcase (Only on Page 1) */}
          {page === 1 && topThree.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 pt-2">
              {/* #1 Winner Gold Card */}
              {topThree[0] && (
                <div className="bg-gradient-to-b from-amber-500/15 via-card to-card rounded-2xl p-5 border border-amber-500/30 shadow-md relative overflow-hidden flex flex-col justify-between space-y-4 sm:order-2">
                  <div className="flex items-center justify-between">
                    <span className="bg-amber-500 text-slate-950 text-xs font-extrabold px-3 py-1 rounded-full flex items-center gap-1 shadow-xs">
                      <Crown className="size-3.5" /> 1st Place
                    </span>
                    <span className="text-xs font-bold text-amber-600 font-mono uppercase">Champion 🥇</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="size-14 rounded-2xl bg-amber-500 text-slate-950 font-heading font-extrabold text-xl flex items-center justify-center shadow-md">
                      {initials(topThree[0].full_name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-heading font-bold text-base text-foreground truncate">{topThree[0].full_name}</h3>
                      <span className="text-xs text-muted-foreground font-mono block truncate">
                        {topThree[0].username ? `@${topThree[0].username}` : topThree[0].email}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-muted/20 p-3 rounded-xl text-xs">
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Total XP</span>
                      <span className="font-bold font-mono text-amber-600 text-sm">{topThree[0].xp_total.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Tasks Done</span>
                      <span className="font-bold font-mono text-foreground text-sm">{topThree[0].tasks_completed_count}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* #2 Silver Card */}
              {topThree[1] && (
                <div className="bg-card rounded-2xl p-5 border border-border/40 shadow-sm flex flex-col justify-between space-y-4 sm:order-1">
                  <div className="flex items-center justify-between">
                    <span className="bg-slate-300 dark:bg-slate-700 text-slate-900 dark:text-slate-100 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                      2nd Place
                    </span>
                    <span className="text-xs font-bold text-muted-foreground font-mono uppercase">Silver 🥈</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="size-12 rounded-2xl bg-slate-200 dark:bg-slate-800 text-foreground font-heading font-bold text-lg flex items-center justify-center">
                      {initials(topThree[1].full_name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-heading font-bold text-sm sm:text-base text-foreground truncate">{topThree[1].full_name}</h3>
                      <span className="text-xs text-muted-foreground font-mono block truncate">
                        {topThree[1].username ? `@${topThree[1].username}` : topThree[1].email}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-muted/20 p-3 rounded-xl text-xs">
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Total XP</span>
                      <span className="font-bold font-mono text-foreground">{topThree[1].xp_total.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Tasks Done</span>
                      <span className="font-bold font-mono text-foreground">{topThree[1].tasks_completed_count}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* #3 Bronze Card */}
              {topThree[2] && (
                <div className="bg-card rounded-2xl p-5 border border-border/40 shadow-sm flex flex-col justify-between space-y-4 sm:order-3">
                  <div className="flex items-center justify-between">
                    <span className="bg-amber-700/20 text-amber-700 dark:text-amber-300 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                      3rd Place
                    </span>
                    <span className="text-xs font-bold text-amber-700 font-mono uppercase">Bronze 🥉</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="size-12 rounded-2xl bg-amber-700/10 text-amber-700 font-heading font-bold text-lg flex items-center justify-center">
                      {initials(topThree[2].full_name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-heading font-bold text-sm sm:text-base text-foreground truncate">{topThree[2].full_name}</h3>
                      <span className="text-xs text-muted-foreground font-mono block truncate">
                        {topThree[2].username ? `@${topThree[2].username}` : topThree[2].email}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-muted/20 p-3 rounded-xl text-xs">
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Total XP</span>
                      <span className="font-bold font-mono text-foreground">{topThree[2].xp_total.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Tasks Done</span>
                      <span className="font-bold font-mono text-foreground">{topThree[2].tasks_completed_count}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Directory Listings */}
          {viewMode === 'cards' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {remainingWorkers.map((worker, index) => {
                const rank = baseRank + (page === 1 ? index + 4 : index + 1);
                return (
                  <div
                    key={worker.uuid}
                    className="bg-card rounded-2xl shadow-sm border border-border/40 p-5 space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="size-7 rounded-lg bg-muted text-muted-foreground font-mono font-bold text-xs flex items-center justify-center">
                          #{rank}
                        </span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          Level {worker.level}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="size-11 rounded-2xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0">
                          {initials(worker.full_name)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-heading font-bold text-sm sm:text-base text-foreground truncate">{worker.full_name}</h3>
                          <span className="text-xs text-muted-foreground font-mono block truncate">
                            {worker.username ? `@${worker.username}` : worker.email}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 bg-muted/20 p-2.5 rounded-xl text-xs font-mono">
                        <div>
                          <span className="text-[10px] text-muted-foreground uppercase block font-semibold">XP Total</span>
                          <span className="font-bold text-amber-600 dark:text-amber-400">{worker.xp_total.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground uppercase block font-semibold">Tasks Completed</span>
                          <span className="font-bold text-foreground">{worker.tasks_completed_count}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[700px]">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      <th className="p-4 w-12 text-center">Rank</th>
                      <th className="p-4">Earner Profile</th>
                      <th className="p-4 text-center">Level</th>
                      <th className="p-4 text-center">Lifetime XP</th>
                      <th className="p-4 text-center">Tasks Completed</th>
                      <th className="p-4 text-center">Approval Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                    {workers.map((worker, index) => {
                      const rank = baseRank + index + 1;
                      return (
                        <tr key={worker.uuid} className="hover:bg-muted/30 transition-all">
                          <td className="p-4 text-center font-mono font-bold text-muted-foreground">#{rank}</td>
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="size-9 rounded-xl bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                                {initials(worker.full_name)}
                              </div>
                              <div className="min-w-0">
                                <span className="font-bold text-foreground block">{worker.full_name}</span>
                                <span className="text-xs text-muted-foreground font-mono">{worker.email}</span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4 text-center font-bold">
                            <span className="bg-primary/10 text-primary rounded px-2 py-0.5 text-xs">Lvl {worker.level}</span>
                          </td>
                          <td className="p-4 text-center font-mono font-bold text-amber-600 dark:text-amber-400">
                            {worker.xp_total.toLocaleString()} XP
                          </td>
                          <td className="p-4 text-center font-mono font-bold text-foreground">{worker.tasks_completed_count}</td>
                          <td className="p-4 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {Math.round(worker.approval_rate)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pagination Footer */}
      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl p-4 shadow-sm border border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <span className="text-muted-foreground text-center sm:text-left">
            Showing Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> —{' '}
            <strong className="text-foreground">{pageInfo.total}</strong> total ranked earners
          </span>
          <div className="flex gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 disabled:hover:bg-muted font-bold transition-all border-none cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button
              disabled={page === pageInfo.lastPage}
              onClick={() => setPage((p) => p + 1)}
              className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 disabled:hover:bg-muted font-bold transition-all border-none cursor-pointer flex items-center gap-1"
            >
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
