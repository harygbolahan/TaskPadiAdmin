import { useEffect, useMemo, useState } from 'react';
import {
  Globe,
  Search,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Key,
  RefreshCw,
  Copy,
  Check,
  Ban,
  Play,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { ApiError } from '../lib/apiClient';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import {
  integrationApi,
  type IntegrationSourceListItem,
  type IntegrationSourceDetail,
  type IntegrationSourceFundingItem,
  type WebhookListItem,
  type CampaignListItem,
  type CampaignDetail,
  type PageInfo,
} from '../lib/api/integration';

function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString()}`;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

type SubTab = 'sources' | 'webhooks' | 'campaigns';

const WEBHOOK_STATUSES = ['RECEIVED', 'PROCESSED', 'FAILED', 'IGNORED'] as const;
const CAMPAIGN_STATUSES = ['RECEIVED', 'MAPPED', 'FAILED', 'REJECTED'] as const;

const SOURCE_DETAIL_TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'secret', label: 'Webhook Secret' },
  { key: 'keys', label: 'API Keys' },
  { key: 'funding', label: 'Funding History' },
] as const;
type SourceDetailTab = (typeof SOURCE_DETAIL_TABS)[number]['key'];

function StatusPill({ status }: { status: string }) {
  const tone =
    status === 'ACTIVE' || status === 'PROCESSED' || status === 'MAPPED'
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
      : status === 'FAILED' || status === 'REJECTED'
        ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
        : status === 'PAUSED' || status === 'IGNORED'
          ? 'bg-muted text-muted-foreground'
          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400';
  return <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${tone}`}>{status}</span>;
}

