import { useEffect, useState, useMemo } from 'react';
import {
  Tag,
  Search,
  Loader2,
  X,
  LayoutGrid,
  List,
  CheckCircle2,
  XCircle,
  Info,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ApiError } from '../lib/apiClient';
import { toast } from '../lib/ToastManager';
import { taskTypeApi, type TaskType } from '../lib/api/taskType';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

/**
 * Read-only mirror. CampaignHQ owns campaign type creation entirely —
 * every CampaignType created or edited there pushes here instantly. This
 * screen exists so a TaskFarm admin can see what exists and its synced
 * payout rate, not to author it.
 */
export default function TaskTypes() {
  const [types, setTypes] = useState<TaskType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await taskTypeApi.list();
        if (!cancelled) setTypes(data);
      } catch (err) {
        if (!cancelled) {
          const msg = errorMessage(err);
          setError(msg);
          toast.error('Failed to load task types', { description: msg });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredTypes = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return types.filter(
      (t) =>
        t.name.toLowerCase().includes(term) ||
        t.code.toLowerCase().includes(term) ||
        (t.platform ?? '').toLowerCase().includes(term)
    );
  }, [types, searchTerm]);

  // Metrics
  const metrics = useMemo(() => {
    const total = types.length;
    const active = types.filter((t) => t.is_active).length;
    const disabled = types.filter((t) => !t.is_active).length;
    return { total, active, disabled };
  }, [types]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">Task Types Configuration</h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20">
              {metrics.total} Registered
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Managed on CampaignHQ — read-only here.
          </p>
        </div>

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

      {/* Read-only notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs text-foreground">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
        <span>
          Campaign types — including their payout rate — are created and edited on CampaignHQ, and appear here
          automatically the moment they're saved there. There's nothing to create, edit, or delete on this screen.
        </span>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Active Types</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.active}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <XCircle className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Disabled</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.disabled}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md col-span-2 lg:col-span-1">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Tag className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Registered Types</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search task type by name, code, or platform..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all border-none"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-md transition-colors"
              >
                <X className="size-4" />
              </button>
            )}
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
          <span className="text-sm font-medium text-muted-foreground">Loading task types...</span>
        </div>
      ) : viewMode === 'cards' ? (
        /* Cards View */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredTypes.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-card rounded-2xl border border-border/40 shadow-sm space-y-3">
                <Tag className="size-10 text-muted-foreground/40 mx-auto" />
                <div className="text-base font-semibold text-foreground">No task types found</div>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try adjusting your search terms, or create one on CampaignHQ.
                </p>
              </div>
            ) : (
              filteredTypes.map((type) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.2 }}
                  key={type.uuid}
                  className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden border border-border/40 flex flex-col justify-between p-5 space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-bold text-primary uppercase tracking-wider block font-mono">
                          {type.code}
                        </span>
                        <h3 className="font-heading font-bold text-base text-foreground leading-snug mt-0.5">{type.name}</h3>
                      </div>

                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                          type.is_active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50'
                        }`}
                      >
                        {type.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </div>

                    {type.description && <p className="text-xs text-muted-foreground line-clamp-2">{type.description}</p>}

                    <div className="bg-muted/20 p-2.5 rounded-xl text-xs flex justify-between font-mono">
                      <span className="text-muted-foreground">Platform</span>
                      <span className="font-bold text-foreground">{type.platform ?? 'General'}</span>
                    </div>

                    <div className="bg-muted/20 p-2.5 rounded-xl text-xs flex justify-between font-mono">
                      <span className="text-muted-foreground">Payout Rate</span>
                      <span className="font-bold text-foreground">
                        {type.default_reward_kobo != null ? `₦${(type.default_reward_kobo / 100).toLocaleString()}` : 'Not synced yet'}
                      </span>
                    </div>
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
            <table className="w-full text-left border-collapse min-w-[550px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Type Name</th>
                  <th className="p-4">Code</th>
                  <th className="p-4">Platform</th>
                  <th className="p-4 text-right">Payout Rate</th>
                  <th className="p-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredTypes.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-12 text-center text-muted-foreground">
                      No task types found matching search query.
                    </td>
                  </tr>
                ) : (
                  filteredTypes.map((type) => (
                    <tr key={type.uuid} className="hover:bg-muted/30 transition-all">
                      <td className="p-4">
                        <span className="font-bold text-foreground block">{type.name}</span>
                      </td>
                      <td className="p-4 font-mono font-bold text-primary text-xs">{type.code}</td>
                      <td className="p-4 text-muted-foreground font-mono">{type.platform ?? 'General'}</td>
                      <td className="p-4 text-right font-mono text-foreground">
                        {type.default_reward_kobo != null ? `₦${(type.default_reward_kobo / 100).toLocaleString()}` : '—'}
                      </td>
                      <td className="p-4 text-center">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            type.is_active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                          }`}
                        >
                          {type.is_active ? 'Active' : 'Disabled'}
                        </span>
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
