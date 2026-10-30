import React, { useEffect, useState, useMemo } from 'react';
import {
  Zap,
  Plus,
  Send,
  Loader2,
  Bell,
  Mail,
  Smartphone,
  CheckCircle2,
  Clock,
  Search,
  X,
  LayoutGrid,
  List
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { broadcastsApi, type Broadcast, type BroadcastChannel } from '../lib/api/broadcasts';
import { ApiError } from '../lib/apiClient';

interface AnnouncementsManagerProps {
  onAddAuditLog: (log: AuditLog) => void;
}

const CHANNEL_OPTIONS: { value: BroadcastChannel; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'IN_APP', label: 'In-app Banner', icon: Bell },
  { value: 'EMAIL', label: 'Email Broadcast', icon: Mail },
  { value: 'PUSH', label: 'Push Notification', icon: Smartphone },
];

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function statusBadgeClasses(status: Broadcast['status']): string {
  switch (status) {
    case 'SENT':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50';
    case 'SENDING':
      return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200/50';
    case 'SCHEDULED':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50';
    case 'FAILED':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50';
    default:
      return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200/50';
  }
}

export default function AnnouncementsManager({ onAddAuditLog }: AnnouncementsManagerProps) {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<Broadcast['status'] | 'ALL'>('ALL');

  const [titleText, setTitleText] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [actionUrl, setActionUrl] = useState('');
  const [actionLabel, setActionLabel] = useState('');
  const [channels, setChannels] = useState<BroadcastChannel[]>(['IN_APP']);
  const [sendNow, setSendNow] = useState(true);
  const [isPopup, setIsPopup] = useState(false);
  const [dismissible, setDismissible] = useState(true);
  const [expiresAt, setExpiresAt] = useState('');
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [creatorError, setCreatorError] = useState('');
  const [creatorSaving, setCreatorSaving] = useState(false);

  const loadBroadcasts = () => {
    setLoading(true);
    broadcastsApi
      .list()
      .then((result) => setBroadcasts(result.data))
      .catch((err: unknown) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBroadcasts();
  }, []);

  const toggleChannel = (channel: BroadcastChannel) => {
    setChannels((prev) => (prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel]));
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorError('');

    if (!titleText.trim()) return setCreatorError('Announcement title is required');
    if (!bodyText.trim()) return setCreatorError('Announcement message text is required');
    if (channels.length === 0) return setCreatorError('Select at least one delivery channel');

    const trimmedUrl = actionUrl.trim();
    if (trimmedUrl && !/^https?:\/\/\S+$/i.test(trimmedUrl)) {
      return setCreatorError('Link must be a full URL starting with http:// or https://');
    }

    setCreatorSaving(true);
    try {
      await broadcastsApi.compose({
        title: titleText.trim(),
        body: bodyText.trim(),
        ...(trimmedUrl ? { action_url: trimmedUrl } : {}),
        ...(trimmedUrl && actionLabel.trim() ? { action_label: actionLabel.trim() } : {}),
        channels,
        send_now: sendNow,
        is_popup: isPopup,
        ...(isPopup ? { dismissible } : {}),
        ...(isPopup && expiresAt ? { expires_at: new Date(expiresAt).toISOString() } : {}),
      });

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Broadcast Announcement',
        details: `Composed announcement "${titleText.trim()}" across [${channels.join(', ')}]${isPopup ? ' as a pop-up' : ''}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });

      loadBroadcasts();
      setIsCreatorOpen(false);
      setTitleText('');
      setBodyText('');
      setActionUrl('');
      setActionLabel('');
      setChannels(['IN_APP']);
      setSendNow(true);
      setIsPopup(false);
      setDismissible(true);
      setExpiresAt('');
    } catch (err) {
      setCreatorError(errorMessage(err));
    } finally {
      setCreatorSaving(false);
    }
  };

  const filteredBroadcasts = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return broadcasts.filter((b) => {
      const matchesSearch = b.title.toLowerCase().includes(term) || (b.body && b.body.toLowerCase().includes(term));
      const matchesStatus = statusFilter === 'ALL' || b.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [broadcasts, searchTerm, statusFilter]);

  // Metrics
  const metrics = useMemo(() => {
    const total = broadcasts.length;
    const sent = broadcasts.filter((b) => b.status === 'SENT').length;
    const scheduled = broadcasts.filter((b) => b.status === 'SCHEDULED' || b.status === 'SENDING').length;
    const inAppCount = broadcasts.filter((b) => b.channels.includes('IN_APP')).length;
    return { total, sent, scheduled, inAppCount };
  }, [broadcasts]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Announcements & System Banners
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <Zap className="size-3 text-primary" /> {metrics.total} Broadcasts
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Compose platform bulletins, broadcast alerts to earner mobile/web apps, and track delivery logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setIsCreatorOpen(true)}
            className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
          >
            <Plus className="size-4" />
            New Broadcast
          </button>

          {/* View Switcher */}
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

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Sent Bulletins</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.sent}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Scheduled</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.scheduled}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Bell className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">In-App Banners</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.inAppCount}</span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Send className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Broadcasts</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              {metrics.total}
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search announcements by title or message body..."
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
            {(['ALL', 'SENT', 'SENDING', 'SCHEDULED', 'FAILED'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-2 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === st ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {st === 'ALL' ? 'All Statuses' : st}
              </button>
            ))}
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
          <span className="text-sm font-medium text-muted-foreground">Fetching broadcast history...</span>
        </div>
      ) : viewMode === 'cards' ? (
        /* Cards View */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredBroadcasts.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-card rounded-2xl border border-border/40 shadow-sm space-y-3">
                <Zap className="size-10 text-muted-foreground/40 mx-auto" />
                <div className="text-base font-semibold text-foreground">No announcements found</div>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try adjusting search keywords or selecting a different status filter.
                </p>
              </div>
            ) : (
              filteredBroadcasts.map((b) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  key={b.uuid}
                  className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden border border-border/40 p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-primary uppercase tracking-wider block font-mono">
                          Broadcast #{b.uuid.slice(0, 8)}
                        </span>
                        <h3 className="font-heading font-bold text-base text-foreground leading-snug hover:text-primary transition-colors line-clamp-1 mt-0.5">
                          {b.title}
                        </h3>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(b.status)}`}>
                          {b.status}
                        </span>
                        {b.is_popup && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400 border border-violet-200/50">
                            Popup
                          </span>
                        )}
                      </div>
                    </div>

                    {b.body && <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">{b.body}</p>}

                    <div className="bg-muted/20 p-3 rounded-xl space-y-1.5 text-xs font-mono">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Channels</span>
                        <div className="flex gap-1">
                          {b.channels.map((c) => (
                            <span key={c} className="bg-card text-foreground px-1.5 py-0.5 rounded text-[10px] font-bold border border-border/30">
                              {c}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Sent At</span>
                        <span className="font-bold text-foreground">
                          {b.sent_at ? new Date(b.sent_at).toLocaleString() : 'Not sent'}
                        </span>
                      </div>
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
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Broadcast ID</th>
                  <th className="p-4">Title</th>
                  <th className="p-4">Delivery Channels</th>
                  <th className="p-4 text-center">Sent Timestamp</th>
                  <th className="p-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredBroadcasts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-12 text-center text-muted-foreground">
                      No announcements found matching current filters.
                    </td>
                  </tr>
                ) : (
                  filteredBroadcasts.map((b) => (
                    <tr key={b.uuid} className="hover:bg-muted/30 transition-all">
                      <td className="p-4 font-mono font-bold text-muted-foreground">#{b.uuid.slice(0, 8)}</td>
                      <td className="p-4 font-bold text-foreground max-w-xs truncate">{b.title}</td>
                      <td className="p-4">
                        <div className="flex gap-1">
                          {b.channels.map((c) => (
                            <span key={c} className="bg-muted text-foreground px-2 py-0.5 rounded text-[10px] font-bold font-mono">
                              {c}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-4 text-center font-mono text-muted-foreground">
                        {b.sent_at ? new Date(b.sent_at).toLocaleString() : 'Not sent'}
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(b.status)}`}>
                            {b.status}
                          </span>
                          {b.is_popup && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400 border border-violet-200/50">
                              Popup
                            </span>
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
      )}

      {/* Creation Modal */}
      <AnimatePresence>
        {isCreatorOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setIsCreatorOpen(false)}
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-xl w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">Compose System Broadcast</h3>
                <button onClick={() => setIsCreatorOpen(false)} className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleCreateAnnouncement} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Announcement Title</label>
                  <input
                    type="text"
                    placeholder="e.g. Scheduled System Maintenance Alert"
                    value={titleText}
                    onChange={(e) => setTitleText(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Message Body</label>
                  <textarea
                    rows={4}
                    placeholder="Enter operational text bulletin..."
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                    className="w-full p-3 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Link URL (optional)</label>
                    <input
                      type="url"
                      placeholder="https://t.me/yourchannel"
                      value={actionUrl}
                      onChange={(e) => setActionUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Button Text</label>
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="Open link"
                      value={actionLabel}
                      onChange={(e) => setActionLabel(e.target.value)}
                      disabled={!actionUrl.trim()}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none disabled:opacity-50"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-2">Delivery Channels</label>
                  <div className="flex flex-wrap gap-2">
                    {CHANNEL_OPTIONS.map((c) => {
                      const isSelected = channels.includes(c.value);
                      const IconComp = c.icon;
                      return (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => toggleChannel(c.value)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                            isSelected
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-muted/40 text-muted-foreground border-border/40 hover:text-foreground'
                          }`}
                        >
                          <IconComp className="size-3.5" />
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-muted-foreground pt-1">
                  <input
                    type="checkbox"
                    checked={sendNow}
                    onChange={(e) => setSendNow(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-primary size-4"
                  />
                  <span>Dispatch immediately upon saving</span>
                </label>

                <div className="rounded-xl border border-border/40 bg-muted/20 p-3.5 space-y-3">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-foreground">
                    <input
                      type="checkbox"
                      checked={isPopup}
                      onChange={(e) => setIsPopup(e.target.checked)}
                      className="rounded border-border text-primary focus:ring-primary size-4"
                    />
                    <span>Show as a real pop-up modal</span>
                  </label>
                  <p className="text-[11px] text-muted-foreground pl-6 -mt-2">
                    A display style, separate from delivery channels above — appears as a blocking overlay
                    in the worker app instead of (or alongside) the notification inbox.
                  </p>

                  {isPopup && (
                    <div className="pl-6 space-y-3">
                      <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={dismissible}
                          onChange={(e) => setDismissible(e.target.checked)}
                          className="rounded border-border text-primary focus:ring-primary size-4"
                        />
                        <span>Dismissible (worker can close it)</span>
                      </label>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">
                          Expires At (optional)
                        </label>
                        <input
                          type="datetime-local"
                          value={expiresAt}
                          onChange={(e) => setExpiresAt(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {creatorError && <div className="text-xs font-bold text-rose-500">{creatorError}</div>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreatorOpen(false);
                      setCreatorError('');
                    }}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatorSaving}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {creatorSaving ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                    Publish Broadcast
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
