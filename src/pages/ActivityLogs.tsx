import { useEffect, useState, useMemo } from 'react';
import {
  Activity,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  LayoutGrid,
  List,
  UserCheck,
  Zap
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ApiError } from '../lib/apiClient';
import { workerActivityApi, type WorkerActivityEvent, type WorkerActivityType, type PageInfo } from '../lib/api/workerActivity';

const ACTIVITY_TYPES: { value: WorkerActivityType; label: string }[] = [
  { value: 'level_up', label: 'Level Up' },
  { value: 'xp_granted', label: 'XP Granted' },
  { value: 'badge_unlocked', label: 'Badge Unlocked' },
  { value: 'milestone_reached', label: 'Milestone Reached' },
  { value: 'withdrawal_requested', label: 'Withdrawal Requested' },
  { value: 'joined_platform', label: 'Joined Platform' },
];

function typeLabel(type: string): string {
  return ACTIVITY_TYPES.find((t) => t.value === type)?.label ?? type;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

export default function ActivityLogs() {
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 20;

  const [logs, setLogs] = useState<WorkerActivityEvent[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await workerActivityApi.list({
          type: typeFilter || undefined,
          page,
          per_page: perPage,
        });
        if (!cancelled) {
          setLogs(res.data);
          setPageInfo(res.pageInfo);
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
  }, [typeFilter, page]);

  const filteredLogs = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return logs.filter((log) => {
      return (
        log.type.toLowerCase().includes(term) ||
        log.worker?.full_name.toLowerCase().includes(term) ||
        log.worker?.uuid.toLowerCase().includes(term) ||
        log.uuid.toLowerCase().includes(term)
      );
    });
  }, [logs, searchTerm]);

  const metrics = useMemo(() => {
    const total = pageInfo?.total ?? logs.length;
    const gamificationEvents = logs.filter((l) => l.type === 'level_up' || l.type === 'badge_unlocked' || l.type === 'milestone_reached' || l.type === 'xp_granted').length;
    const withdrawalEvents = logs.filter((l) => l.type === 'withdrawal_requested').length;
    return { total, gamificationEvents, withdrawalEvents };
  }, [logs, pageInfo]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Worker Activity Logs
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <Activity className="size-3 text-primary" /> {metrics.total} Total Events
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Gamification and account events: level ups, badges, milestones, withdrawal requests, and new worker registrations.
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

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <UserCheck className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Gamification Events</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              {metrics.gamificationEvents}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Zap className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Withdrawals Requested</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.withdrawalEvents}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md col-span-2 lg:col-span-1">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Activity className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Recorded</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by event type or worker name/ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-md"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-64 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
          >
            <option value="">All Event Types</option>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 p-4 rounded-2xl text-sm font-semibold border border-rose-200 dark:border-rose-800/40">
          {error}
        </div>
      )}

      {/* Directory Contents */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Loading activity logs...</span>
        </div>
      ) : viewMode === 'cards' ? (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredLogs.length === 0 ? (
              <div className="col-span-full py-16 text-center bg-card rounded-2xl border border-border/40 text-muted-foreground text-sm">
                No activity logs found.
              </div>
            ) : (
              filteredLogs.map((item) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  key={item.uuid}
                  className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-bold text-primary uppercase font-mono">{item.uuid.slice(0, 8)}</span>
                        <h3 className="font-heading font-bold text-base text-foreground mt-0.5">{typeLabel(item.type)}</h3>
                      </div>
                    </div>

                    <div className="bg-muted/20 p-3 rounded-xl space-y-1 text-xs font-mono">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Worker</span>
                        <span className="font-bold text-foreground">{item.worker?.full_name ?? '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Worker ID</span>
                        <span className="font-bold text-foreground">{item.worker?.uuid.slice(0, 8) ?? '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Created</span>
                        <span className="text-foreground">{formatDateTime(item.created_at)}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Event ID</th>
                  <th className="p-4">Event Type</th>
                  <th className="p-4">Worker</th>
                  <th className="p-4">Worker ID</th>
                  <th className="p-4 text-center">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm font-mono">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-12 text-center text-muted-foreground">
                      No activity logs found.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((item) => (
                    <tr key={item.uuid} className="hover:bg-muted/30 transition-all">
                      <td className="p-4 font-bold text-muted-foreground">{item.uuid.slice(0, 8)}</td>
                      <td className="p-4 font-bold text-primary">{typeLabel(item.type)}</td>
                      <td className="p-4 text-foreground">{item.worker?.full_name ?? '—'}</td>
                      <td className="p-4 text-foreground">{item.worker?.uuid.slice(0, 8) ?? '—'}</td>
                      <td className="p-4 text-center text-muted-foreground">{formatDateTime(item.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Footer */}
      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl p-4 shadow-sm border border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <span className="text-muted-foreground text-center sm:text-left">
            Showing Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> —{' '}
            <strong className="text-foreground">{pageInfo.total}</strong> total activity logs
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
