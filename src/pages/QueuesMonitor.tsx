import { useEffect, useState } from 'react';
import {
  Cpu,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Inbox
} from 'lucide-react';
import { ApiError } from '../lib/apiClient';
import { dashboardApi, type SystemHealthWidget } from '../lib/api/dashboard';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

export default function QueuesMonitor() {
  const [widget, setWidget] = useState<SystemHealthWidget | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await dashboardApi.widget('system_health');
        if (!cancelled) setWidget(result);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  const queueEntries = widget ? Object.entries(widget.queue_depths) : [];
  const totalQueued = queueEntries.reduce((sum, [, count]) => sum + count, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Queue &amp; Backlog Monitor</h1>
          <p className="text-sm text-muted-foreground">Aggregate counts straight off the database queue/failed-job tables — there is no per-job list or retry endpoint yet, so this reads counts only.</p>
        </div>
        <button
          onClick={() => setRefreshKey(k => k + 1)}
          disabled={loading}
          className="bg-secondary hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
        >
          <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      {loading && !widget ? (
        <div className="text-center py-16"><Loader2 className="size-6 animate-spin text-primary inline" /></div>
      ) : widget ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm font-sans">
            <div className="bg-card rounded-2xl p-6 shadow-sm space-y-1">
              <span className="text-xs text-muted-foreground uppercase font-bold flex items-center gap-1.5"><Cpu className="size-3.5" /> Queued Jobs</span>
              <div className="text-lg font-bold font-mono text-foreground">{totalQueued.toLocaleString()}</div>
            </div>
            <div className={`rounded-2xl p-6 shadow-sm space-y-1 ${widget.failed_jobs > 0 ? 'bg-rose-50/40 dark:bg-rose-950/10' : 'bg-card'}`}>
              <span className={`text-xs uppercase font-bold flex items-center gap-1.5 ${widget.failed_jobs > 0 ? 'text-rose-600' : 'text-muted-foreground'}`}><AlertTriangle className="size-3.5" /> Failed Jobs</span>
              <div className={`text-lg font-bold font-mono ${widget.failed_jobs > 0 ? 'text-rose-600' : 'text-foreground'}`}>{widget.failed_jobs.toLocaleString()}</div>
            </div>
            <div className="bg-card rounded-2xl p-6 shadow-sm space-y-1">
              <span className="text-xs text-muted-foreground uppercase font-bold flex items-center gap-1.5"><Inbox className="size-3.5" /> Webhook Backlog</span>
              <div className="text-lg font-bold font-mono text-foreground">{widget.webhook_backlog.toLocaleString()}</div>
            </div>
          </div>

          <div className="bg-card rounded-2xl shadow-sm overflow-hidden max-w-2xl">
            <div className="p-4 bg-muted/20">
              <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Depth by Queue</h3>
            </div>
            <div className="overflow-x-auto text-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Queue</th>
                    <th className="p-4 text-right pr-6">Depth</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-sans font-medium text-foreground">
                  {queueEntries.length === 0 ? (
                    <tr><td colSpan={2} className="p-8 text-center text-sm text-muted-foreground">No jobs currently queued.</td></tr>
                  ) : (
                    queueEntries.map(([queue, count]) => (
                      <tr key={queue} className="hover:bg-muted/10 transition-all">
                        <td className="p-4 font-mono">{queue}</td>
                        <td className="p-4 text-right pr-6 font-mono font-bold">{count.toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
