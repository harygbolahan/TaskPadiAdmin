import { useEffect, useState } from 'react';
import {
  FileBarChart,
  Loader2,
  Download,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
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
];

function statusBadge(status: ReportStatus) {
  switch (status) {
    case 'READY':
      return <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"><CheckCircle2 className="size-3" /> Ready</span>;
    case 'FAILED':
      return <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400"><XCircle className="size-3" /> Failed</span>;
    case 'TOO_LARGE':
      return <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400"><AlertTriangle className="size-3" /> Too Large</span>;
    default:
      return <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400 animate-pulse"><Clock className="size-3" /> {status === 'GENERATING' ? 'Generating' : 'Queued'}</span>;
  }
}

function labelize(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function formatValue(v: unknown): string {
  if (typeof v === 'number') return v.toLocaleString();
  if (v === null || v === undefined) return '—';
  return String(v);
}

/** Generic renderer: each report type has a different real shape, so rather than build 8 bespoke UIs, render scalars as stat tiles and nested arrays-of-objects as sub-tables. */
function ReportPreview({ data }: { data: unknown }) {
  if (Array.isArray(data)) {
    if (data.length === 0) return <p className="text-sm text-muted-foreground">No rows for this range.</p>;
    const columns = Object.keys(data[0] as Record<string, unknown>);
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-muted/40 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {columns.map(c => <th key={c} className="p-3">{labelize(c)}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.map((row, i) => (
              <tr key={i}>
                {columns.map(c => <td key={c} className="p-3 font-mono text-xs">{formatValue((row as Record<string, unknown>)[c])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const obj = data as Record<string, unknown>;
  const scalarKeys = Object.keys(obj).filter(k => typeof obj[k] !== 'object' || obj[k] === null);
  const listKeys = Object.keys(obj).filter(k => Array.isArray(obj[k]));

  return (
    <div className="space-y-5">
      {scalarKeys.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {scalarKeys.map(k => (
            <div key={k} className="bg-muted/30 rounded-xl p-3">
              <span className="text-xs text-muted-foreground uppercase font-bold block">{labelize(k)}</span>
              <span className="text-base font-bold font-mono text-foreground">{formatValue(obj[k])}</span>
            </div>
          ))}
        </div>
      )}
      {listKeys.map(k => (
        <div key={k} className="space-y-2">
          <span className="text-xs text-muted-foreground uppercase font-bold">{labelize(k)}</span>
          <ReportPreview data={obj[k]} />
        </div>
      ))}
    </div>
  );
}

export default function Reports() {
  const [reportType, setReportType] = useState<ReportType>('financial_summary');
  const [dateFrom, setDateFrom] = useState(isoDaysAgo(30));
  const [dateTo, setDateTo] = useState(isoDaysAgo(0));

  const [preview, setPreview] = useState<unknown>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState('');

  const [history, setHistoryRows] = useState<ReportHistoryEntry[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [page, setPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [downloadBusy, setDownloadBusy] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<{ uuid: string; message: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setHistoryLoading(true);
      try {
        const result = await reportApi.history({ page, per_page: 10 });
        if (!cancelled) {
          setHistoryRows(result.data);
          setPageInfo(result.pageInfo);
        }
      } catch {
        // history errors surface as an empty table; the page's primary flows (preview/export) already report their own errors.
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [page, refreshKey]);

  // Poll while anything is still in-flight, so "submit -> pending -> ready" is visible without a manual refresh.
  useEffect(() => {
    const hasPending = history.some(r => r.status === 'QUEUED' || r.status === 'GENERATING');
    if (!hasPending) return;
    const t = setInterval(() => setRefreshKey(k => k + 1), 3000);
    return () => clearInterval(t);
  }, [history]);

  async function generatePreview() {
    setPreviewLoading(true);
    setPreviewError('');
    setPreview(null);
    try {
      const result = await reportApi.view(reportType, { date_from: dateFrom, date_to: dateTo });
      setPreview(result);
    } catch (err) {
      setPreviewError(errorMessage(err));
    } finally {
      setPreviewLoading(false);
    }
  }

  async function submitExport() {
    setExportBusy(true);
    setExportError('');
    try {
      await reportApi.export(reportType, { date_from: dateFrom, date_to: dateTo });
      setPage(1);
      setRefreshKey(k => k + 1);
    } catch (err) {
      setExportError(errorMessage(err));
    } finally {
      setExportBusy(false);
    }
  }

  async function downloadRow(row: ReportHistoryEntry) {
    setDownloadBusy(row.uuid);
    setDownloadError(null);
    try {
      const { download_url } = await reportApi.downloadLink(row.uuid);
      window.open(download_url, '_blank');
    } catch (err) {
      setDownloadError({ uuid: row.uuid, message: errorMessage(err) });
    } finally {
      setDownloadBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-semibold tracking-tight">Reports Suite</h1>
        <p className="text-sm text-muted-foreground">Preview a report instantly, or queue a real CSV export — exports run on a background queue and appear below once ready.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: controls */}
        <div className="lg:col-span-4 bg-card rounded-2xl p-6 shadow-sm space-y-4 h-fit">
          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase">Report Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportType)}
              className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
            >
              {REPORT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">From</label>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">To</label>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45" />
            </div>
          </div>

          <button
            onClick={generatePreview}
            disabled={previewLoading}
            className="w-full bg-secondary hover:bg-muted text-foreground text-sm font-bold px-4 py-2.5 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1.5"
          >
            {previewLoading && <Loader2 className="size-3.5 animate-spin" />}
            Preview Report
          </button>

          <button
            onClick={submitExport}
            disabled={exportBusy}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2.5 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1.5"
          >
            {exportBusy && <Loader2 className="size-3.5 animate-spin" />}
            Queue CSV Export
          </button>
          {exportError && <div className="text-sm text-rose-500 font-semibold">{exportError}</div>}
          <p className="text-xs text-muted-foreground">Exporting queues a background job — watch the History table below for it to flip from Queued to Ready, then download it there.</p>
        </div>

        {/* Right: preview */}
        <div className="lg:col-span-8 bg-card rounded-2xl p-6 shadow-sm">
          <h3 className="font-heading font-semibold text-sm text-foreground mb-4 flex items-center gap-1.5">
            <FileBarChart className="size-4 text-primary" /> Report Preview
          </h3>
          {previewLoading ? (
            <div className="text-center py-12"><Loader2 className="size-5 animate-spin text-primary inline" /></div>
          ) : previewError ? (
            <div className="text-sm text-rose-500 font-semibold">{previewError}</div>
          ) : preview !== null ? (
            <ReportPreview data={preview} />
          ) : (
            <p className="text-sm text-muted-foreground text-center py-12">Choose a report type and date range, then click Preview Report.</p>
          )}
        </div>
      </div>

      {/* History */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 bg-muted/20">
          <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Export History</h3>
        </div>
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Type</th>
                <th className="p-4">Status</th>
                <th className="p-4">Rows</th>
                <th className="p-4">Requested By</th>
                <th className="p-4">Completed</th>
                <th className="p-4 text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans font-medium text-foreground">
              {historyLoading ? (
                <tr><td colSpan={6} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : history.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">No exports queued yet.</td></tr>
              ) : (
                history.map(r => (
                  <tr key={r.uuid} className="hover:bg-muted/10 transition-all">
                    <td className="p-4 font-mono text-xs">{r.type}</td>
                    <td className="p-4">{statusBadge(r.status)}</td>
                    <td className="p-4 text-muted-foreground font-mono">{r.row_count ?? '—'}</td>
                    <td className="p-4 text-muted-foreground">{r.requested_by ?? '—'}</td>
                    <td className="p-4 text-muted-foreground">{formatDateTime(r.completed_at)}</td>
                    <td className="p-4 text-right pr-6">
                      {r.status === 'READY' ? (
                        <button
                          onClick={() => downloadRow(r)}
                          disabled={downloadBusy === r.uuid}
                          className="bg-secondary hover:bg-muted text-foreground text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40 inline-flex items-center gap-1"
                        >
                          {downloadBusy === r.uuid ? <Loader2 className="size-3 animate-spin" /> : <Download className="size-3" />}
                          Download
                        </button>
                      ) : r.status === 'FAILED' ? (
                        <span className="text-xs text-rose-500" title={r.error ?? undefined}>{r.error ?? 'Failed'}</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                      {downloadError?.uuid === r.uuid && (
                        <div className="text-xs text-rose-500 font-semibold mt-1">{downloadError.message}</div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl shadow-sm px-5 py-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> exports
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
