import { useEffect, useState, useMemo } from 'react';
import {
  Tag,
  Search,
  Edit2,
  Ban,
  RotateCcw,
  Trash2,
  Loader2,
  X,
  LayoutGrid,
  List,
  CheckCircle2,
  XCircle,
  Plus,
  ShieldCheck,
  Globe,
  Coins,
  FileCheck,
  AlertCircle,
  Lock,
  Layers,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { taskTypeApi, type TaskType, type SocialPlatform, type ProofRequirement, type RateSource, type PlatformKeepType } from '../lib/api/taskType';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';

interface TaskTypesProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

const WORKER_PLATFORMS: SocialPlatform[] = ['INSTAGRAM', 'TIKTOK', 'TELEGRAM', 'YOUTUBE', 'X', 'FACEBOOK'];
const PROOF_KINDS: ProofRequirement['kind'][] = ['SCREENSHOT', 'TEXT', 'URL'];
const CODE_FORMAT = /^[A-Z][A-Z0-9_]*$/;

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
  const [formDefaultRewardKobo, setFormDefaultRewardKobo] = useState('');
  const [formSortOrder, setFormSortOrder] = useState('');
  const [formAllowedHosts, setFormAllowedHosts] = useState('');
  const [formWorkerPlatform, setFormWorkerPlatform] = useState<SocialPlatform | ''>('');
  const [formProofKind, setFormProofKind] = useState<ProofRequirement['kind']>('SCREENSHOT');
  const [formProofLabel, setFormProofLabel] = useState('');
  const [formProofHint, setFormProofHint] = useState('');
  const [formProofRequired, setFormProofRequired] = useState(true);
  const [formRateSource, setFormRateSource] = useState<RateSource>('fixed');
  const [formPlatformKeepType, setFormPlatformKeepType] = useState<PlatformKeepType>('percentage');
  const [formPlatformKeepValue, setFormPlatformKeepValue] = useState('0');
  const [formError, setFormError] = useState('');
  const [formBusy, setFormBusy] = useState(false);

  const [actionBusyUuid, setActionBusyUuid] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskType | null>(null);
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

  function openCreate() {
    setModalMode('create');
    setEditingUuid(null);
    setFormCode('');
    setFormName('');
    setFormDescription('');
    setFormIcon('');
    setFormPlatform('');
    setFormDefaultRewardKobo('');
    setFormSortOrder('');
    setFormAllowedHosts('');
    setFormWorkerPlatform('');
    setFormProofKind('SCREENSHOT');
    setFormProofLabel('');
    setFormProofHint('');
    setFormProofRequired(true);
    setFormRateSource('fixed');
    setFormPlatformKeepType('percentage');
    setFormPlatformKeepValue('0');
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
    setFormDefaultRewardKobo(type.default_reward_kobo != null ? String(type.default_reward_kobo) : '');
    setFormSortOrder(String(type.sort_order));
    setFormAllowedHosts((type.allowed_host_suffixes ?? []).join(', '));
    setFormWorkerPlatform(type.required_worker_platform ?? '');
    const proof = type.default_proof_requirements?.[0];
    setFormProofKind(proof?.kind ?? 'SCREENSHOT');
    setFormProofLabel(proof?.label ?? '');
    setFormProofHint(proof?.hint ?? '');
    setFormProofRequired(proof?.required ?? true);
    setFormRateSource(type.rate_source ?? 'fixed');
    setFormPlatformKeepType(type.platform_keep_type ?? 'percentage');
    setFormPlatformKeepValue(String(type.platform_keep_value ?? 0));
    setFormError('');
  }

  function closeModal() {
    setModalMode(null);
    setEditingUuid(null);
  }

  function buildAllowedHosts(): string[] | null {
    const hosts = formAllowedHosts.split(',').map((h) => h.trim()).filter(Boolean);
    return hosts.length > 0 ? hosts : null;
  }

  function buildProofRequirements(): ProofRequirement[] | null {
    if (!formProofLabel.trim() && !formProofHint.trim()) return null;
    return [{ kind: formProofKind, required: formProofRequired, label: formProofLabel.trim() || null, hint: formProofHint.trim() || null }];
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!formName.trim()) return setFormError('Name is required.');
    if (modalMode === 'create' && !CODE_FORMAT.test(formCode.trim())) {
      return setFormError('Code must be uppercase letters, digits, and underscores, starting with a letter (e.g. TIKTOK_LIKE).');
    }

    setFormBusy(true);
    try {
      if (modalMode === 'create') {
        const created = await taskTypeApi.create({
          code: formCode.trim(),
          name: formName.trim(),
          description: formDescription.trim() || undefined,
          icon: formIcon.trim() || undefined,
          platform: formPlatform.trim() || undefined,
          default_reward_kobo: formDefaultRewardKobo.trim() ? parseInt(formDefaultRewardKobo, 10) : undefined,
          allowed_host_suffixes: buildAllowedHosts(),
          required_worker_platform: formWorkerPlatform || null,
          default_proof_requirements: buildProofRequirements(),
          sort_order: formSortOrder ? parseInt(formSortOrder, 10) : undefined,
          rate_source: formRateSource,
          platform_keep_type: formPlatformKeepType,
          platform_keep_value: formPlatformKeepValue.trim() ? parseInt(formPlatformKeepValue, 10) : 0,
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
          default_reward_kobo: formDefaultRewardKobo.trim() ? parseInt(formDefaultRewardKobo, 10) : null,
          allowed_host_suffixes: buildAllowedHosts(),
          required_worker_platform: formWorkerPlatform || null,
          default_proof_requirements: buildProofRequirements(),
          sort_order: formSortOrder ? parseInt(formSortOrder, 10) : undefined,
          rate_source: formRateSource,
          platform_keep_type: formPlatformKeepType,
          platform_keep_value: formPlatformKeepValue.trim() ? parseInt(formPlatformKeepValue, 10) : 0,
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

  function handleDeleted() {
    if (deleteTarget) {
      setActionMessage(`Task type "${deleteTarget.name}" deleted.`);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Delete Task Type',
        details: `Deleted task type "${deleteTarget.name}" (${deleteTarget.code}).`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
    }
    setDeleteTarget(null);
    setRefreshKey((k) => k + 1);
    setTimeout(() => setActionMessage(''), 3500);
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
            className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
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

                    <div className="bg-muted/20 p-2.5 rounded-xl text-xs flex justify-between font-mono">
                      <span className="text-muted-foreground">Default Reward</span>
                      <span className="font-bold text-foreground">
                        {type.default_reward_kobo != null ? `₦${(type.default_reward_kobo / 100).toLocaleString()}` : 'Partner-assigned'}
                      </span>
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

                    <div className="flex items-center gap-2">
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

                      <button
                        onClick={() => setDeleteTarget(type)}
                        className="bg-card hover:bg-rose-500/10 hover:text-rose-500 text-muted-foreground font-bold rounded-xl text-xs px-2.5 py-1.5 border border-border/50 hover:border-rose-500/20 transition-all cursor-pointer"
                        title="Delete task type"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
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
            <table className="w-full text-left border-collapse min-w-[650px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Type Name</th>
                  <th className="p-4">Code</th>
                  <th className="p-4">Platform</th>
                  <th className="p-4 text-right">Default Reward</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredTypes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-muted-foreground">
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
                          <button
                            onClick={() => setDeleteTarget(type)}
                            className="bg-muted hover:bg-rose-500/10 hover:text-rose-500 text-foreground font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer"
                            title="Delete task type"
                          >
                            <Trash2 className="size-3.5" />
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

      {/* Create / Edit Task Type Drawer */}
      <AnimatePresence>
        {modalMode && (
          <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={closeModal}
            />

            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-0 sm:pl-6">
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                className="pointer-events-auto w-screen max-w-full sm:max-w-xl md:max-w-2xl lg:max-w-[760px] xl:max-w-[820px] bg-card shadow-2xl flex flex-col justify-between sm:rounded-l-3xl border-l border-border/40 overflow-hidden"
              >
                {/* Drawer Header */}
                <div className="px-5 sm:px-6 py-4.5 bg-muted/30 flex items-center justify-between border-b border-border/30">
                  <div className="flex items-center gap-3">
                    <div className="size-11 rounded-2xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0 border border-primary/20">
                      {modalMode === 'create' ? <Plus className="size-5" /> : <Edit2 className="size-5" />}
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-heading font-bold text-foreground">
                        {modalMode === 'create' ? 'Add Task Type' : `Edit: ${formName || formCode}`}
                      </h2>
                      <span className="text-xs text-muted-foreground">
                        {modalMode === 'create'
                          ? 'Configure execution rules, worker platforms, proof requirements, and partner keep rates.'
                          : `Manage configurations and verification criteria for ${formCode}.`}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={closeModal}
                    className="p-2 text-muted-foreground hover:text-foreground rounded-xl hover:bg-muted transition-all border-none shrink-0 cursor-pointer"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {/* Form Contents */}
                <form id="task-type-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
                  {/* Section 1: Basic Information */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 pb-1 border-b border-border/20">
                      <Layers className="size-4 text-primary" />
                      <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">General Information</h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {modalMode === 'create' ? (
                        <div>
                          <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">
                            Task Type Code <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. TIKTOK_LIKE"
                            value={formCode}
                            onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                            className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono tracking-wider"
                          />
                          <p className="text-[11px] text-muted-foreground mt-1">
                            Uppercase letters, digits, & underscores starting with a letter.
                          </p>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-bold text-muted-foreground uppercase block">Task Type Code</label>
                            <span className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-md">
                              <Lock className="size-2.5" /> Immutable
                            </span>
                          </div>
                          <input
                            type="text"
                            disabled
                            value={formCode}
                            className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/20 text-muted-foreground border-none font-mono cursor-not-allowed tracking-wider"
                          />
                        </div>
                      )}

                      <div>
                        <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">
                          Display Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Instagram Follow Campaign"
                          value={formName}
                          onChange={(e) => setFormName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                        />
                        <p className="text-[11px] text-muted-foreground mt-1">
                          Human-readable title shown across the admin and worker apps.
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Description</label>
                      <textarea
                        rows={2}
                        placeholder="Describe how earners complete this task type (e.g. Like the targeted post, capture confirmation)..."
                        value={formDescription}
                        onChange={(e) => setFormDescription(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Platform Category</label>
                        <input
                          type="text"
                          placeholder="e.g. INSTAGRAM"
                          value={formPlatform}
                          onChange={(e) => setFormPlatform(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
                        />
                        <p className="text-[10px] text-muted-foreground mt-1">Grouping tag in reports.</p>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Icon Identifier</label>
                        <input
                          type="text"
                          placeholder="e.g. instagram or tag"
                          value={formIcon}
                          onChange={(e) => setFormIcon(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
                        />
                        <p className="text-[10px] text-muted-foreground mt-1">Optional icon name/symbol.</p>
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
                        <p className="text-[10px] text-muted-foreground mt-1">Position in selection menus.</p>
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Worker Platform & Proof Requirements */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 pb-1 border-b border-border/20">
                      <ShieldCheck className="size-4 text-primary" />
                      <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">Worker Verification & Proof Requirements</h3>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Required Linked Social Account</label>
                      <select
                        value={formWorkerPlatform}
                        onChange={(e) => setFormWorkerPlatform(e.target.value as SocialPlatform | '')}
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none cursor-pointer font-mono"
                      >
                        <option value="">None (Any worker can accept)</option>
                        {WORKER_PLATFORMS.map((p) => (
                          <option key={p} value={p}>
                            {p} (Requires Verified Profile)
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        If selected, earners must have an active, verified social connection on this platform before claiming tasks.
                      </p>
                    </div>

                    {/* Proof Configuration Card */}
                    <div className="bg-muted/20 p-4 sm:p-5 rounded-2xl border border-border/30 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FileCheck className="size-4 text-primary" />
                          <span className="text-xs font-bold text-foreground uppercase tracking-wider">Submission Proof Requirements</span>
                        </div>
                        <label className="flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer select-none bg-card px-3 py-1.5 rounded-xl border border-border/40 shadow-xs">
                          <input
                            type="checkbox"
                            checked={formProofRequired}
                            onChange={(e) => setFormProofRequired(e.target.checked)}
                            className="rounded text-primary focus:ring-primary/40 size-3.5"
                          />
                          Proof Mandatory
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-1">
                          <label className="text-[11px] font-bold text-muted-foreground uppercase block mb-1">Proof Type</label>
                          <select
                            value={formProofKind}
                            onChange={(e) => setFormProofKind(e.target.value as ProofRequirement['kind'])}
                            className="w-full px-3.5 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border border-border/30 cursor-pointer font-mono"
                          >
                            {PROOF_KINDS.map((k) => (
                              <option key={k} value={k}>
                                {k}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="text-[11px] font-bold text-muted-foreground uppercase block mb-1">Proof Field Label</label>
                          <input
                            type="text"
                            placeholder="e.g. Screenshot of Follow Action"
                            value={formProofLabel}
                            onChange={(e) => setFormProofLabel(e.target.value)}
                            className="w-full px-3.5 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border border-border/30"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-muted-foreground uppercase block mb-1">Earner Instruction / Hint</label>
                        <input
                          type="text"
                          placeholder="e.g. Ensure your username and following status are clearly visible in the screenshot."
                          value={formProofHint}
                          onChange={(e) => setFormProofHint(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border border-border/30"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Payout & Revenue Share Economics */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 pb-1 border-b border-border/20">
                      <Coins className="size-4 text-primary" />
                      <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">Default Payout & Revenue Share</h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold text-muted-foreground uppercase block">Default Reward (kobo)</label>
                          {formDefaultRewardKobo.trim() && !isNaN(Number(formDefaultRewardKobo)) && (
                            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 font-mono bg-emerald-500/10 px-2 py-0.5 rounded-md">
                              ₦{(Number(formDefaultRewardKobo) / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          )}
                        </div>
                        <input
                          type="number"
                          min={1}
                          placeholder="e.g. 5000 (₦50.00)"
                          value={formDefaultRewardKobo}
                          onChange={(e) => setFormDefaultRewardKobo(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
                        />
                        <p className="text-[11px] text-muted-foreground mt-1">
                          Default payout to worker per verified completion. Leave blank to let external partner supply rate.
                        </p>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Rate Source Strategy</label>
                        <select
                          value={formRateSource}
                          onChange={(e) => setFormRateSource(e.target.value as RateSource)}
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none cursor-pointer font-mono"
                        >
                          <option value="fixed">Fixed (Always enforce admin default reward)</option>
                          <option value="sync">Sync from Source (Accept rate passed by partner API)</option>
                        </select>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          Determines whether incoming partner campaigns respect their dynamic budget or this fixed rate.
                        </p>
                      </div>
                    </div>

                    {/* Platform Keep Card */}
                    <div className="bg-muted/20 p-4 sm:p-5 rounded-2xl border border-border/30 space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-foreground uppercase tracking-wider">Partner Fee / Platform Keep</span>
                        <span className="text-[11px] text-muted-foreground">Applies only to external partner jobs</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground uppercase block mb-1">Keep Calculation</label>
                          <select
                            value={formPlatformKeepType}
                            onChange={(e) => setFormPlatformKeepType(e.target.value as PlatformKeepType)}
                            className="w-full px-3.5 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border border-border/30 cursor-pointer font-mono"
                          >
                            <option value="percentage">Percentage of Total Gross</option>
                            <option value="flat">Flat Kobo Amount Per Unit</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground uppercase block mb-1">
                            {formPlatformKeepType === 'percentage' ? 'Keep Percentage (%)' : 'Keep Flat Amount (kobo)'}
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min={0}
                              max={formPlatformKeepType === 'percentage' ? 100 : undefined}
                              placeholder="0"
                              value={formPlatformKeepValue}
                              onChange={(e) => setFormPlatformKeepValue(e.target.value)}
                              className="w-full px-3.5 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border border-border/30 font-mono pr-12"
                            />
                            <span className="absolute right-3 top-2 text-xs font-bold text-muted-foreground font-mono">
                              {formPlatformKeepType === 'percentage' ? '%' : 'kobo'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {formPlatformKeepType === 'flat' &&
                        formDefaultRewardKobo.trim() &&
                        formPlatformKeepValue.trim() &&
                        parseInt(formPlatformKeepValue, 10) > parseInt(formDefaultRewardKobo, 10) && (
                          <div className="flex items-center gap-2 p-3 bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 rounded-xl text-xs font-semibold">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>Warning: Flat keep amount ({formPlatformKeepValue} kobo) exceeds default reward ({formDefaultRewardKobo} kobo).</span>
                          </div>
                        )}
                    </div>
                  </div>

                  {/* Section 4: Security & Host URL Restrictions */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 pb-1 border-b border-border/20">
                      <Globe className="size-4 text-primary" />
                      <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">Domain & Security Filters</h3>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Allowed Target URL Domains</label>
                      <input
                        type="text"
                        placeholder="e.g. instagram.com, instagr.am, threads.net"
                        value={formAllowedHosts}
                        onChange={(e) => setFormAllowedHosts(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
                      />
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Comma-separated domain suffixes that task target links must match. Local and non-HTTPS hosts are always blocked automatically. Leave empty to allow any public HTTPS URL.
                      </p>
                    </div>
                  </div>

                  {/* Form Error Message */}
                  {formError && (
                    <div className="flex items-center gap-2.5 p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 rounded-2xl text-xs font-semibold">
                      <AlertCircle className="size-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}
                </form>

                {/* Drawer Sticky Footer Actions */}
                <div className="px-5 sm:px-6 py-4 bg-muted/30 border-t border-border/30 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="flex-1 sm:flex-initial sm:min-w-[120px] bg-muted hover:bg-muted/80 text-foreground text-xs sm:text-sm font-bold py-2.5 px-4 rounded-xl border-none cursor-pointer transition-all text-center"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    form="task-type-form"
                    disabled={formBusy}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold py-2.5 px-5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center justify-center gap-2 disabled:opacity-40"
                  >
                    {formBusy ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        {modalMode === 'create' ? <Plus className="size-4" /> : <Edit2 className="size-4" />}
                        {modalMode === 'create' ? 'Create Task Type' : 'Save Changes'}
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {deleteTarget && (
        <ConfirmDeleteModal
          title="Delete Task Type"
          itemName={deleteTarget.name}
          onConfirm={() => taskTypeApi.delete(deleteTarget.uuid)}
          onClose={() => setDeleteTarget(null)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
