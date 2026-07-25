import { useEffect, useState } from 'react';
import {
  Award,
  Zap,
  Loader2,
  ChevronLeft,
  ChevronRight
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
type Period = 'Today' | 'This Week' | 'This Month' | 'All Time';

function registeredFromFor(period: Period): string | undefined {
  if (period === 'All Time') return undefined;
  const now = new Date();
  const from = new Date(now);
  if (period === 'Today') from.setDate(from.getDate() - 1);
  else if (period === 'This Week') from.setDate(from.getDate() - 7);
  else if (period === 'This Month') from.setDate(from.getDate() - 30);
  return from.toISOString();
}

export default function Leaderboards() {
  const [metricTab, setMetricTab] = useState<Metric>('XP');
  const [periodTab, setPeriodTab] = useState<Period>('All Time');

  const [workers, setWorkers] = useState<WorkerListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 20;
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
    return () => { cancelled = true; };
  }, [metricTab, periodTab, page]);

  const baseRank = pageInfo ? (pageInfo.currentPage - 1) * pageInfo.perPage : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Gamified Leaderboards & Rankings</h1>
          <p className="text-sm text-muted-foreground">Rank workers by cumulative XP or lifetime task volume, filtered by when they joined the platform.</p>
        </div>
      </div>

      {/* Control Tabs Toolbar */}
      <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center bg-card border-none p-4 rounded-xl shadow-sm">

        {/* Metric Selector */}
        <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold overflow-x-auto max-w-full">
          <button
            onClick={() => { setMetricTab('XP'); setPage(1); }}
            className={`px-4 py-1.5 rounded-md transition-all flex items-center gap-1 whitespace-nowrap ${
              metricTab === 'XP' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Award className="size-3.5 text-primary" />
            Highest XP
          </button>
          <button
            onClick={() => { setMetricTab('Active'); setPage(1); }}
            className={`px-4 py-1.5 rounded-md transition-all flex items-center gap-1 whitespace-nowrap ${
              metricTab === 'Active' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Zap className="size-3.5 text-blue-500" />
            Most Active
          </button>
        </div>

        {/* Period Selector — filters by join date (no per-period XP/task aggregation exists) */}
        <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold overflow-x-auto max-w-full">
          {(['Today', 'This Week', 'This Month', 'All Time'] as const).map(period => (
            <button
              key={period}
              onClick={() => { setPeriodTab(period); setPage(1); }}
              className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap ${
                periodTab === period ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {period}
            </button>
          ))}
        </div>

      </div>

      {periodTab !== 'All Time' && (
        <p className="text-xs text-muted-foreground -mt-4">
          Showing workers who joined {periodTab === 'Today' ? 'in the last 24 hours' : periodTab === 'This Week' ? 'in the last 7 days' : 'in the last 30 days'}, ranked by lifetime {metricTab === 'XP' ? 'XP' : 'tasks completed'}.
        </p>
      )}

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      {/* Leaderboard Rankings List */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden max-w-4xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4 w-16 text-center">Rank</th>
                <th className="p-4">Worker</th>
                <th className="p-4">Location</th>
                <th className="p-4 text-center">Level</th>
                <th className="p-4 text-right">Tasks Completed</th>
                <th className="p-4 text-right pr-6">XP Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr><td colSpan={6} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : workers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">
                    No workers found matching this filter.
                  </td>
                </tr>
              ) : (
                workers.map((w, idx) => {
                  const rank = baseRank + idx + 1;
                  return (
                    <tr key={w.uuid} className="hover:bg-muted/10 transition-all font-sans">
                      <td className="p-4 text-center font-bold font-mono">
                        {rank === 1 ? (
                          <span className="bg-amber-100 text-amber-800 rounded-full size-6 inline-flex items-center justify-center border border-amber-200">🥇</span>
                        ) : rank === 2 ? (
                          <span className="bg-slate-100 text-slate-800 rounded-full size-6 inline-flex items-center justify-center border border-slate-200">🥈</span>
                        ) : rank === 3 ? (
                          <span className="bg-orange-100 text-orange-800 rounded-full size-6 inline-flex items-center justify-center border border-orange-200">🥉</span>
                        ) : (
                          <span className="text-muted-foreground">#{rank}</span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2.5">
                          <div className="size-8 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                            {initials(w.full_name)}
                          </div>
                          <div className="min-w-0">
                            <span className="font-semibold text-foreground block truncate">{w.full_name}</span>
                            <span className="text-sm text-muted-foreground font-mono truncate block">{w.username ?? w.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-muted-foreground">
                        {[w.state, w.country_code].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td className="p-4 text-center">
                        <span className="bg-secondary text-primary font-bold px-1.5 py-0.5 rounded text-xs">
                          Lvl {w.level}
                        </span>
                      </td>
                      <td className="p-4 text-right font-semibold font-mono text-foreground">
                        {w.tasks_completed_count.toLocaleString()}
                      </td>
                      <td className="p-4 text-right font-semibold font-mono text-foreground pr-6">
                        {w.xp_total.toLocaleString()} XP
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl shadow-sm px-5 py-4 flex items-center justify-between text-sm max-w-4xl">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> workers
          </span>
          <div className="flex gap-1.5">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all border-none cursor-pointer flex items-center gap-1">
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button disabled={page === pageInfo.lastPage} onClick={() => setPage(p => p + 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all border-none cursor-pointer flex items-center gap-1">
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
