import { useEffect, useState, useMemo } from 'react';
import {
  FileBarChart,
  Loader2,
  Download,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileText,
  Zap,
  LayoutGrid,
  List,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ApiError } from '../lib/apiClient';
import { reportApi, type ReportType, type ReportStatus, type ReportHistoryEntry, type PageInfo } from '../lib/api/report';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

const REPORT_TYPES: { value: ReportType; label: string }[] = [
  { value: 'financial_summary', label: 'Financial Summary' },
  { value: 'worker_growth', label: 'Worker Growth' },
  { value: 'task_performance', label: 'Task Performance' },
  { value: 'reviewer_performance', label: 'Reviewer Performance' },
  { value: 'withdrawal_payout', label: 'Withdrawal & Payout' },
  { value: 'referral_program', label: 'Referral Program' },
  { value: 'risk_abuse', label: 'Risk & Abuse' },
  { value: 'integration_supply', label: 'Integration Supply' },
  { value: 'integration_profit', label: 'Integration Profit' },
];

function statusBadge(status: ReportStatus) {
  switch (status) {
    case 'READY':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50">
          <CheckCircle2 className="size-3" /> Ready
        </span>
      );
    case 'FAILED':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50">
          <XCircle className="size-3" /> Failed
        </span>
      );
    case 'TOO_LARGE':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50">
          <AlertTriangle className="size-3" /> Too Large
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400 animate-pulse border border-sky-200/50">
          <Clock className="size-3" /> {status === 'GENERATING' ? 'Generating' : 'Queued'}
        </span>
      );
  }
}

