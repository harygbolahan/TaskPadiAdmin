import { useEffect, useState } from 'react';
import {
  GraduationCap,
  Search,
  Edit2,
  Ban,
  RotateCcw,
  Loader2,
  Trash2,
  Video,
  Image as ImageIcon,
  FileText,
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { tutorialApi, type Tutorial } from '../lib/api/tutorial';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';

interface TutorialsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

const CONTENT_TYPE_ICON = { video: Video, image: ImageIcon, text: FileText } as const;

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

type ContentType = Tutorial['content_type'];

export default function Tutorials({ onAddAuditLog }: TutorialsProps) {
  const [tutorials, setTutorials] = useState<Tutorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUuid, setEditingUuid] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formContentType, setFormContentType] = useState<ContentType>('video');
  const [formMediaUrl, setFormMediaUrl] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formSortOrder, setFormSortOrder] = useState('0');
  const [formError, setFormError] = useState('');
  const [formBusy, setFormBusy] = useState(false);

  const [actionBusyUuid, setActionBusyUuid] = useState<string | null>(null);
  const [deletingTutorial, setDeletingTutorial] = useState<Tutorial | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await tutorialApi.list();
        if (!cancelled) setTutorials(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  function openCreate() {
    setModalMode('create');
    setEditingUuid(null);
    setFormTitle('');
    setFormContentType('video');
    setFormMediaUrl('');
    setFormBody('');
    setFormSortOrder(String(tutorials.length));
    setFormError('');
  }

  function openEdit(tutorial: Tutorial) {
    setModalMode('edit');
    setEditingUuid(tutorial.uuid);
    setFormTitle(tutorial.title);
    setFormContentType(tutorial.content_type);
    setFormMediaUrl(tutorial.media_url ?? '');
    setFormBody(tutorial.body ?? '');
    setFormSortOrder(String(tutorial.sort_order));
    setFormError('');
  }

  function closeModal() {
    setModalMode(null);
    setEditingUuid(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!formTitle.trim()) { setFormError('Title is required'); return; }
    if ((formContentType === 'video' || formContentType === 'image') && !formMediaUrl.trim()) {
      setFormError(`A ${formContentType} URL is required for this content type`);
      return;
    }
    if (formContentType === 'text' && !formBody.trim()) {
      setFormError('Body text is required for a text tutorial');
      return;
    }

    const sortOrder = Number(formSortOrder);
    if (isNaN(sortOrder) || sortOrder < 0) { setFormError('Sort order must be zero or greater'); return; }

    setFormBusy(true);
    try {
      const payload = {
        title: formTitle.trim(),
        content_type: formContentType,
        media_url: formContentType === 'text' ? null : formMediaUrl.trim(),
        body: formBody.trim() || null,
        sort_order: sortOrder,
      };

      if (modalMode === 'create') {
        await tutorialApi.create(payload);
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Create Tutorial',
          details: `Created tutorial: "${payload.title}" (${payload.content_type})`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
      } else if (editingUuid) {
        await tutorialApi.update(editingUuid, payload);
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Update Tutorial',
          details: `Updated tutorial: "${payload.title}"`,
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

  async function handleDeactivate(tutorial: Tutorial) {
    setActionBusyUuid(tutorial.uuid);
    try {
      await tutorialApi.deactivate(tutorial.uuid);
      setTutorials(prev => prev.map(t => t.uuid === tutorial.uuid ? { ...t, is_active: false } : t));
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Deactivate Tutorial',
        details: `Deactivated tutorial: "${tutorial.title}"`,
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

  async function handleActivate(tutorial: Tutorial) {
    setActionBusyUuid(tutorial.uuid);
    try {
      await tutorialApi.activate(tutorial.uuid);
      setTutorials(prev => prev.map(t => t.uuid === tutorial.uuid ? { ...t, is_active: true } : t));
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Activate Tutorial',
        details: `Activated tutorial: "${tutorial.title}"`,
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

  function handleDeleted() {
    if (!deletingTutorial) return;
    onAddAuditLog({
      id: generateAuditId(),
      action: 'Delete Tutorial',
      details: `Deleted tutorial: "${deletingTutorial.title}"`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Warning'
    });
    setTutorials(prev => prev.filter(t => t.uuid !== deletingTutorial.uuid));
    setDeletingTutorial(null);
  }

  const filteredTutorials = tutorials.filter(t =>
    t.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Tutorials</h1>
          <p className="text-sm text-muted-foreground">Manage the how-to videos, images, and articles shown on the worker end.</p>
        </div>
        <button
          onClick={openCreate}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer border-none"
        >
          <GraduationCap className="size-4" />
          Add Tutorial
        </button>
      </div>

      <div className="bg-card rounded-2xl p-6 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search tutorials by title..."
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
                <th className="p-4">Title</th>
                <th className="p-4 text-center">Content Type</th>
                <th className="p-4">Source</th>
                <th className="p-4 text-center">Sort Order</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr><td colSpan={6} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : filteredTutorials.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">
                    No tutorials found. Click "Add Tutorial" to create one.
                  </td>
                </tr>
              ) : (
                filteredTutorials.map(tutorial => {
                  const Icon = CONTENT_TYPE_ICON[tutorial.content_type];
                  return (
                    <tr key={tutorial.uuid} className="hover:bg-muted/10 transition-all font-sans">
                      <td className="p-4">
                        <span className="font-semibold text-foreground block">{tutorial.title}</span>
                        <code className="text-xs text-muted-foreground">{tutorial.slug}</code>
                      </td>
                      <td className="p-4 text-center">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground capitalize">
                          <Icon className="size-3" /> {tutorial.content_type}
                        </span>
                      </td>
                      <td className="p-4 max-w-[260px]">
                        {tutorial.content_type === 'text' ? (
                          <span className="text-xs text-muted-foreground truncate block">{tutorial.body}</span>
                        ) : (
                          <span className="text-xs font-mono text-muted-foreground truncate block">{tutorial.media_url}</span>
                        )}
                      </td>
                      <td className="p-4 text-center font-mono text-foreground">{tutorial.sort_order}</td>
                      <td className="p-4 text-center">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${tutorial.is_active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                          {tutorial.is_active ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex gap-1 justify-center">
                          <button
                            onClick={() => openEdit(tutorial)}
                            className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none"
                            title="Edit"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          {tutorial.is_active ? (
                            <button
                              onClick={() => void handleDeactivate(tutorial)}
                              disabled={actionBusyUuid === tutorial.uuid}
                              className="p-1.5 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                              title="Deactivate"
                            >
                              {actionBusyUuid === tutorial.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                            </button>
                          ) : (
                            <button
                              onClick={() => void handleActivate(tutorial)}
                              disabled={actionBusyUuid === tutorial.uuid}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                              title="Activate"
                            >
                              {actionBusyUuid === tutorial.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
                            </button>
                          )}
                          <button
                            onClick={() => setDeletingTutorial(tutorial)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-all cursor-pointer border-none"
                            title="Delete"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={closeModal} />

          <div className="bg-card rounded-2xl shadow-xl w-full max-w-lg p-6 relative z-10 mx-4 max-h-[85vh] overflow-y-auto">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <GraduationCap className="size-5 text-primary" />
              {modalMode === 'create' ? 'Add Tutorial' : 'Edit Tutorial'}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {modalMode === 'create' ? 'Add a new how-to guide for workers.' : 'Update this tutorial\'s content and visibility.'}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4 font-sans">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Title</label>
                <input
                  type="text"
                  placeholder="e.g. How to submit your first task"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase">Content Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['video', 'image', 'text'] as const).map((value) => {
                    const Icon = CONTENT_TYPE_ICON[value];
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setFormContentType(value)}
                        className={`flex flex-col items-center gap-1 py-3 rounded-xl border text-xs font-bold capitalize transition-all cursor-pointer ${
                          formContentType === value
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-transparent bg-muted/40 text-muted-foreground hover:bg-muted/60'
                        }`}
                      >
                        <Icon className="size-4" />
                        {value}
                      </button>
                    );
                  })}
                </div>
              </div>

              {(formContentType === 'video' || formContentType === 'image') && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">
                    {formContentType === 'video' ? 'Video URL' : 'Image URL'}
                  </label>
                  <input
                    type="url"
                    placeholder={formContentType === 'video' ? 'https://youtube.com/watch?v=…' : 'https://…/image.jpg'}
                    value={formMediaUrl}
                    onChange={(e) => setFormMediaUrl(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  />
                  <p className="text-[11px] text-muted-foreground">{formContentType === 'video' ? 'YouTube or Vimeo link.' : 'Direct link to the image.'}</p>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">
                  {formContentType === 'text' ? 'Body' : 'Caption / Description (optional)'}
                </label>
                <textarea
                  placeholder={formContentType === 'text' ? 'The full written guide' : 'Optional caption shown alongside the media'}
                  rows={formContentType === 'text' ? 6 : 3}
                  value={formBody}
                  onChange={(e) => setFormBody(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Sort Order</label>
                <input
                  type="number"
                  min="0"
                  value={formSortOrder}
                  onChange={(e) => setFormSortOrder(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground font-mono focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
                <p className="text-[11px] text-muted-foreground">Lower numbers appear first.</p>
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
                  {modalMode === 'create' ? 'Add Tutorial' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingTutorial && (
        <ConfirmDeleteModal
          title="Delete Tutorial"
          itemName={deletingTutorial.title}
          onConfirm={() => tutorialApi.destroy(deletingTutorial.uuid)}
          onClose={() => setDeletingTutorial(null)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
