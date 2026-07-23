import React, { useState } from 'react';
import { 
  Search, 
  Clock, 
  ExternalLink,
  Filter,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  FileText
} from 'lucide-react';
import type { Task, Worker } from '../types/admin';

interface TaskAssignmentsProps {
  tasks: Task[];
  workers: Worker[];
}

interface AssignmentItem {
  id: string;
  workerId: string;
  workerName: string;
  taskId: string;
  taskTitle: string;
  platform: Task['platform'];
  reward: number;
  reservedAt: string;
  expiresAt: string;
  status: 'In Progress' | 'Submitted' | 'Expired' | 'Released';
}

export default function TaskAssignments({
  tasks,
  workers
}: TaskAssignmentsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [platformFilter, setPlatformFilter] = useState<string>('All');

  // Mock list of active/expired task assignments
  const [assignments, setAssignments] = useState<AssignmentItem[]>([
    {
      id: 'ASM-90812',
      workerId: 'WRK-892401',
      workerName: 'Mabrook Yusuf',
      taskId: 'TSK-90218',
      taskTitle: 'Follow Pepsi Naija on Instagram',
      platform: 'Instagram',
      reward: 120,
      reservedAt: '2026-07-19T02:40:00Z',
      expiresAt: '2026-07-19T03:25:00Z',
      status: 'In Progress'
    },
    {
      id: 'ASM-10294',
      workerId: 'WRK-749210',
      workerName: 'Priya Sharma',
      taskId: 'TSK-40892',
      taskTitle: 'Retweet Binance Africa Launch post',
      platform: 'Twitter/X',
      reward: 180,
      reservedAt: '2026-07-19T01:50:00Z',
      expiresAt: '2026-07-19T02:20:00Z',
      status: 'Submitted'
    },
    {
      id: 'ASM-38491',
      workerId: 'WRK-102948',
      workerName: 'John Doe',
      taskId: 'TSK-90218',
      taskTitle: 'Follow Pepsi Naija on Instagram',
      platform: 'Instagram',
      reward: 120,
      reservedAt: '2026-07-18T10:00:00Z',
      expiresAt: '2026-07-18T10:45:00Z',
      status: 'Expired'
    },
    {
      id: 'ASM-77382',
      workerId: 'WRK-384729',
      workerName: 'David Alao',
      taskId: 'TSK-30948',
      taskTitle: 'Download and signup on Kuda App',
      platform: 'Play Store',
      reward: 850,
      reservedAt: '2026-07-18T14:00:00Z',
      expiresAt: '2026-07-18T16:00:00Z',
      status: 'Released'
    }
  ]);

  const filteredAssignments = assignments.filter(item => {
    const matchesSearch = 
      item.workerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.workerId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.taskTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
    const matchesPlatform = platformFilter === 'All' || item.platform === platformFilter;

    return matchesSearch && matchesStatus && matchesPlatform;
  });

  const getTimerDetails = (item: AssignmentItem) => {
    if (item.status !== 'In Progress') return { text: item.status, color: 'text-muted-foreground' };

    const diff = new Date(item.expiresAt).getTime() - new Date().getTime();
    if (diff <= 0) return { text: 'Expired', color: 'text-rose-500 font-bold' };

    const mins = Math.floor(diff / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return { 
      text: `${mins}m ${secs}s left`, 
      color: mins < 10 ? 'text-rose-500 font-semibold animate-pulse' : 'text-emerald-500 font-semibold font-mono' 
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Task Reservations & Assignments</h1>
          <p className="text-sm text-muted-foreground">Monitor running slot reservation lockups, verify timers expiration parameters, and release inactive holdings.</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search reservations by ID, worker name, or task..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
            />
          </div>

          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
            >
              <option value="All">All Statuses</option>
              <option value="In Progress">In Progress</option>
              <option value="Submitted">Submitted</option>
              <option value="Expired">Expired</option>
              <option value="Released">Released</option>
            </select>

            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
            >
              <option value="All">All Social Platforms</option>
              <option value="Instagram">Instagram</option>
              <option value="Twitter/X">Twitter/X</option>
              <option value="Facebook">Facebook</option>
              <option value="Telegram">Telegram</option>
              <option value="Play Store">Play Store</option>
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
                <th className="p-4">Reservation ID</th>
                <th className="p-4">Worker ID / Name</th>
                <th className="p-4">Reserved Micro-Task</th>
                <th className="p-4 text-right">Earning Payout</th>
                <th className="p-4">Reserved Time</th>
                <th className="p-4">Lock Expiration / Timer</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {filteredAssignments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">
                    No active assignments found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredAssignments.map(item => {
                  const timer = getTimerDetails(item);
                  return (
                    <tr key={item.id} className="hover:bg-muted/10 transition-all font-sans">
                      <td className="p-4 font-mono font-semibold text-muted-foreground">
                        {item.id}
                      </td>
                      <td className="p-4">
                        <div>
                          <span className="font-semibold text-foreground block">{item.workerName}</span>
                          <span className="text-sm text-muted-foreground font-mono">{item.workerId}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          <span className="bg-secondary text-primary font-semibold px-2 py-0.5 rounded border-none text-xs uppercase">
                            {item.platform}
                          </span>
                          <span className="font-semibold text-foreground" title={item.taskTitle}>
                            {item.taskTitle}
                          </span>
                        </div>
                      </td>
                      <td className="p-4 text-right font-semibold font-mono text-foreground">
                        ₦{item.reward}
                      </td>
                      <td className="p-4 text-muted-foreground">
                        {new Date(item.reservedAt).toLocaleTimeString()}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          <Clock className="size-3.5 text-muted-foreground shrink-0" />
                          <span className={timer.color}>{timer.text}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          item.status === 'In Progress' ? 'bg-blue-50 text-blue-700 border border-blue-100 dark:bg-blue-950/20' :
                          item.status === 'Submitted' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20' :
                          item.status === 'Expired' ? 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20' :
                          'bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800'
                        }`}>
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