export default function Integrations() {
  const [subTab, setSubTab] = useState<SubTab>('sources');

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
            Integrations
          </h1>
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">
          External task-supply sources, their webhook secrets and API keys, the inbound webhook log, and the campaign-ingestion pipeline.
        </p>
      </div>

      <div className="flex bg-muted/60 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 w-fit">
        {([
          ['sources', 'Sources'],
          ['webhooks', 'Webhook Inbox'],
          ['campaigns', 'Inbound Campaigns'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSubTab(key)}
            className={`px-3.5 py-2 rounded-lg transition-all cursor-pointer border-none ${
              subTab === key ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground bg-transparent'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'sources' && <SourcesTab />}
      {subTab === 'webhooks' && <WebhooksTab />}
      {subTab === 'campaigns' && <CampaignsTab />}
    </div>
  );
}

// ============================================================================
// Sources
// ============================================================================

function SourcesTab() {
  const [sources, setSources] = useState<IntegrationSourceListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [detailUuid, setDetailUuid] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await integrationApi.listSources();
        if (!cancelled) setSources(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  const filtered = useMemo(() => {
    const term = searchTerm.toLowerCase();
    if (!term) return sources;
    return sources.filter(
      (s) => s.name.toLowerCase().includes(term) || s.code.toLowerCase().includes(term) || s.kind.toLowerCase().includes(term)
    );
  }, [sources, searchTerm]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="relative flex-1 w-full sm:max-w-sm">
          <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search sources by name, code, or kind..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
          />
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer border-none shrink-0"
        >
          <Plus className="size-4" />
          Add Source
        </button>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 p-4 rounded-2xl text-sm font-semibold border border-rose-200 dark:border-rose-800/40">
          {error}
        </div>
      )}

      <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Name / Code</th>
                <th className="p-4">Kind</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center">Auto-Publish</th>
                <th className="p-4 text-center">Webhook Secret</th>
                <th className="p-4 text-center">Active Keys</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
              {loading ? (
                <tr><td colSpan={6} className="p-12 text-center"><Loader2 className="size-6 animate-spin text-primary inline" /></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="p-12 text-center text-muted-foreground">No integration sources found.</td></tr>
              ) : (
                filtered.map((s) => (
                  <tr
                    key={s.uuid}
                    onClick={() => setDetailUuid(s.uuid)}
                    className="hover:bg-muted/30 transition-all cursor-pointer"
                  >
                    <td className="p-4">
                      <span className="font-bold text-foreground block">{s.name}</span>
                      <span className="text-xs font-mono text-muted-foreground">{s.code}</span>
                    </td>
                    <td className="p-4 font-mono text-muted-foreground">{s.kind}</td>
                    <td className="p-4 text-center"><StatusPill status={s.status} /></td>
                    <td className="p-4 text-center">
                      {s.auto_publish ? (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">ON</span>
                      ) : (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground">OFF</span>
                      )}
                    </td>
                    <td className="p-4 text-center">
                      {s.has_webhook_secret ? (
                        <Check className="size-4 text-emerald-500 inline" />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="p-4 text-center font-mono text-foreground">{s.active_key_count}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {createOpen && (
        <CreateSourceModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => { setCreateOpen(false); setRefreshKey((k) => k + 1); }}
        />
      )}

      {detailUuid && (
        <SourceDetailModal
          uuid={detailUuid}
          onClose={() => setDetailUuid(null)}
          onChanged={() => setRefreshKey((k) => k + 1)}
        />
      )}
    </div>
  );
}

const SOURCE_KINDS = [
  { value: 'task_supplier', label: 'Task Supplier' },
  { value: 'payout_gateway', label: 'Payout Gateway' },
] as const;

const API_KEY_ABILITIES = [
  { value: 'campaigns:create', label: 'Create Campaigns' },
  { value: 'reports:read', label: 'Read Campaign Reports' },
  { value: 'rates:read', label: 'Read Rates' },
  { value: 'fundings:create', label: 'Create Fundings' },
  { value: 'task-types:manage', label: 'Manage Task Types' },
  { value: 'task-categories:manage', label: 'Manage Task Categories' },
] as const;

function deriveSourceCode(name: string): string {
  return name.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function CreateSourceModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [codeEditing, setCodeEditing] = useState(false);
  const [kind, setKind] = useState<string>('');
  const [customKind, setCustomKind] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function handleNameChange(value: string) {
    setName(value);
    if (!codeEditing) setCode(deriveSourceCode(value));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Give it a name.');
    if (!code.trim()) return setError('A code is required — it fills in automatically from the name.');
    if (!kind.trim()) return setError('Choose what kind of integration this is.');

    setBusy(true);
    setError('');
    try {
      await integrationApi.createSource({ code: code.trim(), name: name.trim(), kind: kind.trim() });
      onCreated();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={onClose} />
      <div className="bg-card rounded-2xl shadow-xl w-full max-w-sm p-6 relative z-10 mx-4">
        <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-1">
          <Globe className="size-5 text-primary" />
          Add Integration Source
        </h3>
        <p className="text-sm text-muted-foreground mb-4">
          Register an external system that can send task-supply campaigns or webhooks.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase">Name</label>
            <input
              autoFocus
              type="text"
              placeholder="e.g. Paystack Payout Gateway"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Type</label>
            <div className="flex flex-wrap gap-1.5">
              {SOURCE_KINDS.map((k) => (
                <button
                  key={k.value}
                  type="button"
                  onClick={() => { setKind(k.value); setCustomKind(false); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    !customKind && kind === k.value
                      ? 'bg-primary/10 border-primary text-primary'
                      : 'bg-muted/40 hover:bg-muted border-border/40 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {k.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => { setCustomKind(true); setKind(''); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                  customKind
                    ? 'bg-primary/10 border-primary text-primary'
                    : 'bg-muted/40 hover:bg-muted border-border/40 text-muted-foreground hover:text-foreground'
                }`}
              >
                Other
              </button>
            </div>
            {customKind && (
              <input
                type="text"
                placeholder="custom_kind_key"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
              />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-muted-foreground uppercase">Code</label>
              {!codeEditing && (
                <button type="button" onClick={() => setCodeEditing(true)} className="text-[11px] font-bold text-primary hover:underline cursor-pointer border-none bg-transparent">
                  Edit
                </button>
              )}
            </div>
            {codeEditing ? (
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono uppercase"
              />
            ) : (
              <div className="w-full p-2.5 rounded-xl text-sm bg-muted/20 text-muted-foreground font-mono">
                {code || 'Fills in from the name'}
              </div>
            )}
          </div>

          {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}
          <div className="flex gap-2 justify-end pt-1">
            <button type="button" onClick={onClose} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
            >
              {busy && <Loader2 className="size-3.5 animate-spin" />}
              Create Source
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SourceDetailModal({ uuid, onClose, onChanged }: { uuid: string; onClose: () => void; onChanged: () => void }) {
  const [detailTab, setDetailTab] = useState<SourceDetailTab>('overview');
  const [detail, setDetail] = useState<IntegrationSourceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusBusy, setStatusBusy] = useState(false);
  const [autoPublishBusy, setAutoPublishBusy] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [secretBusy, setSecretBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const [keyAbilities, setKeyAbilities] = useState<string[]>([]);
  const [keyExpiresAt, setKeyExpiresAt] = useState('');
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyError, setKeyError] = useState('');
  const [revealedKey, setRevealedKey] = useState<{ prefix: string; plaintext: string } | null>(null);
  const [revokeBusyUuid, setRevokeBusyUuid] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [fundings, setFundings] = useState<IntegrationSourceFundingItem[]>([]);
  const [fundingsPageInfo, setFundingsPageInfo] = useState<PageInfo | null>(null);
  const [fundingsPage, setFundingsPage] = useState(1);
  const [fundingsLoading, setFundingsLoading] = useState(true);
  const [fundingsError, setFundingsError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await integrationApi.showSource(uuid);
        if (!cancelled) setDetail(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [uuid, refreshKey]);

  useEffect(() => {
    let cancelled = false;
    async function loadFundings() {
      setFundingsLoading(true);
      setFundingsError('');
      try {
        const res = await integrationApi.fundings(uuid, { page: fundingsPage, per_page: 10 });
        if (!cancelled) {
          setFundings(res.data);
          setFundingsPageInfo(res.pageInfo);
        }
      } catch (err) {
        if (!cancelled) setFundingsError(errorMessage(err));
      } finally {
        if (!cancelled) setFundingsLoading(false);
      }
    }
    void loadFundings();
    return () => { cancelled = true; };
  }, [uuid, fundingsPage, refreshKey]);

  async function toggleStatus() {
    if (!detail) return;
    setStatusBusy(true);
    try {
      const nextStatus = detail.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
      await integrationApi.updateSource(uuid, { status: nextStatus });
      setDetail({ ...detail, status: nextStatus });
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setStatusBusy(false);
    }
  }

  async function toggleAutoPublish() {
    if (!detail) return;
    setAutoPublishBusy(true);
    try {
      const next = !detail.auto_publish;
      await integrationApi.updateSource(uuid, { auto_publish: next });
      setDetail({ ...detail, auto_publish: next });
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAutoPublishBusy(false);
    }
  }

  async function rotateSecret() {
    setSecretBusy(true);
    setError('');
    try {
      const result = await integrationApi.rotateWebhookSecret(uuid);
      setRevealedSecret(result.webhook_secret);
      setDetail((prev) => (prev ? { ...prev, has_webhook_secret: true } : prev));
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSecretBusy(false);
    }
  }

  function copySecret(value: string) {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function toggleKeyAbility(value: string) {
    setKeyAbilities((prev) => (prev.includes(value) ? prev.filter((a) => a !== value) : [...prev, value]));
  }

  async function issueKey(e: React.FormEvent) {
    e.preventDefault();
    if (keyAbilities.length === 0) {
      setKeyError('Select at least one ability.');
      return;
    }
    setKeyBusy(true);
    setKeyError('');
    try {
      const result = await integrationApi.issueApiKey(uuid, {
        abilities: keyAbilities,
        expires_at: keyExpiresAt || undefined,
      });
      setRevealedKey({ prefix: result.key_prefix, plaintext: result.key });
      setKeyAbilities([]);
      setKeyExpiresAt('');
      setRefreshKey((k) => k + 1);
      onChanged();
    } catch (err) {
      setKeyError(errorMessage(err));
    } finally {
      setKeyBusy(false);
    }
  }

  async function revokeKey(keyUuid: string) {
    setRevokeBusyUuid(keyUuid);
    try {
      await integrationApi.revokeApiKey(uuid, keyUuid);
      setRefreshKey((k) => k + 1);
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRevokeBusyUuid(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={onClose} />
      <div className="bg-card rounded-2xl shadow-xl w-full max-w-xl p-6 relative z-10 mx-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2">
              <Globe className="size-5 text-primary" />
              {detail ? detail.name : 'Integration Source'}
            </h3>
            {detail && <span className="text-xs font-mono text-muted-foreground">{detail.code} · {detail.kind}</span>}
          </div>
          <button onClick={onClose} className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none">
            <X className="size-4" />
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center"><Loader2 className="size-6 animate-spin text-primary inline" /></div>
        ) : error ? (
          <div className="text-sm text-rose-500 font-semibold">{error}</div>
        ) : detail ? (
          <div className="space-y-5">
            <div className="flex bg-muted/60 p-1 rounded-xl text-xs font-semibold gap-1 w-fit">
              {SOURCE_DETAIL_TABS.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setDetailTab(tab.key)}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer border-none whitespace-nowrap ${
                    detailTab === tab.key ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground bg-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (
              <div className="space-y-5">
                <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">Funded Balance</span>
                    <span className="text-2xl font-bold font-mono text-foreground leading-tight">{formatNaira(detail.balance_kobo)}</span>
                  </div>
                  <span className="text-xs text-muted-foreground max-w-[45%] text-right">
                    Available for this source's tasks to draw escrow against.
                  </span>
                </div>

                <div className="flex items-center justify-between bg-muted/20 rounded-xl p-3.5">
                  <div className="flex items-center gap-2">
                    <StatusPill status={detail.status} />
                    <span className="text-xs text-muted-foreground">Pausing a source stops it accepting new campaigns.</span>
                  </div>
                  <button
                    onClick={() => void toggleStatus()}
                    disabled={statusBusy}
                    className="bg-card border border-border/60 hover:bg-muted text-foreground text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
                  >
                    {statusBusy && <Loader2 className="size-3 animate-spin" />}
                    {detail.status === 'ACTIVE' ? 'Pause' : 'Activate'}
                  </button>
                </div>

                <div className="flex items-center justify-between bg-muted/20 rounded-xl p-3.5">
                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${detail.auto_publish ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                      {detail.auto_publish ? 'AUTO-PUBLISH ON' : 'AUTO-PUBLISH OFF'}
                    </span>
                    <span className="text-xs text-muted-foreground max-w-[60%]">
                      {detail.auto_publish
                        ? 'Incoming campaigns go LIVE immediately, no manual review.'
                        : 'Incoming campaigns land as DRAFT until an admin publishes them.'}
                    </span>
                  </div>
                  <button
                    onClick={() => void toggleAutoPublish()}
                    disabled={autoPublishBusy}
                    className="bg-card border border-border/60 hover:bg-muted text-foreground text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
                  >
                    {autoPublishBusy && <Loader2 className="size-3 animate-spin" />}
                    {detail.auto_publish ? 'Turn Off' : 'Turn On'}
                  </button>
                </div>

                {detail.config && Object.keys(detail.config).length > 0 && (
                  <div>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">Config</span>
                    <pre className="bg-muted/20 border border-border/40 rounded-xl p-3 text-[11px] font-mono overflow-x-auto max-h-32 overflow-y-auto">
                      {JSON.stringify(detail.config, null, 2)}
                    </pre>
                  </div>
                )}

                <div className="flex items-center justify-between bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 rounded-xl p-3.5">
                  <div>
                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400 block">Delete Source</span>
                    <span className="text-xs text-muted-foreground">Permanently remove this integration. Blocked while it still holds a funded balance.</span>
                  </div>
                  <button
                    onClick={() => setDeleteOpen(true)}
                    className="bg-card border border-rose-500/30 hover:bg-rose-500/10 text-rose-500 text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            )}

            {/* Webhook secret */}
            {detailTab === 'secret' && (
              <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-foreground">Webhook Secret</span>
                <button
                  onClick={() => void rotateSecret()}
                  disabled={secretBusy}
                  className="bg-muted hover:bg-muted/70 text-foreground text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5 border-none"
                >
                  {secretBusy ? <Loader2 className="size-3 animate-spin" /> : <RefreshCw className="size-3" />}
                  {detail.has_webhook_secret ? 'Rotate Secret' : 'Generate Secret'}
                </button>
              </div>
              {revealedSecret ? (
                <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 rounded-xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-amber-800 dark:text-amber-400 block mb-1">
                      Shown once — copy it now, it won't be shown again.
                    </span>
                    <span className="font-mono text-xs text-foreground break-all">{revealedSecret}</span>
                  </div>
                  <button
                    onClick={() => copySecret(revealedSecret)}
                    className="shrink-0 p-2 bg-card rounded-lg hover:bg-muted transition-all cursor-pointer border-none"
                  >
                    {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {detail.has_webhook_secret ? 'A secret is set. Rotating it invalidates the old one immediately.' : 'No secret set yet — this source cannot verify inbound webhook signatures.'}
                </p>
              )}
              </div>
            )}

            {/* API keys */}
            {detailTab === 'keys' && (
              <div>
              <span className="text-sm font-bold text-foreground block mb-2">API Keys</span>

              {detail.api_keys.length > 0 && (
                <div className="space-y-1.5 mb-3">
                  {detail.api_keys.map((k) => (
                    <div key={k.uuid} className="flex items-center justify-between bg-muted/20 rounded-lg px-3 py-2">
                      <div className="min-w-0">
                        <span className="font-mono text-xs text-foreground block">{k.key_prefix}•••</span>
                        <span className="text-[11px] text-muted-foreground">
                          {k.abilities.join(', ')} · {k.revoked_at ? 'Revoked' : k.expires_at ? `Expires ${formatDateTime(k.expires_at)}` : 'No expiry'}
                        </span>
                      </div>
                      {!k.revoked_at && (
                        <button
                          onClick={() => void revokeKey(k.uuid)}
                          disabled={revokeBusyUuid === k.uuid}
                          className="text-xs font-bold text-rose-500 hover:underline cursor-pointer border-none bg-transparent disabled:opacity-40 shrink-0"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {revealedKey && (
                <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 rounded-xl p-3 mb-3">
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-400 block mb-1">
                    New key {revealedKey.prefix}••• — shown once, copy it now:
                  </span>
                  <span className="font-mono text-xs text-foreground break-all">{revealedKey.plaintext}</span>
                </div>
              )}

              <form onSubmit={issueKey} className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {API_KEY_ABILITIES.map((ability) => (
                    <label
                      key={ability.value}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-all ${
                        keyAbilities.includes(ability.value)
                          ? 'bg-primary/10 border-primary/40 text-primary'
                          : 'bg-muted/40 hover:bg-muted border-border/40 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={keyAbilities.includes(ability.value)}
                        onChange={() => toggleKeyAbility(ability.value)}
                        className="cursor-pointer accent-primary"
                      />
                      {ability.label}
                    </label>
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="date"
                    value={keyExpiresAt}
                    onChange={(e) => setKeyExpiresAt(e.target.value)}
                    className="flex-1 border-none p-2.5 rounded-xl text-xs bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  />
                  <button
                    type="submit"
                    disabled={keyBusy}
                    className="bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1.5 shrink-0"
                  >
                    {keyBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Key className="size-3.5" />}
                    Issue Key
                  </button>
                </div>
              </form>
              {keyError && <div className="text-xs text-rose-500 font-semibold mt-1.5">{keyError}</div>}
              </div>
            )}

            {/* Funding history */}
            {detailTab === 'funding' && (
              <div>
              <span className="text-sm font-bold text-foreground block mb-2">Funding History</span>

              {fundingsError && <div className="text-xs text-rose-500 font-semibold mb-2">{fundingsError}</div>}

              <div className="border border-border/40 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[420px]">
                    <thead>
                      <tr className="bg-muted/40 border-b border-border/40 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        <th className="p-2.5">External Ref</th>
                        <th className="p-2.5 text-right">Amount</th>
                        <th className="p-2.5 text-center">Status</th>
                        <th className="p-2.5 text-right">Received</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/20 text-xs">
                      {fundingsLoading ? (
                        <tr><td colSpan={4} className="p-6 text-center"><Loader2 className="size-4 animate-spin text-primary inline" /></td></tr>
                      ) : fundings.length === 0 ? (
                        <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">No fundings recorded yet for this source.</td></tr>
                      ) : (
                        fundings.map((f) => (
                          <tr key={f.uuid} className="hover:bg-muted/30 transition-all">
                            <td className="p-2.5 font-mono text-muted-foreground">{f.external_ref}</td>
                            <td className="p-2.5 text-right font-mono font-bold text-foreground">{formatNaira(f.amount_kobo)}</td>
                            <td className="p-2.5 text-center"><StatusPill status={f.status} /></td>
                            <td className="p-2.5 text-right font-mono text-muted-foreground">{formatDateTime(f.created_at)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {fundingsPageInfo && fundingsPageInfo.lastPage > 1 && (
                <div className="flex items-center justify-between gap-3 text-xs mt-2">
                  <span className="text-muted-foreground">
                    Page <strong className="text-foreground">{fundingsPageInfo.currentPage}</strong> of{' '}
                    <strong className="text-foreground">{fundingsPageInfo.lastPage}</strong> — <strong className="text-foreground">{fundingsPageInfo.total}</strong> total
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      disabled={fundingsPage === 1}
                      onClick={() => setFundingsPage((p) => p - 1)}
                      className="bg-muted hover:bg-muted/80 text-foreground rounded-lg px-2.5 py-1.5 disabled:opacity-40 font-bold transition-all border-none cursor-pointer flex items-center gap-1"
                    >
                      <ChevronLeft className="size-3.5" /> Prev
                    </button>
                    <button
                      disabled={fundingsPage === fundingsPageInfo.lastPage}
                      onClick={() => setFundingsPage((p) => p + 1)}
                      className="bg-muted hover:bg-muted/80 text-foreground rounded-lg px-2.5 py-1.5 disabled:opacity-40 font-bold transition-all border-none cursor-pointer flex items-center gap-1"
                    >
                      Next <ChevronRight className="size-3.5" />
                    </button>
                  </div>
                </div>
              )}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {deleteOpen && detail && (
        <ConfirmDeleteModal
          title="Delete Integration Source"
          itemName={detail.name}
          onConfirm={() => integrationApi.deleteSource(uuid)}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => { setDeleteOpen(false); onChanged(); onClose(); }}
        />
      )}
    </div>
  );
}

// ============================================================================
// Webhook Inbox
// ============================================================================

function WebhooksTab() {
  const [sourceFilter, setSourceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 20;

  const [webhooks, setWebhooks] = useState<WebhookListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusyUuid, setActionBusyUuid] = useState<string | null>(null);
  const [actionNote, setActionNote] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await integrationApi.listWebhooks({
        source: sourceFilter || undefined,
        status: statusFilter || undefined,
        page,
        per_page: perPage,
      });
      setWebhooks(res.data);
      setPageInfo(res.pageInfo);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceFilter, statusFilter, page]);

  async function handleReplay(uuid: string) {
    setActionBusyUuid(uuid);
    try {
      const result = await integrationApi.replayWebhook(uuid);
      setActionNote((prev) => ({ ...prev, [uuid]: result.replayed ? 'Replay dispatched.' : (result.reason ?? 'Not replayed.') }));
      if (result.replayed) await load();
    } catch (err) {
      setActionNote((prev) => ({ ...prev, [uuid]: errorMessage(err) }));
    } finally {
      setActionBusyUuid(null);
    }
  }

  async function handleIgnore(uuid: string) {
    setActionBusyUuid(uuid);
    try {
      await integrationApi.ignoreWebhook(uuid);
      await load();
    } catch (err) {
      setActionNote((prev) => ({ ...prev, [uuid]: errorMessage(err) }));
    } finally {
      setActionBusyUuid(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Filter by source code (e.g. PAYSTACK)..."
          value={sourceFilter}
          onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}
          className="flex-1 border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
        />
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
        >
          <option value="">All statuses</option>
          {WEBHOOK_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Source</th>
                <th className="p-4">Event</th>
                <th className="p-4 text-center">Signature</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center">Received</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
              {loading ? (
                <tr><td colSpan={6} className="p-12 text-center"><Loader2 className="size-6 animate-spin text-primary inline" /></td></tr>
              ) : webhooks.length === 0 ? (
                <tr><td colSpan={6} className="p-12 text-center text-muted-foreground">No webhook events found.</td></tr>
              ) : (
                webhooks.map((w) => (
                  <tr key={w.uuid} className="hover:bg-muted/30 transition-all">
                    <td className="p-4 font-bold font-mono text-foreground">{w.source_code}</td>
                    <td className="p-4">
                      <span className="font-mono text-foreground block">{w.event_type}</span>
                      {w.error && <span className="text-[11px] text-rose-500 block">{w.error}</span>}
                      {actionNote[w.uuid] && <span className="text-[11px] text-muted-foreground block">{actionNote[w.uuid]}</span>}
                    </td>
                    <td className="p-4 text-center">
                      {w.signature_valid
                        ? <Check className="size-4 text-emerald-500 inline" />
                        : <ShieldAlert className="size-4 text-rose-500 inline" />}
                    </td>
                    <td className="p-4 text-center"><StatusPill status={w.status} /></td>
                    <td className="p-4 text-center font-mono text-muted-foreground">{formatDateTime(w.created_at)}</td>
                    <td className="p-4 text-center">
                      <div className="flex gap-1 justify-center">
                        <button
                          onClick={() => void handleReplay(w.uuid)}
                          disabled={actionBusyUuid === w.uuid}
                          title="Replay"
                          className="p-1.5 text-primary hover:bg-primary/10 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                        >
                          {actionBusyUuid === w.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                        </button>
                        {w.status !== 'IGNORED' && (
                          <button
                            onClick={() => void handleIgnore(w.uuid)}
                            disabled={actionBusyUuid === w.uuid}
                            title="Ignore"
                            className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none disabled:opacity-40"
                          >
                            <Ban className="size-3.5" />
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

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl p-4 shadow-sm border border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> total
          </span>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 font-bold transition-all border-none cursor-pointer flex items-center gap-1">
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button disabled={page === pageInfo.lastPage} onClick={() => setPage((p) => p + 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 font-bold transition-all border-none cursor-pointer flex items-center gap-1">
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Inbound Campaigns
// ============================================================================

function CampaignsTab() {
  const [sourceFilter, setSourceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 20;

  const [campaigns, setCampaigns] = useState<CampaignListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [detailUuid, setDetailUuid] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await integrationApi.listCampaigns({
          source: sourceFilter || undefined,
          status: statusFilter || undefined,
          page,
          per_page: perPage,
        });
        if (!cancelled) {
          setCampaigns(res.data);
          setPageInfo(res.pageInfo);
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [sourceFilter, statusFilter, page, refreshKey]);

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Filter by source code..."
          value={sourceFilter}
          onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}
          className="flex-1 border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
        />
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
        >
          <option value="">All statuses</option>
          {CAMPAIGN_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Source</th>
                <th className="p-4">External Ref</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center">Received</th>
                <th className="p-4 text-center">Processed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
              {loading ? (
                <tr><td colSpan={5} className="p-12 text-center"><Loader2 className="size-6 animate-spin text-primary inline" /></td></tr>
              ) : campaigns.length === 0 ? (
                <tr><td colSpan={5} className="p-12 text-center text-muted-foreground">No inbound campaigns found.</td></tr>
              ) : (
                campaigns.map((c) => (
                  <tr key={c.uuid} onClick={() => setDetailUuid(c.uuid)} className="hover:bg-muted/30 transition-all cursor-pointer">
                    <td className="p-4 font-bold font-mono text-foreground">{c.source ?? '—'}</td>
                    <td className="p-4 font-mono text-muted-foreground">
                      {c.external_ref}
                      {c.error && <span className="text-[11px] text-rose-500 block">{c.error}</span>}
                    </td>
                    <td className="p-4 text-center"><StatusPill status={c.status} /></td>
                    <td className="p-4 text-center font-mono text-muted-foreground">{formatDateTime(c.created_at)}</td>
                    <td className="p-4 text-center font-mono text-muted-foreground">{formatDateTime(c.processed_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl p-4 shadow-sm border border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> total
          </span>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 font-bold transition-all border-none cursor-pointer flex items-center gap-1">
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button disabled={page === pageInfo.lastPage} onClick={() => setPage((p) => p + 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 font-bold transition-all border-none cursor-pointer flex items-center gap-1">
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {detailUuid && (
        <CampaignDetailModal
          uuid={detailUuid}
          onClose={() => setDetailUuid(null)}
          onChanged={() => setRefreshKey((k) => k + 1)}
        />
      )}
    </div>
  );
}

function CampaignDetailModal({ uuid, onClose, onChanged }: { uuid: string; onClose: () => void; onChanged: () => void }) {
  const [detail, setDetail] = useState<CampaignDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await integrationApi.showCampaign(uuid);
        if (!cancelled) setDetail(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [uuid, refreshKey]);

  async function handleRetry() {
    setBusy(true);
    setError('');
    try {
      await integrationApi.retryCampaign(uuid);
      setRefreshKey((k) => k + 1);
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    setBusy(true);
    setError('');
    try {
      await integrationApi.rejectCampaign(uuid, rejectNote.trim() || undefined);
      setRefreshKey((k) => k + 1);
      onChanged();
      setShowRejectForm(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const canRetry = detail?.status === 'FAILED';
  const canReject = detail && !['MAPPED', 'REJECTED'].includes(detail.status);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={onClose} />
      <div className="bg-card rounded-2xl shadow-xl w-full max-w-lg p-6 relative z-10 mx-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <h3 className="text-base font-heading font-semibold text-foreground">Inbound Campaign</h3>
          <button onClick={onClose} className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none">
            <X className="size-4" />
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center"><Loader2 className="size-6 animate-spin text-primary inline" /></div>
        ) : detail ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <StatusPill status={detail.status} />
              <span className="text-xs font-mono text-muted-foreground">{detail.source ?? '—'} · {detail.external_ref}</span>
            </div>

            {detail.error && (
              <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 p-3 rounded-xl text-xs font-semibold">
                {detail.error}
              </div>
            )}
            {detail.rejection_note && (
              <div className="bg-muted/30 p-3 rounded-xl text-xs">
                <span className="font-bold text-foreground block mb-0.5">Rejection note</span>
                {detail.rejection_note}
              </div>
            )}

            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">Payload</span>
              <pre className="bg-muted/20 border border-border/40 rounded-xl p-3 text-[11px] font-mono overflow-x-auto max-h-56 overflow-y-auto">
                {JSON.stringify(detail.payload, null, 2)}
              </pre>
            </div>

            {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

            {(canRetry || canReject) && (
              <div className="border-t border-border/40 pt-4 space-y-3">
                {showRejectForm ? (
                  <div className="space-y-2">
                    <textarea
                      placeholder="Rejection note (optional)"
                      rows={2}
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 resize-none"
                    />
                    <div className="flex gap-2 justify-end">
                      <button onClick={() => setShowRejectForm(false)} className="bg-card border-none hover:bg-muted text-foreground text-xs font-semibold px-3 py-2 rounded-xl transition-all cursor-pointer">
                        Cancel
                      </button>
                      <button
                        onClick={() => void handleReject()}
                        disabled={busy}
                        className="bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
                      >
                        {busy && <Loader2 className="size-3.5 animate-spin" />}
                        Confirm Reject
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2 justify-end">
                    {canRetry && (
                      <button
                        onClick={() => void handleRetry()}
                        disabled={busy}
                        className="bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-bold px-3.5 py-2 rounded-xl transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
                      >
                        {busy && <Loader2 className="size-3.5 animate-spin" />}
                        Retry Mapping
                      </button>
                    )}
                    {canReject && (
                      <button
                        onClick={() => setShowRejectForm(true)}
                        className="bg-muted hover:bg-muted/70 text-foreground text-xs font-bold px-3.5 py-2 rounded-xl transition-all cursor-pointer border-none"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
