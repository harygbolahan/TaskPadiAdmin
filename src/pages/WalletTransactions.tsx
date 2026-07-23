import React, { useState } from 'react';
import { 
  Search, 
  Download, 
  Filter, 
  ArrowUpRight, 
  ArrowDownRight,
  RefreshCw
} from 'lucide-react';
import type { LedgerEntry } from '../types/admin';

interface WalletTransactionsProps {
  ledgerLogs: LedgerEntry[];
}

export default function WalletTransactions({
  ledgerLogs
}: WalletTransactionsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const filteredLogs = ledgerLogs.filter(log => {
    const matchesSearch = 
      log.workerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.workerId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesType = typeFilter === 'All' || log.type === typeFilter;
    const matchesStatus = statusFilter === 'All' || log.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  const exportLedgerCSV = () => {
    const link = document.createElement('a');
    link.href = 'data:text/csv;charset=utf-8,TransactionID,WorkerID,WorkerName,Type,Amount,Timestamp,Status\n' +
      ledgerLogs.map(l => `"${l.id}","${l.workerId}","${l.workerName}","${l.type}",${l.amount},"${l.timestamp}","${l.status}"`).join('\n');
    link.setAttribute('download', 'tasker_ledger_transactions.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Financial Ledger Logs</h1>
          <p className="text-sm text-muted-foreground">Audit general transactions, export CSV spreadsheets summaries, and track payment disbursements logs.</p>
        </div>
        <button
          onClick={exportLedgerCSV}
          className="bg-card hover:bg-muted text-foreground border-none rounded-xl px-4 py-2 text-sm font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
        >
          <Download className="size-4" />
          Export Ledger (.CSV)
        </button>
      </div>

      {/* Filters */}
      <div className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search ledger by transaction reference, worker name, or ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
            />
          </div>

          <div className="flex gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
            >
              <option value="All">All Entry Types</option>
              <option value="Earning">Earning</option>
              <option value="Bonus">Bonus</option>
              <option value="Withdrawal">Withdrawal</option>
              <option value="Referral Commission">Referral Commission</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
            >
              <option value="All">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Reference ID</th>
                <th className="p-4">Worker ID / Name</th>
                <th className="p-4">Transaction Type</th>
                <th className="p-4 text-right">Amount</th>
                <th className="p-4">Timestamp</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">
                    No ledger entries found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredLogs.map(log => (
                  <tr key={log.id} className="hover:bg-muted/10 transition-all font-sans">
                    <td className="p-4 font-mono font-semibold text-muted-foreground">
                      {log.id}
                    </td>
                    <td className="p-4">
                      <div>
                        <span className="font-semibold text-foreground block">{log.workerName}</span>
                        <span className="text-sm text-muted-foreground font-mono">{log.workerId}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center gap-1 font-semibold ${
                        log.type === 'Withdrawal' ? 'text-rose-500' : 'text-emerald-500'
                      }`}>
                        {log.type === 'Withdrawal' ? (
                          <ArrowDownRight className="size-3.5" />
                        ) : (
                          <ArrowUpRight className="size-3.5" />
                        )}
                        {log.type}
                      </span>
                    </td>
                    <td className="p-4 text-right font-semibold font-mono text-foreground">
                      ₦{log.amount.toLocaleString()}
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                        log.status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20' :
                        log.status === 'Pending' ? 'bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-950/20' :
                        'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
