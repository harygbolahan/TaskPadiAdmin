import React, { useState } from 'react';
import { 
  Cpu, 
  Search, 
  RefreshCw, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Server,
  Zap
} from 'lucide-react';
import type { SystemJob, AuditLog } from '../types/admin';

interface QueuesMonitorProps {
  systemJobs: SystemJob[];
  onRetryJob: (jobId: string) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

export default function QueuesMonitor({
  systemJobs,
  onRetryJob,
  onAddAuditLog
}: QueuesMonitorProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  
  const [jobs, setJobs] = useState<SystemJob[]>([...systemJobs]);

  const handleRetry = (jobId: string) => {
    onRetryJob(jobId);
    
    // update local simulation status
    setJobs(jobs.map(j => j.id === jobId ? { ...j, status: 'Running' as const } : j));
    
    setTimeout(() => {
      setJobs(prev => prev.map(j => j.id === jobId ? { ...j, status: 'Completed' as const, runtimeMs: 145 } : j));
    }, 2000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Retry Queue Job',
      details: `Triggered manual retry for failed server queue job: ${jobId}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const filteredJobs = jobs.filter(j => {
    const matchesSearch = 
      j.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      j.queue.toLowerCase().includes(searchTerm.toLowerCase()) ||
      j.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'All' || j.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Active Redis Queue Monitor</h1>
          <p className="text-sm text-muted-foreground">Monitor background jobs queues, verify runtime execution lags, and retry failed dispatch hooks.</p>
        </div>
      </div>

      {/* Queue Metrics cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm font-sans">
        <div className="bg-card rounded-2xl p-6 shadow-sm">
          <span className="text-xs text-muted-foreground uppercase font-bold">Active Jobs (Running)</span>
          <div className="text-lg font-bold font-mono text-foreground mt-1 flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
            2 running
          </div>
        </div>
        <div className="bg-card rounded-2xl p-6 shadow-sm">
          <span className="text-xs text-muted-foreground uppercase font-bold">Pending lockups</span>
          <div className="text-lg font-bold font-mono text-foreground mt-1">
            0 pending
          </div>
        </div>
        <div className="bg-card rounded-2xl p-6 shadow-sm">
          <span className="text-xs text-muted-foreground uppercase font-bold">Completed (1 hr)</span>
          <div className="text-lg font-bold font-mono text-primary mt-1">
            1,240 jobs
          </div>
        </div>
        <div className="bg-card rounded-2xl p-6 shadow-sm bg-rose-50/10 dark:bg-rose-950/5">
          <span className="text-xs text-rose-600 uppercase font-bold">Failed Queue Lockups</span>
          <div className="text-lg font-bold font-mono text-rose-600 mt-1 flex items-center gap-1">
            {jobs.filter(j => j.status === 'Failed').length} errors
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="bg-card rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search active jobs by handler name, ID, or target queue..."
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
          <option value="All">All Job Statuses</option>
          <option value="Running">Running</option>
          <option value="Completed">Completed</option>
          <option value="Failed">Failed</option>
        </select>
      </div>

      {/* Job list table */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden max-w-4xl">
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4 w-12">Job ID</th>
                <th className="p-4">Queue Name</th>
                <th className="p-4">Job Handler</th>
                <th className="p-4 text-right">Runtime Latency</th>
                <th className="p-4">Date Dispatched</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-center">Audit Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans font-medium text-foreground">
              {filteredJobs.map(job => (
                <tr key={job.id} className="hover:bg-muted/10 transition-all">
                  <td className="p-4 font-mono text-muted-foreground">{job.id}</td>
                  <td className="p-4 font-semibold">{job.queue}</td>
                  <td className="p-4 font-mono text-foreground">{job.name}</td>
                  <td className="p-4 text-right font-mono text-muted-foreground">
                    {job.runtimeMs ? `${job.runtimeMs}ms` : '--'}
                  </td>
                  <td className="p-4 text-muted-foreground">{new Date(job.createdAt).toLocaleString()}</td>
                  <td className="p-4">
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                      job.status === 'Completed' ? 'bg-emerald-50 text-emerald-700' :
                      job.status === 'Running' ? 'bg-blue-50 text-blue-700 animate-pulse' : 'bg-rose-50 text-rose-700'
                    }`}>
                      {job.status}
                    </span>
                  </td>
                  <td className="p-4 text-center">
                    {job.status === 'Failed' ? (
                      <button
                        onClick={() => handleRetry(job.id)}
                        className="bg-primary hover:bg-primary/95 text-primary-foreground font-bold text-sm px-2.5 py-1.5 rounded transition-all cursor-pointer inline-flex items-center gap-1 shadow-sm"
                      >
                        <RefreshCw className="size-3" />
                        Retry Job
                      </button>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
