import { useEffect, useState } from 'react';
import {
  Tag,
  Search,
  Edit2,
  Ban,
  RotateCcw,
  Loader2
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { taskTypeApi, type TaskType } from '../lib/api/taskType';

interface TaskTypesProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

// Mirrors the fixed App\Domain\TaskEngine\Enums\TaskType cases (same 9 values
// TaskManagement.tsx's TASK_TYPES filters by) — this is the full universe a
// task_types row's `code` can ever take, enforced server-side.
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
    return () => { cancelled = true; };
  }, [refreshKey]);

  const availableCodes = TASK_TYPE_CODES.filter(
    c => !types.some(t => t.code === c.value)
  );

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

    if (!formCode.trim()) { setFormError('Code is required'); return; }
    if (!formName.trim()) { setFormError('Name is required'); return; }

    setFormBusy(true);
    try {
      const payload = {
        code: formCode.trim(),
        name: formName.trim(),
        description: formDescription.trim() || null,
        icon: formIcon.trim() || null,
        platform: formPlatform.trim() || null,
        sort_order: formSortOrder.trim() ? Number(formSortOrder) : undefined,
      };

      if (modalMode === 'create') {
        await taskTypeApi.create(payload);
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Create Task Type',
          details: `Created task type: "${payload.name}" (${payload.code})`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
      } else if (editingUuid) {
        await taskTypeApi.update(editingUuid, payload);
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Update Task Type',
          details: `Updated task type: "${payload.name}" (${payload.code})`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
      }

      closeModal();
      setRefreshKey(k => k + 1);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setFormBusy(false);
    }
  }

  async function handleDeactivate(type: TaskType) {
    setActionBusyUuid(type.uuid);
    try {
      await taskTypeApi.deactivate(type.uuid);
      setTypes(prev => prev.map(t => t.uuid === type.uuid ? { ...t, is_active: false } : t));
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Deactivate Task Type',
        details: `Deactivated task type: "${type.name}" (${type.code})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionBusyUuid(null);
    }
  }

  async function handleReactivate(type: TaskType) {
    setActionBusyUuid(type.uuid);
    try {
      await taskTypeApi.update(type.uuid, { is_active: true });
      setTypes(prev => prev.map(t => t.uuid === type.uuid ? { ...t, is_active: true } : t));
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Reactivate Task Type',
        details: `Reactivated task type: "${type.name}" (${type.code})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionBusyUuid(null);
    }
  }

  const filteredTypes = types.filter(t =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (t.platform ?? '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const codeOptionsForForm = modalMode === 'edit'
    ? TASK_TYPE_CODES.filter(c => c.value === formCode || !types.some(t => t.code === c.value))
    : availableCodes;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Task Types</h1>
          <p className="text-sm text-muted-foreground">Display metadata for each supported task type — name, description, icon, and platform. The underlying handler mapping is fixed by the backend and cannot be changed here.</p>
        </div>
        <button
          onClick={openCreate}
          disabled={availableCodes.length === 0}
          title={availableCodes.length === 0 ? 'All 9 supported task types already have a metadata row' : undefined}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer border-none disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Tag className="size-4" />
          Add Task Type
        </button>
      </div>

      <div className="bg-card rounded-2xl p-6 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search task types by name, code, or platform..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
          />
        </div>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Name / Code</th>
                <th className="p-4">Platform</th>
                <th className="p-4">Icon</th>
                <th className="p-4 text-center">Sort Order</th>
                <th className="p-4 text-center">Tasks</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : filteredTypes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">
                    No task types found.
                  </td>
                </tr>
              ) : (
                filteredTypes.map(type => (
                  <tr key={type.uuid} className="hover:bg-muted/10 transition-all font-sans">
                    <td className="p-4">
                      <div>
                        <span className="font-semibold text-foreground block">{type.name}</span>
                        <span className="text-sm text-muted-foreground font-mono">{type.code}</span>
                      </div>
                    </td>
                    <td className="p-4 text-muted-foreground">{type.platform ?? '—'}</td>
                    <td className="p-4 text-muted-foreground">{type.icon ?? '—'}</td>
                    <td className="p-4 text-center font-mono text-foreground">{type.sort_order}</td>
                    <td className="p-4 text-center font-bold font-mono text-foreground">{type.task_count}</td>
                    <td className="p-4 text-center">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${type.is_active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                        {type.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex gap-1 justify-center">
                        <button
                          onClick={() => openEdit(type)}
                          className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none"
                          title="Edit"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        {type.is_active ? (
                          <button
                            onClick={() => void handleDeactivate(type)}
                            disabled={actionBusyUuid === type.uuid}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                            title="Deactivate"
                          >
                            {actionBusyUuid === type.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                          </button>
                        ) : (
                          <button
                            onClick={() => void handleReactivate(type)}
                            disabled={actionBusyUuid === type.uuid}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                            title="Reactivate"
                          >
                            {actionBusyUuid === type.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={closeModal} />

          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <Tag className="size-5 text-primary" />
              {modalMode === 'create' ? 'Add Task Type' : 'Edit Task Type'}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {modalMode === 'create'
                ? 'Attach display metadata to one of the 9 backend-supported task types.'
                : 'Update this task type\'s display metadata.'}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4 font-sans">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Code</label>
                <select
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  required
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                >
                  {codeOptionsForForm.map(c => <option key={c.value} value={c.value}>{c.value} — {c.label}</option>)}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Name</label>
                <input
                  type="text"
                  placeholder="e.g. Instagram Follow"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Description (optional)</label>
                <textarea
                  placeholder="Shown to admins reviewing tasks of this type"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={2}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Platform (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Instagram"
                    value={formPlatform}
                    onChange={(e) => setFormPlatform(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Icon (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. instagram"
                    value={formIcon}
                    onChange={(e) => setFormIcon(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Sort Order</label>
                <input
                  type="number"
                  placeholder="10"
                  value={formSortOrder}
                  onChange={(e) => setFormSortOrder(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              {formError && (
                <div className="text-sm text-rose-500 font-semibold">{formError}</div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formBusy}
                  className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
                >
                  {formBusy && <Loader2 className="size-3.5 animate-spin" />}
                  {modalMode === 'create' ? 'Create Type' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
