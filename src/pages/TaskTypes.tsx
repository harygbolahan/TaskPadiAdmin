import { useEffect, useState, useMemo } from 'react';
import {
  Tag,
  Search,
  Edit2,
  Ban,
  RotateCcw,
  Loader2,
  X,
  LayoutGrid,
  List,
  CheckCircle2,
  XCircle,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { taskTypeApi, type TaskType } from '../lib/api/taskType';

interface TaskTypesProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

const TASK_TYPE_CODES: { value: string; label: string }[] = [
  { value: 'INSTAGRAM_FOLLOW', label: 'Instagram Follow' },
  { value: 'INSTAGRAM_LIKE', label: 'Instagram Like' },
  { value: 'TIKTOK_FOLLOW', label: 'TikTok Follow' },
  { value: 'TELEGRAM_JOIN', label: 'Telegram Join' },
  { value: 'YOUTUBE_SUBSCRIBE', label: 'YouTube Subscribe' },
  { value: 'WEBSITE_VISIT', label: 'Website Visit' },
  { value: 'APP_DOWNLOAD', label: 'App Download' },
  { value: 'POLL_VOTE', label: 'Poll Vote' },
  { value: 'SURVEY', label: 'Survey' },
];

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

export default function TaskTypes({ onAddAuditLog }: TaskTypesProps) {
  const [types, setTypes] = useState<TaskType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUuid, setEditingUuid] = useState<string | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formIcon, setFormIcon] = useState('');
  const [formPlatform, setFormPlatform] = useState('');
  const [formSortOrder, setFormSortOrder] = useState('');
  const [formError, setFormError] = useState('');
  const [formBusy, setFormBusy] = useState(false);

  const [actionBusyUuid, setActionBusyUuid] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await taskTypeApi.list();
        if (!cancelled) setTypes(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const availableCodes = useMemo(() => {
    return TASK_TYPE_CODES.filter((c) => !types.some((t) => t.code === c.value));
  }, [types]);

  function openCreate() {
    setModalMode('create');
    setEditingUuid(null);
    setFormCode(availableCodes[0]?.value ?? '');
    setFormName('');
    setFormDescription('');
    setFormIcon('');
    setFormPlatform('');
    setFormSortOrder('');
    setFormError('');
  }

  function openEdit(type: TaskType) {
    setModalMode('edit');
    setEditingUuid(type.uuid);
    setFormCode(type.code);
    setFormName(type.name);
    setFormDescription(type.description ?? '');
    setFormIcon(type.icon ?? '');
    setFormPlatform(type.platform ?? '');
    setFormSortOrder(String(type.sort_order));
    setFormError('');
  }

  function closeModal() {
    setModalMode(null);
    setEditingUuid(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!formName.trim()) return setFormError('Name is required.');

    setFormBusy(true);
    try {
      if (modalMode === 'create') {
        const created = await taskTypeApi.create({
          code: formCode,
          name: formName.trim(),
          description: formDescription.trim() || undefined,
          icon: formIcon.trim() || undefined,
          platform: formPlatform.trim() || undefined,
          sort_order: formSortOrder ? parseInt(formSortOrder, 10) : undefined,
        });
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Create Task Type',
          details: `Created task type "${created.name}" (${created.code}).`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success',
        });
        setActionMessage(`Task type "${created.name}" created.`);
      } else if (modalMode === 'edit' && editingUuid) {
        const updated = await taskTypeApi.update(editingUuid, {
          name: formName.trim(),
          description: formDescription.trim() || undefined,
          icon: formIcon.trim() || undefined,
          platform: formPlatform.trim() || undefined,
          sort_order: formSortOrder ? parseInt(formSortOrder, 10) : undefined,
        });
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Update Task Type',
          details: `Updated task type "${updated.name}" (${updated.code}).`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success',
        });
        setActionMessage(`Task type "${updated.name}" updated.`);
      }
      closeModal();
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setFormBusy(false);
      setTimeout(() => setActionMessage(''), 3500);
    }
  }

  async function handleToggleActive(type: TaskType) {
    setActionBusyUuid(type.uuid);
    try {
      if (type.is_active) {
        await taskTypeApi.disable(type.uuid);
        setActionMessage(`Task type "${type.name}" disabled.`);
      } else {
        await taskTypeApi.enable(type.uuid);
        setActionMessage(`Task type "${type.name}" enabled.`);
      }
      onAddAuditLog({
        id: generateAuditId(),
        action: type.is_active ? 'Disable Task Type' : 'Enable Task Type',
        details: `${type.is_active ? 'Disabled' : 'Enabled'} task type "${type.name}" (${type.code}).`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setActionMessage(errorMessage(err));
    } finally {
      setActionBusyUuid(null);
      setTimeout(() => setActionMessage(''), 3500);
    }
  }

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
            Configure system task execution rules, platforms, icons, and automated validation requirements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={openCreate}
            disabled={availableCodes.length === 0}
            className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer border-none disabled:opacity-40"
          >
            <Plus className="size-4" />
            Add Task Type
          </button>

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

      {/* Filter and Search Bar */}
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

        {actionMessage && (
          <div className="bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-400 rounded-xl p-3 text-xs font-semibold">
            {actionMessage}
          </div>
        )}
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
                  Try adjusting your search terms or add a new task type configuration.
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
                  </div>

                  <div className="pt-3 border-t border-border/30 flex items-center justify-between gap-2">
                    <button
                      onClick={() => openEdit(type)}
                      className="bg-card hover:bg-muted text-foreground font-bold rounded-xl text-xs px-3 py-1.5 border border-border/50 transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Edit2 className="size-3.5" />
                      Edit
                    </button>

                    <button
                      onClick={() => void handleToggleActive(type)}
                      disabled={actionBusyUuid === type.uuid}
                      className={`font-bold rounded-xl text-xs px-3 py-1.5 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-40 border ${
                        type.is_active
                          ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/20'
                          : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                      }`}
                    >
                      {actionBusyUuid === type.uuid ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : type.is_active ? (
                        <Ban className="size-3.5" />
                      ) : (
                        <RotateCcw className="size-3.5" />
                      )}
                      {type.is_active ? 'Disable' : 'Enable'}
                    </button>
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
            <table className="w-full text-left border-collapse min-w-[650px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Type Name</th>
                  <th className="p-4">Code</th>
                  <th className="p-4">Platform</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Actions</th>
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
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEdit(type)}
                            className="bg-card hover:bg-muted text-foreground font-bold rounded-lg text-xs px-2.5 py-1 border border-border/50 transition-all cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => void handleToggleActive(type)}
                            className="bg-muted hover:bg-muted/80 text-foreground font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer"
                          >
                            {type.is_active ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Form */}
      <AnimatePresence>
        {modalMode && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={closeModal}
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-md w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">
                  {modalMode === 'create' ? 'Add Task Type' : 'Edit Task Type'}
                </h3>
                <button onClick={closeModal} className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {modalMode === 'create' ? (
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Task Type Code</label>
                    <select
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none cursor-pointer font-mono"
                    >
                      {availableCodes.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.value} ({c.label})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Task Type Code</label>
                    <input
                      type="text"
                      disabled
                      value={formCode}
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/20 text-muted-foreground border-none font-mono cursor-not-allowed"
                    />
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Display Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Instagram Follow Campaign"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Description</label>
                  <textarea
                    rows={2}
                    placeholder="Describe how earners complete this task type..."
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Platform</label>
                    <input
                      type="text"
                      placeholder="e.g. INSTAGRAM"
                      value={formPlatform}
                      onChange={(e) => setFormPlatform(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Sort Order</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={formSortOrder}
                      onChange={(e) => setFormSortOrder(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                </div>

                {formError && <div className="text-xs font-bold text-rose-500">{formError}</div>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={formBusy}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {formBusy && <Loader2 className="size-3.5 animate-spin" />}
                    Save Task Type
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