function labelize(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatValue(v: unknown): string {
  if (typeof v === 'number') return v.toLocaleString();
  if (v === null || v === undefined) return '—';
  return String(v);
}

function ReportPreview({ data }: { data: unknown }) {
  if (Array.isArray(data)) {
    if (data.length === 0) return <p className="text-sm text-muted-foreground py-4">No rows for this range.</p>;
    const columns = Object.keys(data[0] as Record<string, unknown>);
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-muted/40 border-b border-border/40 font-semibold text-muted-foreground uppercase tracking-wider">
              {columns.map((c) => (
                <th key={c} className="p-3">
                  {labelize(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/20 font-mono">
            {data.map((row, i) => (
              <tr key={i} className="hover:bg-muted/20">
                {columns.map((c) => (
                  <td key={c} className="p-3">
                    {formatValue((row as Record<string, unknown>)[c])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const obj = data as Record<string, unknown>;
  const scalarKeys = Object.keys(obj).filter((k) => typeof obj[k] !== 'object' || obj[k] === null);
  const listKeys = Object.keys(obj).filter((k) => Array.isArray(obj[k]));

  return (
    <div className="space-y-4">
      {scalarKeys.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {scalarKeys.map((k) => (
            <div key={k} className="bg-muted/20 rounded-xl p-3 border border-border/30">
              <span className="text-[10px] text-muted-foreground uppercase font-bold block">{labelize(k)}</span>
              <span className="text-sm font-bold font-mono text-foreground mt-0.5 block">{formatValue(obj[k])}</span>
            </div>
          ))}
        </div>
      )}
      {listKeys.map((lk) => (
        <div key={lk} className="space-y-2">
          <h4 className="text-xs font-bold text-muted-foreground uppercase">{labelize(lk)}</h4>
          <ReportPreview data={obj[lk]} />
        </div>
      ))}
    </div>
  );
}

export default function Reports() {
  const [reportType, setReportType] = useState<ReportType>('financial_summary');
  const [fromDate, setFromDate] = useState(() => isoDaysAgo(30));
  const [toDate, setToDate] = useState(() => isoDaysAgo(0));
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [history, setHistory] = useState<ReportHistoryEntry[]>([]);
  const [historyInfo, setHistoryInfo] = useState<PageInfo | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 10;
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [activePreview, setActivePreview] = useState<{ id: string; data: unknown } | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function loadHistory() {
      setHistoryLoading(true);
      setHistoryError('');
      try {
        const res = await reportApi.history({ page, per_page: perPage });
        if (!cancelled) {
          setHistory(res.data);
          setHistoryInfo(res.pageInfo);
        }
      } catch (err) {
        if (!cancelled) setHistoryError(errorMessage(err));
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    }
    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [page, refreshKey]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenError('');
    setGenerating(true);
    try {
      const entry = await reportApi.generate({
        report_type: reportType,
        from_date: fromDate,
        to_date: toDate,
      });

      if (entry.status === 'READY') {
        try {
          const detail = await reportApi.show(entry.id);
          setActivePreview({ id: entry.id, data: detail.data });
        } catch {
          // Ignore preview error
        }
      }
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setGenError(errorMessage(err));
    } finally {
      setGenerating(false);
    }
  }

  // Metrics
  const metrics = useMemo(() => {
    const total = historyInfo?.total ?? history.length;
    const ready = history.filter((h) => h.status === 'READY').length;
    const failed = history.filter((h) => h.status === 'FAILED').length;
    return { total, ready, failed };
  }, [history, historyInfo]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Platform Analytics & Reports Suite
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <FileBarChart className="size-3 text-primary" /> {metrics.total} Generated
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Generate custom data exports for financial summaries, worker growth, task payouts, and abuse audits.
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
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Ready Exports</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.ready}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <FileText className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Templates</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              8 Presets
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <XCircle className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Failed</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 leading-tight">
              {metrics.failed}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <FileBarChart className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Generated</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>
      </div>

      {/* Generator Controls Form */}
      <form onSubmit={handleGenerate} className="bg-card rounded-2xl p-5 sm:p-6 shadow-sm border border-border/40 space-y-4">
        <h2 className="text-sm font-heading font-bold text-foreground uppercase tracking-wider">Generate New Export Report</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2">
            <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Report Category</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportType)}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground border-none font-semibold cursor-pointer"
            >
              {REPORT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
            />
          </div>
        </div>

        {reportType === 'integration_profit' && (
          <p className="text-[11px] text-muted-foreground -mt-1">
            Integration Profit is a lifetime cumulative total since launch — the date range above is ignored for
            this report.
          </p>
        )}

        {genError && <div className="text-xs font-bold text-rose-500">{genError}</div>}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={generating}
            className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
          >
            {generating ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4" />}
            Generate Report Export
          </button>
        </div>
      </form>

      {/* Live Active Preview Drawer */}
      {activePreview && (
        <div className="bg-card rounded-2xl p-5 sm:p-6 shadow-sm border border-primary/30 space-y-4">
          <div className="flex justify-between items-center border-b border-border/30 pb-3">
            <h3 className="text-sm font-heading font-bold text-primary uppercase tracking-wider">
              Live Preview (Report #{activePreview.id})
            </h3>
            <button onClick={() => setActivePreview(null)} className="p-1 text-muted-foreground hover:text-foreground rounded-lg">
              <X className="size-4" />
            </button>
          </div>
          <ReportPreview data={activePreview.data} />
        </div>
      )}

      {/* Report History */}
      {historyLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Loading report history...</span>
        </div>
      ) : historyError ? (
        <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl text-sm font-semibold">{historyError}</div>
      ) : viewMode === 'cards' ? (
        /* Cards View */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {history.length === 0 ? (
              <div className="col-span-full py-16 text-center bg-card rounded-2xl border border-border/40 text-muted-foreground text-sm">
                No report history recorded yet.
              </div>
            ) : (
              history.map((h) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  key={h.id}
                  className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-bold text-primary uppercase font-mono">#{h.id ?? h.uuid}</span>
                        <h3 className="font-heading font-bold text-base text-foreground mt-0.5">{labelize(h.report_type ?? h.type)}</h3>
                      </div>
                      {statusBadge(h.status)}
                    </div>

                    <div className="bg-muted/20 p-3 rounded-xl space-y-1 text-xs font-mono">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Range:</span>
                        <span>
                          {h.from_date} → {h.to_date}
                        </span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>Created:</span>
                        <span>{formatDateTime(h.created_at)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border/30 flex justify-between items-center">
                    <span className="text-xs text-muted-foreground font-mono">{h.row_count ? `${h.row_count} rows` : '—'}</span>
                    {h.status === 'READY' && h.file_path && (
                      <a
                        href={reportApi.downloadUrl(h.id ?? h.uuid)}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition-all inline-flex items-center gap-1.5"
                      >
                        <Download className="size-3.5" /> CSV
                      </a>
                    )}
                  </div>
                </motion.div>
              ))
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
                  <th className="p-4">Report ID</th>
                  <th className="p-4">Report Type</th>
                  <th className="p-4">Date Range</th>
                  <th className="p-4 text-center">Row Count</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Download</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-muted-foreground">
                      No report history recorded.
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id} className="hover:bg-muted/30 transition-all">
                      <td className="p-4 font-mono font-bold text-muted-foreground">#{h.id ?? h.uuid}</td>
                      <td className="p-4 font-bold text-foreground">{labelize(h.report_type ?? h.type)}</td>
                      <td className="p-4 font-mono text-xs text-muted-foreground">
                        {h.from_date} → {h.to_date}
                      </td>
                      <td className="p-4 text-center font-mono font-bold">{h.row_count ?? '—'}</td>
                      <td className="p-4 text-center">{statusBadge(h.status)}</td>
                      <td className="p-4 text-right">
                        {h.status === 'READY' && h.file_path ? (
                          <a
                            href={reportApi.downloadUrl(h.id ?? h.uuid)}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-card hover:bg-muted text-primary font-bold rounded-lg text-xs px-2.5 py-1.5 border border-border/50 shadow-xs inline-flex items-center gap-1"
                          >
                            <Download className="size-3.5" /> CSV
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Footer */}
      {historyInfo && historyInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl p-4 shadow-sm border border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <span className="text-muted-foreground text-center sm:text-left">
            Showing Page <strong className="text-foreground">{historyInfo.currentPage}</strong> of <strong className="text-foreground">{historyInfo.lastPage}</strong> —{' '}
            <strong className="text-foreground">{historyInfo.total}</strong> total generated reports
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
              disabled={page === historyInfo.lastPage}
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
