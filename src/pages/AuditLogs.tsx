import React, { useState } from 'react';
import { 
  Search, 
  Filter, 
  Terminal, 
  CheckCircle, 
  XCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import type { AuditLog } from '../types/admin';

// Extend AuditLog type internally to match prompt: Old Value, New Value, IP, Browser
interface DetailedAuditLog extends AuditLog {
  oldValue?: string;
  newValue?: string;
  ipAddress: string;
  browser: string;
}

interface AuditLogsProps {
  auditLogs: AuditLog[];
}

export default function AuditLogs({
  auditLogs
}: AuditLogsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  
  // Expanded log row state for details
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Extend initial mock audit logs to include required fields
  const mockDetailedLogs: DetailedAuditLog[] = auditLogs.map((log, idx) => {
    let details: Partial<DetailedAuditLog> = {
      ipAddress: idx === 0 ? '102.89.44.12' : idx === 1 ? '197.210.64.12' : '102.89.23.45',
      browser: 'Chrome 124.0 / macOS Catalina',
      oldValue: idx === 1 ? 'Kuda, access' : undefined,
      newValue: idx === 1 ? 'Kuda, access, Moniepoint' : undefined
    };
    return { ...log, ...details } as DetailedAuditLog;
  });

  const filteredLogs = mockDetailedLogs.filter(log => {
    const matchesSearch = 
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.adminName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'All' || log.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const toggleRowExpand = (id: string) => {
    if (expandedLogId === id) {
      setExpandedLogId(null);
    } else {
      setExpandedLogId(id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Operations Audit Logs</h1>
          <p className="text-sm text-muted-foreground">Audit every administrative modification, track browser signatures, and inspect before/after properties comparison values.</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search audit logs by admin, action title, reference, or details..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
          >
            <option value="All">All Statuses</option>
            <option value="Success">Success</option>
            <option value="Warning">Warning</option>
            <option value="Failed">Failed</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4 w-12 text-center">Audit ID</th>
                <th className="p-4">Administrative Admin</th>
                <th className="p-4">Action</th>
                <th className="p-4">Details Description</th>
                <th className="p-4">Client IP Address</th>
                <th className="p-4">Timestamp</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans font-medium text-foreground">
              {filteredLogs.map(log => {
                const isExpanded = expandedLogId === log.id;
                return (
                  <React.Fragment key={log.id}>
                    <tr 
                      onClick={() => toggleRowExpand(log.id)}
                      className="hover:bg-muted/10 transition-all cursor-pointer"
                    >
                      <td className="p-4 font-mono text-muted-foreground text-center">
                        {log.id}
                      </td>
                      <td className="p-4 font-semibold">
                        {log.adminName}
                      </td>
                      <td className="p-4 text-foreground font-semibold">
                        {log.action}
                      </td>
                      <td className="p-4 text-muted-foreground max-w-xs truncate" title={log.details}>
                        {log.details}
                      </td>
                      <td className="p-4 font-mono text-muted-foreground">
                        {log.ipAddress}
                      </td>
                      <td className="p-4 text-muted-foreground">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="p-4">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          log.status === 'Success' ? 'bg-emerald-50 text-emerald-700' :
                          log.status === 'Warning' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'
                        }`}>
                          {log.status === 'Success' ? (
                            <CheckCircle className="size-3 text-emerald-500" />
                          ) : log.status === 'Warning' ? (
                            <AlertTriangle className="size-3 text-amber-500" />
                          ) : (
                            <XCircle className="size-3 text-rose-500" />
                          )}
                          {log.status}
                        </span>
                      </td>
                    </tr>

                    {/* Expand Details row comparing Old and New Values */}
                    {isExpanded && (
                      <tr className="bg-muted/10">
                        <td colSpan={7} className="p-4 space-y-3 font-sans text-sm">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="border-none rounded-xl p-3 bg-card space-y-1">
                              <span className="text-xs text-muted-foreground font-bold uppercase">Before / Old Value</span>
                              <div className="font-mono text-sm text-rose-600 bg-rose-50/50 dark:bg-rose-950/15 p-2 rounded border">
                                {log.oldValue || 'NULL (No prior state)'}
                              </div>
                            </div>
                            <div className="border-none rounded-xl p-3 bg-card space-y-1">
                              <span className="text-xs text-muted-foreground font-bold uppercase">After / New Value</span>
                              <div className="font-mono text-sm text-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/15 p-2 rounded border">
                                {log.newValue || 'NULL (State finalized)'}
                              </div>
                            </div>
                          </div>
                          <div className="flex justify-between text-sm text-muted-foreground px-1">
                            <span>Client User Agent: <strong>{log.browser}</strong></span>
                            <span>Operation Node: <strong>US-EAST-VERCEL</strong></span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
