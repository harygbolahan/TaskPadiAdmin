import { Fragment, useEffect, useState, type FormEvent } from 'react';
import {
  Globe,
  Key,
  Loader2,
  Plus,
  RefreshCw,
  Ban,
  ChevronLeft,
  ChevronRight,
  Copy,
  X,
  Webhook as WebhookIcon,
  Inbox
} from 'lucide-react';
import { ApiError } from '../lib/apiClient';
import {
  integrationApi,
  type IntegrationSourceListItem,
  type IntegrationSourceDetail,
  type IntegrationSourceStatus,
  type WebhookListItem,
  type CampaignListItem,
  type CampaignDetail,
  type PageInfo
} from '../lib/api/integration';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

type Tab = 'sources' | 'webhooks' | 'campaigns';

export default function Integrations() {
  const [tab, setTab] = useState<Tab>('sources');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-semibold tracking-tight">Integration Sources & Inbound Pipelines</h1>
        <p className="text-sm text-muted-foreground">Manage external task-supply sources, their webhook secrets and API keys, and browse inbound webhook/campaign traffic.</p>
      </div>

      <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold overflow-x-auto max-w-full w-fit">
        {([
          { key: 'sources', label: 'Sources', icon: Globe },
          { key: 'webhooks', label: 'Webhook Inbox', icon: WebhookIcon },
          { key: 'campaigns', label: 'Inbound Campaigns', icon: Inbox },
        ] as const).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-1.5 rounded-md transition-all whitespace-nowrap inline-flex items-center gap-1.5 ${
              tab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className="size-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'sources' && <SourcesTab />}
      {tab === 'webhooks' && <WebhooksTab />}
      {tab === 'campaigns' && <CampaignsTab />}
    </div>
  );
}

// ============================================================
// Sources
// ============================================================

function SourcesTab() {
  const [sources, setSources] = useState<IntegrationSourceListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createCode, setCreateCode] = useState('');
  const [createName, setCreateName] = useState('');
  const [createKind, setCreateKind] = useState('');
  const [createConfig, setCreateConfig] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState('');

  const [detailUuid, setDetailUuid] = useState<string | null>(null);
  const [detail, setDetail] = useState<IntegrationSourceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailBusy, setDetailBusy] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  const [issueAbilities, setIssueAbilities] = useState('');
  const [issueExpiresAt, setIssueExpiresAt] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await integrationApi.listSources();
        if (!cancelled) setSources(result);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  async function submitCreate(e: FormEvent) {
    e.preventDefault();
    setCreateError('');
    let config: Record<string, unknown> | undefined;
    if (createConfig.trim()) {
      try {
        config = JSON.parse(createConfig);
      } catch {
        setCreateError('Config must be valid JSON.');
        return;
      }
    }
    setCreateBusy(true);
    try {
      await integrationApi.createSource({ code: createCode.trim(), name: createName.trim(), kind: createKind.trim(), config });
      setIsCreateOpen(false);
      setCreateCode(''); setCreateName(''); setCreateKind(''); setCreateConfig('');
      setRefreshKey(k => k + 1);
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      setCreateBusy(false);
    }
  }

  async function openDetail(uuid: string) {
    setDetailUuid(uuid);
    setDetail(null);
    setDetailError('');
    setRevealedSecret(null);
    setRevealedKey(null);
    setIssueAbilities('');
    setIssueExpiresAt('');
    setDetailLoading(true);
    try {
      setDetail(await integrationApi.showSource(uuid));
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetail() {
    setDetailUuid(null);
    setDetail(null);
  }

  async function refreshDetail() {
    if (!detailUuid) return;
    setDetail(await integrationApi.showSource(detailUuid));
  }

  async function toggleStatus() {
    if (!detailUuid || !detail) return;
    setDetailBusy(true);
    setDetailError('');
    try {
      const next: IntegrationSourceStatus = detail.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
      await integrationApi.updateSource(detailUuid, { status: next });
      await refreshDetail();
      setRefreshKey(k => k + 1);
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setDetailBusy(false);
    }
  }

  async function rotateSecret() {
    if (!detailUuid) return;
    setDetailBusy(true);
    setDetailError('');
    try {
      const result = await integrationApi.rotateWebhookSecret(detailUuid);
      setRevealedSecret(result.webhook_secret);
      await refreshDetail();
      setRefreshKey(k => k + 1);
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setDetailBusy(false);
    }
  }

  async function issueKey(e: FormEvent) {
    e.preventDefault();
    if (!detailUuid) return;
    const abilities = issueAbilities.split(',').map(a => a.trim()).filter(Boolean);
    if (abilities.length === 0) return;
    setDetailBusy(true);
    setDetailError('');
    try {
      const result = await integrationApi.issueApiKey(detailUuid, {
        abilities,
        expires_at: issueExpiresAt || undefined,
      });
      setRevealedKey(result.key);
      setIssueAbilities('');
      setIssueExpiresAt('');
      await refreshDetail();
      setRefreshKey(k => k + 1);
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setDetailBusy(false);
    }
  }

  async function revokeKey(keyUuid: string) {
    if (!detailUuid) return;
    setDetailBusy(true);
    setDetailError('');
    try {
      await integrationApi.revokeApiKey(detailUuid, keyUuid);
      await refreshDetail();
      setRefreshKey(k => k + 1);
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setDetailBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          onClick={() => { setIsCreateOpen(true); setCreateError(''); }}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="size-4" /> Add Source
        </button>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Code</th>
                <th className="p-4">Name</th>
                <th className="p-4">Kind</th>
                <th className="p-4">Status</th>
                <th className="p-4">Webhook Secret</th>
                <th className="p-4">Active Keys</th>
                <th className="p-4 text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans font-medium text-foreground">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : sources.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">No integration sources yet.</td></tr>
              ) : (
                sources.map(s => (
                  <tr key={s.uuid} className="hover:bg-muted/10 transition-all">
                    <td className="p-4 font-mono text-xs">{s.code}</td>
                    <td className="p-4 font-semibold">{s.name}</td>
                    <td className="p-4 text-muted-foreground font-mono text-xs">{s.kind}</td>
                    <td className="p-4">
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                        s.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400'
                      }`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground">{s.has_webhook_secret ? 'Set' : 'Not set'}</td>
                    <td className="p-4 text-muted-foreground font-mono">{s.active_key_count}</td>
                    <td className="p-4 text-right pr-6">
                      <button
                        onClick={() => openDetail(s.uuid)}
                        className="bg-secondary hover:bg-muted text-foreground text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create source modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsCreateOpen(false)} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-4">
              <Globe className="size-5 text-primary" /> Add Integration Source
            </h3>
            <form onSubmit={submitCreate} className="space-y-4 font-sans text-sm">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Code</label>
                <input type="text" required placeholder="e.g. smm_panel_2" value={createCode} onChange={(e) => setCreateCode(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Name</label>
                <input type="text" required value={createName} onChange={(e) => setCreateName(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Kind</label>
                <input type="text" required placeholder="e.g. SMM_PANEL" value={createKind} onChange={(e) => setCreateKind(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Config (JSON, optional)</label>
                <textarea rows={3} placeholder='{"base_url": "https://..."}' value={createConfig} onChange={(e) => setCreateConfig(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono" />
              </div>
              {createError && <div className="text-sm text-rose-500 font-semibold">{createError}</div>}
              <div className="flex gap-2 justify-end pt-2">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">Cancel</button>
                <button type="submit" disabled={createBusy} className="bg-primary hover:bg-primary/95 disabled:opacity-40 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-1.5">
                  {createBusy && <Loader2 className="size-3.5 animate-spin" />} Create Source
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail / manage modal */}
      {detailUuid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={closeDetail} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-2xl p-6 relative z-10 mx-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2">
                <Key className="size-5 text-primary" /> {detail?.name ?? 'Source'}
              </h3>
              <button onClick={closeDetail} className="text-muted-foreground hover:text-foreground border-none bg-transparent cursor-pointer">
                <X className="size-5" />
              </button>
            </div>

            {detailLoading ? (
              <div className="text-center py-8"><Loader2 className="size-5 animate-spin text-primary inline" /></div>
            ) : detail ? (
              <div className="space-y-5 font-sans text-sm">
                {detailError && <div className="text-sm text-rose-500 font-semibold">{detailError}</div>}

                <div className="flex items-center justify-between bg-muted/30 rounded-xl p-3">
                  <div>
                    <span className="text-xs text-muted-foreground font-bold uppercase block">Status</span>
                    <span className="font-semibold">{detail.status}</span>
                  </div>
                  <button
                    onClick={toggleStatus}
                    disabled={detailBusy}
                    className="bg-secondary hover:bg-muted text-foreground text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40"
                  >
                    {detail.status === 'ACTIVE' ? 'Pause Source' : 'Reactivate Source'}
                  </button>
                </div>

                {detail.config && (
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground font-bold uppercase">Config</span>
                    <pre className="font-mono text-xs bg-muted/40 p-2 rounded overflow-x-auto">{JSON.stringify(detail.config, null, 2)}</pre>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground font-bold uppercase">Webhook Secret</span>
                    <button onClick={rotateSecret} disabled={detailBusy} className="bg-secondary hover:bg-muted text-foreground text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40 inline-flex items-center gap-1">
                      <RefreshCw className="size-3" /> Rotate
                    </button>
                  </div>
                  <span className="text-muted-foreground text-xs">{detail.has_webhook_secret ? 'Currently set (hidden).' : 'Not set.'}</span>
                  {revealedSecret && (
                    <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded-xl p-3 flex items-center justify-between gap-2">
                      <code className="font-mono text-xs break-all">{revealedSecret}</code>
                      <button onClick={() => navigator.clipboard.writeText(revealedSecret)} className="border-none bg-transparent cursor-pointer text-amber-700 dark:text-amber-400 shrink-0">
                        <Copy className="size-4" />
                      </button>
                    </div>
                  )}
                  {revealedSecret && <p className="text-xs text-amber-600 dark:text-amber-400">Shown once — copy it now, it can't be retrieved again.</p>}
                </div>

                <div className="space-y-2">
                  <span className="text-xs text-muted-foreground font-bold uppercase">API Keys</span>
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="text-muted-foreground uppercase">
                        <th className="py-1.5 pr-2">Prefix</th>
                        <th className="py-1.5 pr-2">Abilities</th>
                        <th className="py-1.5 pr-2">Expires</th>
                        <th className="py-1.5 pr-2">Revoked</th>
                        <th className="py-1.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {detail.api_keys.length === 0 ? (
                        <tr><td colSpan={5} className="py-3 text-muted-foreground">No API keys issued.</td></tr>
                      ) : detail.api_keys.map(k => (
                        <tr key={k.uuid}>
                          <td className="py-2 pr-2 font-mono">{k.key_prefix}</td>
                          <td className="py-2 pr-2 font-mono">{k.abilities.join(', ')}</td>
                          <td className="py-2 pr-2">{formatDateTime(k.expires_at)}</td>
                          <td className="py-2 pr-2">{k.revoked_at ? formatDateTime(k.revoked_at) : '—'}</td>
                          <td className="py-2">
                            {!k.revoked_at && (
                              <button onClick={() => revokeKey(k.uuid)} disabled={detailBusy} className="text-rose-600 dark:text-rose-400 border-none bg-transparent cursor-pointer disabled:opacity-40 font-semibold">
                                Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {revealedKey && (
                    <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded-xl p-3 flex items-center justify-between gap-2">
                      <code className="font-mono text-xs break-all">{revealedKey}</code>
                      <button onClick={() => navigator.clipboard.writeText(revealedKey)} className="border-none bg-transparent cursor-pointer text-amber-700 dark:text-amber-400 shrink-0">
                        <Copy className="size-4" />
                      </button>
                    </div>
                  )}
                  {revealedKey && <p className="text-xs text-amber-600 dark:text-amber-400">Shown once — copy it now, it can't be retrieved again.</p>}

                  <form onSubmit={issueKey} className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      type="text"
                      placeholder="Abilities, comma-separated (e.g. campaigns.ingest)"
                      value={issueAbilities}
                      onChange={(e) => setIssueAbilities(e.target.value)}
                      className="flex-1 border-none p-2 rounded-lg text-xs bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                    />
                    <input
                      type="datetime-local"
                      value={issueExpiresAt}
                      onChange={(e) => setIssueExpiresAt(e.target.value)}
                      className="border-none p-2 rounded-lg text-xs bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                    />
                    <button type="submit" disabled={detailBusy || !issueAbilities.trim()} className="bg-primary hover:bg-primary/95 disabled:opacity-40 text-primary-foreground text-xs font-bold px-3 py-2 rounded-lg transition-all cursor-pointer whitespace-nowrap">
                      Issue Key
                    </button>
                  </form>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Webhooks
// ============================================================

const WEBHOOK_STATUSES = ['ALL', 'RECEIVED', 'PROCESSED', 'FAILED', 'IGNORED'] as const;

function WebhooksTab() {
  const [source, setSource] = useState('');
  const [status, setStatus] = useState<(typeof WEBHOOK_STATUSES)[number]>('ALL');
  const [page, setPage] = useState(1);
  const perPage = 20;

  const [items, setItems] = useState<WebhookListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyUuid, setBusyUuid] = useState<string | null>(null);
  const [rowNote, setRowNote] = useState<{ uuid: string; message: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await integrationApi.listWebhooks({
          source: source.trim() || undefined,
          status: status === 'ALL' ? undefined : status,
          page,
          per_page: perPage,
        });
        if (!cancelled) {
          setItems(result.data);
          setPageInfo(result.pageInfo);
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [source, status, page]);

  async function replay(uuid: string) {
    setBusyUuid(uuid);
    setRowNote(null);
    try {
      const result = await integrationApi.replayWebhook(uuid);
      setRowNote({ uuid, message: result.replayed ? 'Replay dispatched.' : (result.reason ?? 'Not replayed.') });
      setItems(prev => prev.map(w => w.uuid === uuid ? { ...w, status: result.replayed ? 'RECEIVED' : w.status } : w));
    } catch (err) {
      setRowNote({ uuid, message: errorMessage(err) });
    } finally {
      setBusyUuid(null);
    }
  }

  async function ignore(uuid: string) {
    setBusyUuid(uuid);
    setRowNote(null);
    try {
      await integrationApi.ignoreWebhook(uuid);
      setItems(prev => prev.map(w => w.uuid === uuid ? { ...w, status: 'IGNORED' } : w));
    } catch (err) {
      setRowNote({ uuid, message: errorMessage(err) });
    } finally {
      setBusyUuid(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
        <input
          type="text"
          placeholder="Filter by source code..."
          value={source}
          onChange={(e) => { setSource(e.target.value); setPage(1); }}
          className="flex-1 border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
        />
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value as typeof status); setPage(1); }}
          className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
        >
          {WEBHOOK_STATUSES.map(s => <option key={s} value={s}>{s === 'ALL' ? 'All Statuses' : s}</option>)}
        </select>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Source</th>
                <th className="p-4">Event Type</th>
                <th className="p-4">Signature</th>
                <th className="p-4">Status</th>
                <th className="p-4">Error</th>
                <th className="p-4">Received</th>
                <th className="p-4 text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans font-medium text-foreground">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">No webhooks found matching this filter.</td></tr>
              ) : (
                items.map(w => (
                  <Fragment key={w.uuid}>
                    <tr className="hover:bg-muted/10 transition-all">
                      <td className="p-4 font-mono text-xs">{w.source_code}</td>
                      <td className="p-4 font-mono text-xs text-muted-foreground">{w.event_type}</td>
                      <td className="p-4">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${w.signature_valid ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400'}`}>
                          {w.signature_valid ? 'Valid' : 'Invalid'}
                        </span>
                      </td>
                      <td className="p-4 text-muted-foreground">{w.status}</td>
                      <td className="p-4 text-rose-500 text-xs max-w-[16rem] truncate" title={w.error ?? undefined}>{w.error ?? '—'}</td>
                      <td className="p-4 text-muted-foreground">{formatDateTime(w.created_at)}</td>
                      <td className="p-4 text-right pr-6">
                        <div className="flex justify-end gap-1.5">
                          {w.status !== 'IGNORED' && (
                            <>
                              <button onClick={() => replay(w.uuid)} disabled={busyUuid === w.uuid} className="bg-secondary hover:bg-muted text-foreground text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40 inline-flex items-center gap-1">
                                <RefreshCw className="size-3" /> Replay
                              </button>
                              <button onClick={() => ignore(w.uuid)} disabled={busyUuid === w.uuid} className="bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40 inline-flex items-center gap-1">
                                <Ban className="size-3" /> Ignore
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                    {rowNote?.uuid === w.uuid && (
                      <tr><td colSpan={7} className="px-4 pb-3 text-xs text-muted-foreground italic">{rowNote.message}</td></tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl shadow-sm px-5 py-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> webhooks
          </span>
          <div className="flex gap-1.5">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all border-none cursor-pointer flex items-center gap-1">
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button disabled={page === pageInfo.lastPage} onClick={() => setPage(p => p + 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all border-none cursor-pointer flex items-center gap-1">
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Inbound Campaigns
// ============================================================

const CAMPAIGN_STATUSES = ['ALL', 'RECEIVED', 'MAPPED', 'FAILED', 'REJECTED'] as const;

function CampaignsTab() {
  const [source, setSource] = useState('');
  const [status, setStatus] = useState<(typeof CAMPAIGN_STATUSES)[number]>('ALL');
  const [page, setPage] = useState(1);
  const perPage = 20;

  const [items, setItems] = useState<CampaignListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyUuid, setBusyUuid] = useState<string | null>(null);
  const [rowNote, setRowNote] = useState<{ uuid: string; message: string } | null>(null);

  const [detailUuid, setDetailUuid] = useState<string | null>(null);
  const [detail, setDetail] = useState<CampaignDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [rejectUuid, setRejectUuid] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await integrationApi.listCampaigns({
          source: source.trim() || undefined,
          status: status === 'ALL' ? undefined : status,
          page,
          per_page: perPage,
        });
        if (!cancelled) {
          setItems(result.data);
          setPageInfo(result.pageInfo);
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [source, status, page]);

  async function openDetail(uuid: string) {
    setDetailUuid(uuid);
    setDetail(null);
    setDetailLoading(true);
    try {
      setDetail(await integrationApi.showCampaign(uuid));
    } finally {
      setDetailLoading(false);
    }
  }

  async function retry(uuid: string) {
    setBusyUuid(uuid);
    setRowNote(null);
    try {
      const result = await integrationApi.retryCampaign(uuid);
      setItems(prev => prev.map(c => c.uuid === uuid ? { ...c, status: result.status } : c));
    } catch (err) {
      setRowNote({ uuid, message: errorMessage(err) });
    } finally {
      setBusyUuid(null);
    }
  }

  async function submitReject(e: FormEvent) {
    e.preventDefault();
    if (!rejectUuid) return;
    setBusyUuid(rejectUuid);
    try {
      const result = await integrationApi.rejectCampaign(rejectUuid, rejectNote.trim() || undefined);
      setItems(prev => prev.map(c => c.uuid === rejectUuid ? { ...c, status: result.status } : c));
      setRejectUuid(null);
      setRejectNote('');
    } catch (err) {
      setRowNote({ uuid: rejectUuid, message: errorMessage(err) });
    } finally {
      setBusyUuid(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
        <input
          type="text"
          placeholder="Filter by source code..."
          value={source}
          onChange={(e) => { setSource(e.target.value); setPage(1); }}
          className="flex-1 border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
        />
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value as typeof status); setPage(1); }}
          className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
        >
          {CAMPAIGN_STATUSES.map(s => <option key={s} value={s}>{s === 'ALL' ? 'All Statuses' : s}</option>)}
        </select>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Source</th>
                <th className="p-4">External Ref</th>
                <th className="p-4">Status</th>
                <th className="p-4">Error</th>
                <th className="p-4">Received</th>
                <th className="p-4 text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans font-medium text-foreground">
              {loading ? (
                <tr><td colSpan={6} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">No inbound campaigns found matching this filter.</td></tr>
              ) : (
                items.map(c => (
                  <Fragment key={c.uuid}>
                    <tr className="hover:bg-muted/10 transition-all cursor-pointer" onClick={() => openDetail(c.uuid)}>
                      <td className="p-4 font-mono text-xs">{c.source ?? '—'}</td>
                      <td className="p-4 font-mono text-xs text-muted-foreground">{c.external_ref}</td>
                      <td className="p-4 text-muted-foreground">{c.status}</td>
                      <td className="p-4 text-rose-500 text-xs max-w-[16rem] truncate" title={c.error ?? undefined}>{c.error ?? '—'}</td>
                      <td className="p-4 text-muted-foreground">{formatDateTime(c.created_at)}</td>
                      <td className="p-4 text-right pr-6" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1.5">
                          {c.status === 'FAILED' && (
                            <button onClick={() => retry(c.uuid)} disabled={busyUuid === c.uuid} className="bg-secondary hover:bg-muted text-foreground text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40 inline-flex items-center gap-1">
                              <RefreshCw className="size-3" /> Retry
                            </button>
                          )}
                          {c.status !== 'MAPPED' && c.status !== 'REJECTED' && (
                            <button onClick={() => { setRejectUuid(c.uuid); setRejectNote(''); }} disabled={busyUuid === c.uuid} className="bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40 inline-flex items-center gap-1">
                              <Ban className="size-3" /> Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {rowNote?.uuid === c.uuid && (
                      <tr><td colSpan={6} className="px-4 pb-3 text-xs text-rose-500 font-semibold">{rowNote.message}</td></tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl shadow-sm px-5 py-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> campaigns
          </span>
          <div className="flex gap-1.5">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all border-none cursor-pointer flex items-center gap-1">
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button disabled={page === pageInfo.lastPage} onClick={() => setPage(p => p + 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all border-none cursor-pointer flex items-center gap-1">
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Campaign detail modal */}
      {detailUuid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setDetailUuid(null)} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-xl p-6 relative z-10 mx-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-base font-heading font-semibold text-foreground">Campaign {detail?.external_ref}</h3>
              <button onClick={() => setDetailUuid(null)} className="text-muted-foreground hover:text-foreground border-none bg-transparent cursor-pointer">
                <X className="size-5" />
              </button>
            </div>
            {detailLoading ? (
              <div className="text-center py-8"><Loader2 className="size-5 animate-spin text-primary inline" /></div>
            ) : detail ? (
              <div className="space-y-3 font-sans text-sm">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div><span className="text-muted-foreground font-bold uppercase block">Status</span>{detail.status}</div>
                  <div><span className="text-muted-foreground font-bold uppercase block">Source</span>{detail.source ?? '—'}</div>
                  <div><span className="text-muted-foreground font-bold uppercase block">Task</span>{detail.task_uuid ?? '—'}</div>
                  <div><span className="text-muted-foreground font-bold uppercase block">Processed</span>{formatDateTime(detail.processed_at)}</div>
                </div>
                {detail.error && <div className="text-rose-500 text-xs"><span className="font-bold uppercase block text-muted-foreground">Error</span>{detail.error}</div>}
                {detail.rejection_note && <div className="text-xs"><span className="font-bold uppercase block text-muted-foreground">Rejection Note</span>{detail.rejection_note}</div>}
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground font-bold uppercase">Payload</span>
                  <pre className="font-mono text-xs bg-muted/40 p-2 rounded overflow-x-auto">{JSON.stringify(detail.payload, null, 2)}</pre>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Reject modal */}
      {rejectUuid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setRejectUuid(null)} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground mb-2">Reject Campaign</h3>
            <p className="text-sm text-muted-foreground mb-4">This is terminal — a rejected campaign cannot be retried.</p>
            <form onSubmit={submitReject} className="space-y-4 font-sans text-sm">
              <textarea
                placeholder="Note (optional)..."
                rows={3}
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                className="w-full border-none p-3 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
              />
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setRejectUuid(null)} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">Cancel</button>
                <button type="submit" disabled={busyUuid === rejectUuid} className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5">
                  {busyUuid === rejectUuid && <Loader2 className="size-3.5 animate-spin" />} Confirm Reject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
