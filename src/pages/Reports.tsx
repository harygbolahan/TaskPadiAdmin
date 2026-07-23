import React, { useState } from 'react';
import { 
  FileText, 
  Download, 
  Search, 
  Calendar, 
  Filter, 
  Sliders,
  TrendingUp,
  FileSpreadsheet
} from 'lucide-react';

export default function Reports() {
  const [reportType, setReportType] = useState<'Worker' | 'Task' | 'Withdrawal' | 'Wallet' | 'Referral'>('Worker');
  const [startDate, setStartDate] = useState('2026-07-01');
  const [endDate, setEndDate] = useState('2026-07-19');
  
  const [reportGenerated, setReportGenerated] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleGenerateReport = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setReportGenerated(false);

    // Simulate load delay
    setTimeout(() => {
      setLoading(false);
      setReportGenerated(true);
    }, 1500);
  };

  const handleExport = (format: 'CSV' | 'Excel' | 'PDF') => {
    alert(`Exporting ${reportType} Report as ${format} format...`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">System Reports Suite</h1>
          <p className="text-sm text-muted-foreground">Extract operational summaries, generate transaction audit sheets, and export custom date range reports.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Parameters Form (Col 4) */}
        <form onSubmit={handleGenerateReport} className="lg:col-span-4 bg-card rounded-2xl p-6 shadow-sm space-y-4 text-sm font-sans">
          <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Sliders className="size-4 text-primary" />
            Report Parameters
          </h3>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase">Report Module</label>
            <select
              value={reportType}
              onChange={(e) => { setReportType(e.target.value as any); setReportGenerated(false); }}
              className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
            >
              <option value="Worker">Worker Registrations & Levels Report</option>
              <option value="Task">Micro-Tasks Completion & Volume Report</option>
              <option value="Withdrawal">Withdrawal Payout & Fees Audit Report</option>
              <option value="Wallet">Platform Wallet Balance Sheet Report</option>
              <option value="Referral">Referrals Commissions & Top Referrers Report</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase flex items-center gap-1">
                <Calendar className="size-3 text-muted-foreground" />
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setReportGenerated(false); }}
                className="w-full border-none p-2 rounded-xl text-sm bg-muted/40 focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase flex items-center gap-1">
                <Calendar className="size-3 text-muted-foreground" />
                End Date
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setReportGenerated(false); }}
                className="w-full border-none p-2 rounded-xl text-sm bg-muted/40 focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary hover:bg-primary/95 text-primary-foreground font-bold text-sm py-2.5 rounded-xl shadow-sm transition-all cursor-pointer text-center"
          >
            {loading ? 'Compiling Metrics...' : 'Generate Report Preview'}
          </button>
        </form>

        {/* Report Preview Display (Col 8) */}
        <div className="lg:col-span-8 bg-card rounded-2xl shadow-sm overflow-hidden h-[450px] flex flex-col justify-between">
          
          <div className="p-4 bg-muted/20 flex justify-between items-center">
            <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Report Workspace</h3>
            {reportGenerated && (
              <div className="flex gap-2">
                <button
                  onClick={() => handleExport('CSV')}
                  className="bg-card hover:bg-muted text-foreground border-none text-sm font-bold px-2 py-1.5 rounded transition-all flex items-center gap-1"
                >
                  <FileSpreadsheet className="size-3.5 text-emerald-500" />
                  CSV
                </button>
                <button
                  onClick={() => handleExport('Excel')}
                  className="bg-card hover:bg-muted text-foreground border-none text-sm font-bold px-2 py-1.5 rounded transition-all flex items-center gap-1"
                >
                  <FileSpreadsheet className="size-3.5 text-blue-500" />
                  Excel
                </button>
                <button
                  onClick={() => handleExport('PDF')}
                  className="bg-card hover:bg-muted text-foreground border-none text-sm font-bold px-2 py-1.5 rounded transition-all flex items-center gap-1"
                >
                  <FileText className="size-3.5 text-rose-500" />
                  PDF
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center space-y-3">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-muted-foreground">Aggregating database rows logs...</span>
            </div>
          ) : !reportGenerated ? (
            /* Empty state */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <FileText className="size-12 text-muted-foreground/40" />
              <h4 className="font-heading font-semibold text-foreground text-sm">No Report Generated</h4>
              <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
                Choose a module parameters and click generate. We will extract database transactions records, calculate summary indices, and compile charts sheets.
              </p>
            </div>
          ) : (
            /* Mock summary data displayed */
            <div className="flex-1 p-6 overflow-y-auto space-y-6 text-sm font-sans">
              <div className="border-b border-border/50 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground">{reportType} Analytics Summary</h2>
                <span className="text-sm text-muted-foreground block font-mono">Date Range: {startDate} to {endDate}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl p-3 bg-muted/5 space-y-1">
                  <span className="text-muted-foreground text-sm">Total Sample Records</span>
                  <div className="text-lg font-bold font-mono text-foreground">4,802 units</div>
                </div>
                <div className="rounded-2xl p-3 bg-muted/5 space-y-1">
                  <span className="text-muted-foreground text-sm">Aggregated Value</span>
                  <div className="text-lg font-bold font-mono text-primary">₦284,500</div>
                </div>
                <div className="rounded-2xl p-3 bg-muted/5 space-y-1">
                  <span className="text-muted-foreground text-sm">System Accuracy Check</span>
                  <div className="text-lg font-bold font-mono text-emerald-500">100% OK</div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold text-muted-foreground uppercase">Key metrics findings</span>
                <p className="text-muted-foreground leading-relaxed">
                  During this reporting bracket, worker actions remained stable. Payout latency dropped below 120ms. Platform liquidity reserve ratios are within secure thresholds. Auto checkers completed 99.4% of verifications.
                </p>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
