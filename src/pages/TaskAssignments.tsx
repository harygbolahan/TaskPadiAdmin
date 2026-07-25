import { useEffect, useState } from 'react';
import {
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { ApiError } from '../lib/apiClient';
import { taskAssignmentApi, type TaskAssignmentListItem, type AssignmentStatus } from '../lib/api/taskAssignment';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

const STATUS_OPTIONS: AssignmentStatus[] = ['ACTIVE', 'SUBMITTED', 'COMPLETED', 'EXPIRED', 'ABANDONED', 'REJECTED_FINAL'];

function statusBadgeClasses(status: AssignmentStatus): string {
  switch (status) {
    case 'ACTIVE': return 'bg-blue-50 text-blue-700 border border-blue-100 dark:bg-blue-950/20';
    case 'SUBMITTED': return 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20';
    case 'COMPLETED': return 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20';
    case 'EXPIRED': return 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20';
    case 'ABANDONED': return 'bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800';
    case 'REJECTED_FINAL': return 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20';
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
    color: mins < 10 ? 'text-rose-500 font-semibold animate-pulse' : 'text-emerald-500 font-semibold font-mono'
  };
}

export default function TaskAssignments() {
  const [assignments, setAssignments] = useState<TaskAssignmentListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<{ currentPage: number; lastPage: number; total: number } | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 20;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState<AssignmentStatus | 'All'>('All');
  const [workerUuidInput, setWorkerUuidInput] = useState('');
  const [taskUuidInput, setTaskUuidInput] = useState('');
  const [workerUuid, setWorkerUuid] = useState('');
  const [taskUuid, setTaskUuid] = useState('');

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setTimeout(() => { setWorkerUuid(workerUuidInput.trim()); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [workerUuidInput]);

  useEffect(() => {
    const t = setTimeout(() => { setTaskUuid(taskUuidInput.trim()); setPage(1); }, 400);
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
    return () => { cancelled = true; };
  }, [statusFilter, workerUuid, taskUuid, page]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Task Reservations & Assignments</h1>
          <p className="text-sm text-muted-foreground">Monitor live slot reservations across every worker and task, and track expiry timers in real time.</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <input
            type="text"
            placeholder="Filter by worker UUID…"
            value={workerUuidInput}
            onChange={(e) => setWorkerUuidInput(e.target.value)}
            className="flex-1 border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono placeholder:font-sans"
          />
          <input
            type="text"
            placeholder="Filter by task UUID…"
            value={taskUuidInput}
            onChange={(e) => setTaskUuidInput(e.target.value)}
            className="flex-1 border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono placeholder:font-sans"
          />

          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value as AssignmentStatus | 'All'); setPage(1); }}
            className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
          >
            <option value="All">All Statuses</option>
            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      {/* Table */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Reservation ID</th>
                <th className="p-4">Worker</th>
                <th className="p-4">Reserved Task</th>
                <th className="p-4 text-center">Attempts</th>
                <th className="p-4">Accepted At</th>
                <th className="p-4">Lock Expiration / Timer</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : assignments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">
                    No active assignments found matching criteria.
                  </td>
                </tr>
              ) : (
                assignments.map(item => {
                  const timer = getTimer(item, now);
                  return (
                    <tr key={item.uuid} className="hover:bg-muted/10 transition-all font-sans">
                      <td className="p-4 font-mono font-semibold text-muted-foreground">
                        {item.uuid.slice(0, 8)}
                      </td>
                      <td className="p-4">
                        <div>
                          <span className="font-semibold text-foreground block">{item.worker.name}</span>
                          <span className="text-xs text-muted-foreground font-mono">{item.worker.uuid.slice(0, 8)}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="font-semibold text-foreground" title={item.task.title}>
                          {item.task.title}
                        </span>
                      </td>
                      <td className="p-4 text-center font-mono text-muted-foreground">
                        {item.attempts_used}
                      </td>
                      <td className="p-4 text-muted-foreground">
                        {item.accepted_at ? new Date(item.accepted_at).toLocaleString() : '—'}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          <Clock className="size-3.5 text-muted-foreground shrink-0" />
                          <span className={timer.color}>{timer.text}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadgeClasses(item.status)}`}>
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

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl shadow-sm px-5 py-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> assignments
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
