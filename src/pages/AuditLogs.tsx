import { Fragment, useEffect, useState } from 'react';
import {
  Terminal,
  ChevronDown,
  ChevronUp,
  Loader2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { ApiError } from '../lib/apiClient';
import { auditLogApi, type AuditLogEntry, type PageInfo } from '../lib/api/auditLog';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

function auditableBasename(fqcn: string): string {
  const parts = fqcn.split('\\');
  return parts[parts.length - 1] || fqcn;
}

export default function AuditLogs() {
  const [actionPrefix, setActionPrefix] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 25;

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedUuid, setExpandedUuid] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await auditLogApi.list({
          action_prefix: actionPrefix.trim() || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          page,
          per_page: perPage,
        });
        if (!cancelled) {
          setLogs(result.data);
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
  }, [actionPrefix, dateFrom, dateTo, page]);

  function toggleRowExpand(uuid: string) {
    setExpandedUuid(expandedUuid === uuid ? null : uuid);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Operations Audit Logs</h1>
          <p className="text-sm text-muted-foreground">Append-only trail of every administrative action, written by the backend at the moment it happens.</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Terminal className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Action prefix (e.g. admin., withdrawal., campaign.)"
              value={actionPrefix}
              onChange={(e) => { setActionPrefix(e.target.value); setPage(1); }}
              className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
            />
          </div>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
          />
        </div>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      {/* Table */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Actor</th>
                <th className="p-4">Action</th>
                <th className="p-4">Auditable</th>
                <th className="p-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans font-medium text-foreground">
              {loading ? (
                <tr><td colSpan={4} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={4} className="p-8 text-center text-sm text-muted-foreground">No audit entries found matching this filter.</td></tr>
              ) : (
                logs.map(log => {
                  const isExpanded = expandedUuid === log.uuid;
                  const hasDetail = log.changes !== null || log.context !== null;
                  return (
                    <Fragment key={log.uuid}>
                      <tr
                        onClick={() => hasDetail && toggleRowExpand(log.uuid)}
                        className={`hover:bg-muted/10 transition-all ${hasDetail ? 'cursor-pointer' : ''}`}
                      >
                        <td className="p-4">
                          <span className="font-semibold block">{log.actor?.full_name ?? 'System'}</span>
                          <span className="text-xs text-muted-foreground font-mono uppercase">{log.actor_type}</span>
                        </td>
                        <td className="p-4 text-foreground font-semibold font-mono flex items-center gap-1.5">
                          {log.action}
                          {hasDetail && (isExpanded ? <ChevronUp className="size-3.5 text-muted-foreground" /> : <ChevronDown className="size-3.5 text-muted-foreground" />)}
                        </td>
                        <td className="p-4 text-muted-foreground font-mono text-xs">
                          {auditableBasename(log.auditable_type)} #{log.auditable_id}
                        </td>
                        <td className="p-4 text-muted-foreground">{formatDateTime(log.created_at)}</td>
                      </tr>

                      {isExpanded && hasDetail && (
                        <tr className="bg-muted/10">
                          <td colSpan={4} className="p-4 space-y-3 font-sans text-sm">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div className="border-none rounded-xl p-3 bg-card space-y-1">
                                <span className="text-xs text-muted-foreground font-bold uppercase">Changes</span>
                                <pre className="font-mono text-xs text-foreground bg-muted/40 p-2 rounded overflow-x-auto">
                                  {log.changes ? JSON.stringify(log.changes, null, 2) : 'null'}
                                </pre>
                              </div>
                              <div className="border-none rounded-xl p-3 bg-card space-y-1">
                                <span className="text-xs text-muted-foreground font-bold uppercase">Context</span>
                                <pre className="font-mono text-xs text-foreground bg-muted/40 p-2 rounded overflow-x-auto">
                                  {log.context ? JSON.stringify(log.context, null, 2) : 'null'}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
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
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> entries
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
