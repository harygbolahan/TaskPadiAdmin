import { useEffect, useState, useMemo } from 'react';
import {
  Terminal,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { ApiError } from '../lib/apiClient';
import { auditLogApi, type AuditLogEntry, type PageInfo } from '../lib/api/auditLog';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

function actorLabel(log: AuditLogEntry): string {
  if (log.actor?.full_name) return log.actor.full_name;
  return log.actor_type || 'System';
}

export default function AuditLogs() {
  const [actionInput, setActionInput] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 20;

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setActionFilter(actionInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [actionInput]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await auditLogApi.list({
          action_prefix: actionFilter || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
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
  }, [actionFilter, dateFrom, dateTo, page]);

  const filteredLogs = useMemo(() => {
    const term = searchTerm.toLowerCase();
    if (!term) return logs;
    return logs.filter((log) => {
      return (
        log.action.toLowerCase().includes(term) ||
        actorLabel(log).toLowerCase().includes(term) ||
        log.auditable_type.toLowerCase().includes(term) ||
        log.uuid.toLowerCase().includes(term)
      );
    });
  }, [logs, searchTerm]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Administrative Audit Logs
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <Terminal className="size-3 text-primary" /> {pageInfo?.total ?? logs.length} Logged Events
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Immutable system audit trail tracking administrative actions, configuration changes, and security events.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search loaded logs by action, admin, or target..."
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

          <div className="relative w-full lg:w-64">
            <input
              type="text"
              placeholder="Filter by action prefix (e.g. worker.suspend)..."
              value={actionInput}
              onChange={(e) => setActionInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
            />
            {actionInput && (
              <button
                onClick={() => setActionInput('')}
                className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-md"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              className="px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              className="px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
            />
          </div>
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
          <span className="text-sm font-medium text-muted-foreground">Loading audit logs...</span>
        </div>
      ) : (
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Action</th>
                  <th className="p-4">Admin User</th>
                  <th className="p-4">Target</th>
                  <th className="p-4 text-center">Timestamp</th>
                  <th className="p-4 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm font-medium text-foreground">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-12 text-center text-muted-foreground">
                      No audit logs found for this filter.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <>
                      <tr
                        key={log.uuid}
                        onClick={() => setExpandedId(expandedId === log.uuid ? null : log.uuid)}
                        className="hover:bg-muted/30 transition-all cursor-pointer"
                      >
                        <td className="p-4 font-bold text-primary font-mono">{log.action}</td>
                        <td className="p-4 font-semibold flex items-center gap-1.5">
                          <ShieldCheck className="size-3.5 text-muted-foreground shrink-0" />
                          {actorLabel(log)}
                        </td>
                        <td className="p-4 font-mono text-xs text-muted-foreground">
                          {log.auditable_type}
                          {log.auditable_id ? ` #${log.auditable_id}` : ''}
                        </td>
                        <td className="p-4 text-center font-mono text-xs text-muted-foreground">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="p-4 text-center">
                          <ChevronDown
                            className={`size-4 text-muted-foreground transition-transform ${expandedId === log.uuid ? 'rotate-180' : ''}`}
                          />
                        </td>
                      </tr>
                      <AnimatePresence>
                        {expandedId === log.uuid && (
                          <tr key={`${log.uuid}-detail`}>
                            <td colSpan={5} className="p-0 border-none">
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden bg-muted/20"
                              >
                                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                                  <div>
                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">Changes</span>
                                    <pre className="bg-card border border-border/40 rounded-xl p-3 text-[11px] font-mono overflow-x-auto max-h-48 overflow-y-auto">
                                      {log.changes ? JSON.stringify(log.changes, null, 2) : 'null'}
                                    </pre>
                                  </div>
                                  <div>
                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">Context</span>
                                    <pre className="bg-card border border-border/40 rounded-xl p-3 text-[11px] font-mono overflow-x-auto max-h-48 overflow-y-auto">
                                      {log.context ? JSON.stringify(log.context, null, 2) : 'null'}
                                    </pre>
                                  </div>
                                </div>
                              </motion.div>
                            </td>
                          </tr>
                        )}
                      </AnimatePresence>
                    </>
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
            <strong className="text-foreground">{pageInfo.total}</strong> total audit events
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
