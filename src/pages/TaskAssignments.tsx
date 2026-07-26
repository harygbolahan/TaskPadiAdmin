import { useEffect, useState, useMemo } from 'react';
import {
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Search,
  RotateCcw,
  LayoutGrid,
  List,
  CheckCircle2,
  XCircle,
  ClipboardList,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ApiError } from '../lib/apiClient';
import { taskAssignmentApi, type TaskAssignmentListItem, type AssignmentStatus } from '../lib/api/taskAssignment';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

const STATUS_OPTIONS: AssignmentStatus[] = ['ACTIVE', 'SUBMITTED', 'COMPLETED', 'EXPIRED', 'ABANDONED', 'REJECTED_FINAL'];

function statusBadgeClasses(status: AssignmentStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200/50 dark:border-blue-800/40';
    case 'SUBMITTED':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/40';
    case 'COMPLETED':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/40';
    case 'EXPIRED':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/40';
    case 'ABANDONED':
      return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200/50 dark:border-slate-700/40';
    case 'REJECTED_FINAL':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/40';
  }
}

function getTimer(item: TaskAssignmentListItem, now: number): { text: string; color: string } {
  if (item.status !== 'ACTIVE' || !item.expires_at) return { text: item.status, color: 'text-muted-foreground' };

  const diff = new Date(item.expires_at).getTime() - now;
  if (diff <= 0) return { text: 'Expiring…', color: 'text-rose-500 font-bold' };

  const mins = Math.floor(diff / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  return {
    text: `${mins}m ${secs}s left`,
    color: mins < 10 ? 'text-rose-500 font-bold animate-pulse' : 'text-emerald-600 dark:text-emerald-400 font-bold font-mono',
  };
}

export default function TaskAssignments() {
  const [assignments, setAssignments] = useState<TaskAssignmentListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<{ currentPage: number; lastPage: number; total: number } | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 12;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [statusFilter, setStatusFilter] = useState<AssignmentStatus | 'All'>('All');
  const [workerUuidInput, setWorkerUuidInput] = useState('');
  const [taskUuidInput, setTaskUuidInput] = useState('');
  const [workerUuid, setWorkerUuid] = useState('');
  const [taskUuid, setTaskUuid] = useState('');

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setTimeout(() => {
      setWorkerUuid(workerUuidInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [workerUuidInput]);

  useEffect(() => {
    const t = setTimeout(() => {
      setTaskUuid(taskUuidInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [taskUuidInput]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await taskAssignmentApi.list({
          status: statusFilter === 'All' ? undefined : statusFilter,
          worker_uuid: workerUuid || undefined,
          task_uuid: taskUuid || undefined,
          page,
          per_page: perPage,
          sort: '-created_at',
        });
        if (!cancelled) {
          setAssignments(result.data);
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
  }, [statusFilter, workerUuid, taskUuid, page]);

  const isAnyFilterActive = useMemo(() => {
    return statusFilter !== 'All' || workerUuidInput !== '' || taskUuidInput !== '';
  }, [statusFilter, workerUuidInput, taskUuidInput]);

  function clearAllFilters() {
    setStatusFilter('All');
    setWorkerUuidInput('');
    setTaskUuidInput('');
    setPage(1);
  }

  // Metrics
  const metrics = useMemo(() => {
    const total = pageInfo?.total ?? assignments.length;
    const active = assignments.filter((a) => a.status === 'ACTIVE').length;
    const completed = assignments.filter((a) => a.status === 'COMPLETED' || a.status === 'SUBMITTED').length;
    const expired = assignments.filter((a) => a.status === 'EXPIRED' || a.status === 'ABANDONED').length;
    return { total, active, completed, expired };
  }, [assignments, pageInfo]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">Task Assignments & Timers</h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20">
              {metrics.total} Total
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Monitor real-time task allocations, active expiration timers, and worker submission progress.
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Clock className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Active Timers</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              {metrics.active}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Submitted / Done</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.completed}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <XCircle className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Expired / Abandoned</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 leading-tight">
              {metrics.expired}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <ClipboardList className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Loaded</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Filter by Worker UUID..."
                value={workerUuidInput}
                onChange={(e) => setWorkerUuidInput(e.target.value)}
                className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all border-none font-mono"
              />
              {workerUuidInput && (
                <button
                  onClick={() => setWorkerUuidInput('')}
                  className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-md transition-colors"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Filter by Task UUID..."
                value={taskUuidInput}
                onChange={(e) => setTaskUuidInput(e.target.value)}
                className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all border-none font-mono"
              />
              {taskUuidInput && (
                <button
                  onClick={() => setTaskUuidInput('')}
                  className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-md transition-colors"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex bg-muted/40 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 overflow-x-auto max-w-full">
            {(['All', ...STATUS_OPTIONS] as const).map((st) => (
              <button
                key={st}
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-3 py-2 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === st ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {st === 'All' ? 'All Statuses' : st}
              </button>
            ))}
          </div>

          {isAnyFilterActive && (
            <button
              onClick={clearAllFilters}
              className="text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 px-3.5 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 shrink-0 border-none cursor-pointer"
            >
              <RotateCcw className="size-3.5" /> Reset
            </button>
          )}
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
          <span className="text-sm font-medium text-muted-foreground">Loading assignments...</span>
        </div>
      ) : viewMode === 'cards' ? (
        /* Cards View */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {assignments.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-card rounded-2xl border border-border/40 shadow-sm space-y-3">
                <Clock className="size-10 text-muted-foreground/40 mx-auto" />
                <div className="text-base font-semibold text-foreground">No assignments found</div>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try clearing your search inputs or selecting a different status filter.
                </p>
              </div>
            ) : (
              assignments.map((item) => {
                const timer = getTimer(item, now);
                return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -10 }}
                    whileHover={{ y: -3 }}
                    transition={{ duration: 0.2 }}
                    key={item.uuid}
                    className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden border border-border/40 flex flex-col justify-between p-5 space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold text-primary uppercase tracking-wider block font-mono">
                            Assignment #{item.uuid.slice(0, 8)}
                          </span>
                          <h3 className="font-heading font-bold text-base text-foreground leading-snug hover:text-primary transition-colors line-clamp-1 mt-0.5">
                            {item.task.title}
                          </h3>
                        </div>

                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${statusBadgeClasses(item.status)}`}>
                          {item.status}
                        </span>
                      </div>

                      <div className="bg-muted/20 p-3 rounded-xl space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Worker Email</span>
                          <span className="font-semibold text-foreground truncate max-w-44">{item.worker.email ?? item.worker.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Reward</span>
                          <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400">
                            {item.task.reward_amount?.formatted ?? '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border/30 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs">
                        <Clock className="size-4 text-muted-foreground shrink-0" />
                        <span className={`font-mono ${timer.color}`}>{timer.text}</span>
                      </div>

                      <span className="text-[10px] font-mono text-muted-foreground">
                        {item.accepted_at ? new Date(item.accepted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                      </span>
                    </div>
                  </motion.div>
                );
              })
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        /* Table View */
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Assignment ID</th>
                  <th className="p-4">Task Campaign</th>
                  <th className="p-4">Worker</th>
                  <th className="p-4 text-center">Reward</th>
                  <th className="p-4 text-center">Timer Status</th>
                  <th className="p-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {assignments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-muted-foreground">
                      No task assignments found matching current filters.
                    </td>
                  </tr>
                ) : (
                  assignments.map((item) => {
                    const timer = getTimer(item, now);
                    return (
                      <tr key={item.uuid} className="hover:bg-muted/30 transition-all">
                        <td className="p-4 font-mono font-bold text-muted-foreground">#{item.uuid.slice(0, 8)}</td>
                        <td className="p-4 font-bold text-foreground">{item.task.title}</td>
                        <td className="p-4">
                          <span className="font-semibold text-foreground block">{item.worker.username ?? item.worker.email ?? item.worker.name}</span>
                          <span className="text-xs text-muted-foreground font-mono">{item.worker.email ?? item.worker.name}</span>
                        </td>
                        <td className="p-4 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {item.task.reward_amount?.formatted ?? '—'}
                        </td>
                        <td className="p-4 text-center font-mono font-bold">
                          <span className={timer.color}>{timer.text}</span>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(item.status)}`}>
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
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
            <strong className="text-foreground">{pageInfo.total}</strong> total assignments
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
