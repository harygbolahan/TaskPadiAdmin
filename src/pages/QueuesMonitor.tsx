import { useEffect, useState } from 'react';
import {
  Cpu,
  Loader2,
  AlertTriangle,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  LayoutGrid,
  List,
  Server
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { dashboardApi, type SystemHealthWidget } from '../lib/api/dashboard';
import { ApiError } from '../lib/apiClient';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

export default function QueuesMonitor() {
  const [data, setData] = useState<SystemHealthWidget | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const widget = await dashboardApi.widget('system_health');
        if (!cancelled) setData(widget);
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
  }, [refreshKey]);

  const totalQueued = data ? Object.values(data.queue_depths).reduce((a, b) => a + b, 0) : 0;
  const queueEntries = data ? Object.entries(data.queue_depths) : [];

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              System Health & Queue Monitor
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <Cpu className="size-3 text-primary" /> {queueEntries.length} Active Queues
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Real-time infrastructure telemetry — background queue depths, failed jobs, and webhook backlog.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setRefreshKey((k) => k + 1)}
            className="bg-card hover:bg-muted text-foreground text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl border border-border/50 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <RefreshCw className="size-4" /> Refresh Telemetry
          </button>

          {/* View Switcher */}
          <div className="flex bg-muted/60 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 shrink-0">
            <button
              onClick={() => setViewMode('cards')}
              className={`px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'cards' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="size-4" />
              Cards
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'table' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <List className="size-4" />
              Table
            </button>
          </div>
        </div>
      </div>

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Cpu className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Queued Jobs</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {totalQueued.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Failed Jobs</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 leading-tight">
              {data?.failed_jobs ?? 0}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <RotateCcw className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Webhook Backlog</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              {data?.webhook_backlog ?? 0}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Server className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Active Queues</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{queueEntries.length}</span>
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
          <span className="text-sm font-medium text-muted-foreground">Polling queue depths...</span>
        </div>
      ) : viewMode === 'cards' ? (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {queueEntries.map(([qName, depth]) => (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -10 }}
                key={qName}
                className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary uppercase font-mono">{qName}</span>
                  <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>

                <div>
                  <span className="text-xs text-muted-foreground uppercase font-semibold block">Queued Depth</span>
                  <span className="text-2xl font-bold font-mono text-foreground mt-0.5 block">{depth.toLocaleString()} jobs</span>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Queue Name</th>
                  <th className="p-4 text-center">Depth</th>
                  <th className="p-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {queueEntries.map(([qName, depth]) => (
                  <tr key={qName} className="hover:bg-muted/30 transition-all font-mono">
                    <td className="p-4 font-bold text-primary">{qName}</td>
                    <td className="p-4 text-center font-bold text-foreground">{depth.toLocaleString()} jobs</td>
                    <td className="p-4 text-center">
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                        <CheckCircle2 className="size-3" /> Active
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
