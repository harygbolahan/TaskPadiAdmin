import { useState, useMemo } from 'react';
import {
  MessageSquare,
  CheckCircle2,
  Clock,
  Search,
  X,
  LayoutGrid,
  List,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export interface SupportTicketItem {
  id: string;
  workerName: string;
  subject: string;
  category: string;
  message: string;
  status: 'Open' | 'Resolved';
  timestamp: string;
}

interface SupportTicketsProps {
  supportTickets: SupportTicketItem[];
  onResolveTicket: (ticketId: string) => void;
}

export default function SupportTickets({ supportTickets, onResolveTicket }: SupportTicketsProps) {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Open' | 'Resolved' | 'ALL'>('Open');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');


  const categories = useMemo(() => {
    const cats = new Set(supportTickets.map((t) => t.category));
    return ['ALL', ...Array.from(cats)];
  }, [supportTickets]);

  const filteredTickets = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return supportTickets.filter((t) => {
      const matchesSearch =
        t.workerName.toLowerCase().includes(term) ||
        t.subject.toLowerCase().includes(term) ||
        t.id.toLowerCase().includes(term) ||
        t.message.toLowerCase().includes(term);
      const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
      const matchesCategory = categoryFilter === 'ALL' || t.category === categoryFilter;
      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [supportTickets, searchTerm, statusFilter, categoryFilter]);

  const metrics = useMemo(() => {
    const total = supportTickets.length;
    const open = supportTickets.filter((t) => t.status === 'Open').length;
    const resolved = supportTickets.filter((t) => t.status === 'Resolved').length;
    return { total, open, resolved };
  }, [supportTickets]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Worker Support Tickets
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <MessageSquare className="size-3 text-primary" /> {metrics.open} Open
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Reconcile issues filed by digital workers, troubleshoot payouts, or reverse invalid bot penalties.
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
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Open Tickets</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.open}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Resolved</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.resolved}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md col-span-2 lg:col-span-1">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <MessageSquare className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Filed</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search tickets by ID, worker name, subject, or message..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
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
            {(['Open', 'Resolved', 'ALL'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-2 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === st ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {st === 'ALL' ? 'All Statuses' : st}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground border-none font-semibold cursor-pointer"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Directory Contents */}
      {viewMode === 'cards' ? (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredTickets.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-card rounded-2xl border border-border/40 shadow-sm space-y-3">
                <MessageSquare className="size-10 text-muted-foreground/40 mx-auto" />
                <div className="text-base font-semibold text-foreground">No support tickets found</div>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try adjusting search keywords or selecting a different status filter.
                </p>
              </div>
            ) : (
              filteredTickets.map((t) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  key={t.id}
                  className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden border border-border/40 p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-bold text-primary uppercase font-mono">{t.id}</span>
                        <h3 className="font-heading font-bold text-base text-foreground leading-snug hover:text-primary transition-colors line-clamp-1 mt-0.5">
                          {t.subject}
                        </h3>
                      </div>

                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                          t.status === 'Open'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">{t.message}</p>

                    <div className="bg-muted/20 p-3 rounded-xl space-y-1 text-xs font-mono">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Worker</span>
                        <span className="font-bold text-foreground truncate max-w-40">{t.workerName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Category</span>
                        <span className="font-bold text-primary">{t.category}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border/30 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>

                    {t.status === 'Open' ? (
                      <button
                        onClick={() => onResolveTicket(t.id)}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-1"
                      >
                        <Check className="size-3.5" /> Resolve Ticket
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="size-3.5" /> Resolved
                      </span>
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
            <table className="w-full text-left border-collapse min-w-[750px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Ticket ID</th>
                  <th className="p-4">Earner / Worker</th>
                  <th className="p-4">Subject</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Message Log</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredTickets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-muted-foreground">
                      No support tickets found matching current filters.
                    </td>
                  </tr>
                ) : (
                  filteredTickets.map((t) => (
                    <tr key={t.id} className="hover:bg-muted/30 transition-all font-medium text-foreground">
                      <td className="p-4 font-mono font-bold text-muted-foreground">{t.id}</td>
                      <td className="p-4 font-semibold text-foreground">{t.workerName}</td>
                      <td className="p-4 font-semibold text-foreground">{t.subject}</td>
                      <td className="p-4">
                        <span className="bg-muted px-2.5 py-0.5 rounded-full text-xs font-bold font-mono">{t.category}</span>
                      </td>
                      <td className="p-4 text-muted-foreground max-w-xs truncate" title={t.message}>
                        {t.message}
                      </td>
                      <td className="p-4 text-center">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            t.status === 'Open'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        {t.status === 'Open' ? (
                          <button
                            onClick={() => onResolveTicket(t.id)}
                            className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center justify-center gap-1 mx-auto"
                          >
                            <Check className="size-3.5" /> Resolve Ticket
                          </button>
                        ) : (
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                            <CheckCircle2 className="size-3.5" /> Resolved
                          </span>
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
    </div>
  );
}
