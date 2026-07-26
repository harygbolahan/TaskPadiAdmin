import { useEffect, useState } from 'react';
import {
  Loader2,
  AlertTriangle,
  Cpu,
  Database,
  Globe,
  RefreshCw
} from 'lucide-react';
import { dashboardApi, type SystemHealthWidget } from '@/lib/api/dashboard';

export default function SystemHealth() {
  const [widget, setWidget] = useState<SystemHealthWidget | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    dashboardApi
      .widget('system_health')
      .then((w) => {
        if (!cancelled) setWidget(w);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load system health metrics.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const totalQueued = widget ? Object.values(widget.queue_depths).reduce((sum, n) => sum + n, 0) : 0;

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              System Infrastructure Health
            </h1>
            <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-200/50 flex items-center gap-1">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" /> Operational
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Real-time telemetry monitoring background queue depths, failed jobs, webhook backlog, and microservice latencies.
          </p>
        </div>

        <button
          onClick={() => setRefreshKey((k) => k + 1)}
          className="bg-card hover:bg-muted text-foreground text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl border border-border/50 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <RefreshCw className="size-4" /> Refresh Telemetry
        </button>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 p-4 rounded-2xl text-sm font-semibold border border-rose-200 dark:border-rose-800/40">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Polling infrastructure status...</span>
        </div>
      ) : widget ? (
        <div className="space-y-6">
          {/* KPI Metric Telemetry Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-card rounded-2xl p-5 shadow-sm border border-border/40 flex items-center gap-4 transition-all hover:shadow-md">
              <div className="size-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Cpu className="size-6" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Queued Jobs</span>
                <span className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
                  {totalQueued.toLocaleString()} jobs
                </span>
              </div>
            </div>

            <div
              className={`rounded-2xl p-5 shadow-sm border flex items-center gap-4 transition-all hover:shadow-md ${
                widget.failed_jobs > 0 ? 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200' : 'bg-card border-border/40'
              }`}
            >
              <div
                className={`size-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  widget.failed_jobs > 0 ? 'bg-rose-500/10 text-rose-600' : 'bg-primary/10 text-primary'
                }`}
              >
                <AlertTriangle className="size-6" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Failed Jobs</span>
                <span
                  className={`text-2xl font-bold font-mono leading-tight ${
                    widget.failed_jobs > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'
                  }`}
                >
                  {widget.failed_jobs.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="bg-card rounded-2xl p-5 shadow-sm border border-border/40 flex items-center gap-4 transition-all hover:shadow-md">
              <div className="size-12 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Globe className="size-6" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Webhook Backlog</span>
                <span className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
                  {widget.webhook_backlog.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Queue Depths Detailed Breakdown Card */}
          <div className="bg-card rounded-2xl p-6 shadow-sm border border-border/40 space-y-4">
            <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
              <Database className="size-5 text-primary" /> Active Queue Depths Breakdown
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {Object.entries(widget.queue_depths).map(([qName, depth]) => (
                <div key={qName} className="bg-muted/20 p-4 rounded-2xl border border-border/30 space-y-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase font-mono">{qName} Queue</span>
                  <span className="text-lg font-bold font-mono text-foreground block">{depth.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
