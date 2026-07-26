import { useState, useMemo } from 'react';
import {
  Terminal,
  Search,
  X,
  LayoutGrid,
  List,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Globe
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { ApiLog } from '../types/admin';

interface ApiLogsProps {
  apiLogs: ApiLog[];
}

export default function ApiLogs({ apiLogs }: ApiLogsProps) {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');

  const methods = useMemo(() => {
    const mSet = new Set(apiLogs.map((l) => l.method));
    return ['ALL', ...Array.from(mSet)];
  }, [apiLogs]);

  const filteredLogs = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return apiLogs.filter((log) => {
      const endpointStr = log.endpoint ?? log.url;
      const ipStr = log.ipAddress ?? log.clientIp;
      const matchesSearch =
        endpointStr.toLowerCase().includes(term) ||
        ipStr.toLowerCase().includes(term) ||
        log.id.toLowerCase().includes(term);
      const matchesMethod = methodFilter === 'ALL' || log.method === methodFilter;
      return matchesSearch && matchesMethod;
    });
  }, [apiLogs, searchTerm, methodFilter]);

  const metrics = useMemo(() => {
    const total = apiLogs.length;
    const success = apiLogs.filter((l) => l.statusCode < 400).length;
    const errors = apiLogs.filter((l) => l.statusCode >= 400).length;
    const avgLatency = total > 0 ? Math.round(apiLogs.reduce((acc, l) => acc + l.latencyMs, 0) / total) : 0;
    return { total, success, errors, avgLatency };
  }, [apiLogs]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              API HTTP Request Logs
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <Terminal className="size-3 text-primary" /> {metrics.total} Requests
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Monitor real-time webhook payload callbacks, REST endpoints, and microservice latencies.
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
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">2xx Success</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.success}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Errors</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 leading-tight">
              {metrics.errors}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Clock className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Avg Latency</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              {metrics.avgLatency}ms
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Globe className="size-5" />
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
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search API logs by endpoint URI or IP address..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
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

          <div className="flex bg-muted/40 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 overflow-x-auto max-w-full">
            {methods.map((m) => (
              <button
                key={m}
                onClick={() => setMethodFilter(m)}
                className={`px-3.5 py-2 rounded-lg transition-all whitespace-nowrap cursor-pointer font-mono ${
                  methodFilter === m ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {m === 'ALL' ? 'All Methods' : m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Directory Contents */}
      {viewMode === 'cards' ? (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredLogs.map((log) => (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -10 }}
                key={log.id}
                className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-primary uppercase font-mono">{log.method}</span>
                      <h3 className="font-mono font-bold text-sm text-foreground truncate mt-0.5" title={log.endpoint}>
                        {log.endpoint}
                      </h3>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 font-mono ${
                        log.statusCode < 400
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50'
                      }`}
                    >
                      {log.statusCode}
                    </span>
                  </div>

                  <div className="bg-muted/20 p-3 rounded-xl space-y-1 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Latency</span>
                      <span className="font-bold text-foreground">{log.latencyMs}ms</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">IP Address</span>
                      <span className="text-foreground">{log.ipAddress ?? log.clientIp}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Timestamp</span>
                      <span className="text-foreground">{new Date(log.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Method</th>
                  <th className="p-4">Endpoint URI</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Latency</th>
                  <th className="p-4">IP Address</th>
                  <th className="p-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm font-mono">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-muted/30 transition-all">
                    <td className="p-4 font-bold text-primary">{log.method}</td>
                    <td className="p-4 font-semibold text-foreground max-w-xs truncate" title={log.endpoint ?? log.url}>
                      {log.endpoint ?? log.url}
                    </td>
                    <td className="p-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          log.statusCode < 400
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                        }`}
                      >
                        {log.statusCode}
                      </span>
                    </td>
                    <td className="p-4 text-right text-muted-foreground">{log.latencyMs}ms</td>
                    <td className="p-4 text-muted-foreground">{log.ipAddress ?? log.clientIp}</td>
                    <td className="p-4 text-muted-foreground font-sans">{new Date(log.timestamp).toLocaleString()}</td>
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
