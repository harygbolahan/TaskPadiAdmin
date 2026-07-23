import React, { useEffect, useState } from 'react';
import {
  Zap,
  Plus,
  Send,
  Loader2
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { broadcastsApi, type Broadcast, type BroadcastChannel } from '../lib/api/broadcasts';
import { ApiError } from '../lib/apiClient';

interface AnnouncementsManagerProps {
  onAddAuditLog: (log: AuditLog) => void;
}

const CHANNEL_OPTIONS: { value: BroadcastChannel; label: string }[] = [
  { value: 'IN_APP', label: 'In-app' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'PUSH', label: 'Push (no provider configured yet)' },
];

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

const statusBadgeClasses = (status: Broadcast['status']) =>
  status === 'SENT' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20' :
  status === 'SENDING' ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/20' :
  status === 'SCHEDULED' ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/20' :
  status === 'FAILED' ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/20' :
  'bg-muted text-muted-foreground';

export default function AnnouncementsManager({ onAddAuditLog }: AnnouncementsManagerProps) {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [testSendingUuid, setTestSendingUuid] = useState<string | null>(null);

  const [titleText, setTitleText] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [channels, setChannels] = useState<BroadcastChannel[]>(['IN_APP']);
  const [sendNow, setSendNow] = useState(true);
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
    async function load() {
      setLoading(true);
      try {
        const result = await broadcastsApi.list();
        setBroadcasts(result.data);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  const toggleChannel = (channel: BroadcastChannel) => {
    setChannels((prev) => (prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel]));
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorError('');

    if (!titleText.trim()) { setCreatorError('Announcement title is required'); return; }
    if (!bodyText.trim()) { setCreatorError('Announcement message text is required'); return; }
    if (channels.length === 0) { setCreatorError('Select at least one delivery channel'); return; }

    setCreatorSaving(true);
    try {
      await broadcastsApi.compose({
        title: titleText.trim(),
        body: bodyText.trim(),
        channels,
        send_now: sendNow,
      });

      loadBroadcasts();
      setIsCreatorOpen(false);
      setTitleText('');
      setBodyText('');
      setChannels(['IN_APP']);
      setSendNow(true);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Broadcast Announcement',
        details: `Composed broadcast "${titleText.trim()}" (channels: ${channels.join(', ')}${sendNow ? ', sent immediately' : ', saved as draft'})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setCreatorError(errorMessage(err));
    } finally {
      setCreatorSaving(false);
    }
  };

  const handleTestSend = async (broadcast: Broadcast) => {
    setTestSendingUuid(broadcast.uuid);
    try {
      const result = await broadcastsApi.testSend(broadcast.uuid);
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Test-send Announcement',
        details: `Sent a test copy of broadcast "${broadcast.title}" to ${result.sent_to}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setTestSendingUuid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Broadcast Announcements</h1>
          <p className="text-sm text-muted-foreground">Compose and dispatch platform-wide broadcasts to all active workers.</p>
        </div>
        <button
          onClick={() => setIsCreatorOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="size-4" />
          Compose Broadcast
        </button>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      <div className="bg-card rounded-2xl shadow-sm overflow-hidden max-w-4xl">
        <div className="p-4 bg-muted/20">
          <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Recent Broadcasts</h3>
        </div>
        <div className="divide-y divide-border text-sm">
          {loading ? (
            <div className="p-8 flex justify-center"><Loader2 className="size-5 animate-spin text-primary" /></div>
          ) : broadcasts.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No broadcasts dispatched yet.</div>
          ) : (
            broadcasts.map(b => (
              <div key={b.uuid} className="p-4 flex items-center justify-between hover:bg-muted/10 transition-all gap-4 font-sans">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${statusBadgeClasses(b.status)}`}>
                      {b.status}
                    </span>
                    <span className="text-sm text-muted-foreground font-mono">
                      {b.created_at ? new Date(b.created_at).toLocaleString() : ''}
                    </span>
                    {b.created_by && <span className="text-sm text-muted-foreground">by {b.created_by}</span>}
                  </div>
                  <p className="font-medium text-foreground leading-relaxed">{b.title}</p>
                  <p className="text-xs text-muted-foreground">
                    Channels: {b.channels.join(', ')} • Recipients: {b.recipient_count} • Delivered: {b.delivered_count}
                    {b.failed_count > 0 && ` • Failed: ${b.failed_count}`}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={() => void handleTestSend(b)}
                    disabled={testSendingUuid === b.uuid}
                    className="text-sm font-bold px-2.5 py-1.5 rounded-xl border border-primary/20 bg-primary/5 text-primary hover:bg-primary/10 transition-all cursor-pointer flex items-center gap-1.5"
                    title="Send a test copy to yourself"
                  >
                    {testSendingUuid === b.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                    Test send
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Creator modal */}
      {isCreatorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsCreatorOpen(false)} />

          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <Zap className="size-5 text-primary fill-primary" />
              Compose Broadcast
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              This dispatches a real broadcast to all active workers over the selected channels.
            </p>

            <form onSubmit={(e) => void handleCreateAnnouncement(e)} className="space-y-4 font-sans text-sm">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Title</label>
                <input
                  type="text"
                  placeholder="e.g. Scheduled maintenance tonight"
                  required
                  value={titleText}
                  onChange={(e) => setTitleText(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Message</label>
                <textarea
                  placeholder="e.g. Payments will be briefly unavailable from 3AM to 4AM WAT today."
                  rows={4}
                  required
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className="w-full border-none p-3 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase">Channels</label>
                <div className="flex flex-col gap-1.5">
                  {CHANNEL_OPTIONS.map((opt) => (
                    <label key={opt.value} className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={channels.includes(opt.value)}
                        onChange={() => toggleChannel(opt.value)}
                        className="size-4 rounded accent-primary cursor-pointer"
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendNow}
                  onChange={(e) => setSendNow(e.target.checked)}
                  className="size-4 rounded accent-primary cursor-pointer"
                />
                Send immediately (uncheck to save as a draft)
              </label>

              {creatorError && (
                <div className="text-sm text-rose-500 font-semibold">{creatorError}</div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatorOpen(false)}
                  className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatorSaving}
                  className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
                >
                  {creatorSaving && <Loader2 className="size-3.5 animate-spin" />}
                  {sendNow ? 'Send Broadcast' : 'Save Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
