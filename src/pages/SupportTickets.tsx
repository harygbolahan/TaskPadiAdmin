import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  MessageSquare,
  Search,
  X,
  Check,
  Sparkles,
  User as UserIcon,
  Headset,
  Paperclip,
  Send,
  Loader2,
  UserCheck,
  LogOut,
  ImageOff,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { supportApi, type AdminSupportTicket, type AdminSupportMessage, type SupportUploadTicket } from '@/lib/api/support';
import { getEcho } from '@/lib/echoClient';
import { ApiError } from '@/lib/apiClient';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

type TabKey = 'BOT' | 'AWAITING_HUMAN' | 'CLAIMED_BY_ME' | 'HUMAN' | 'RESOLVED';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'AWAITING_HUMAN', label: 'Needs Human' },
  { key: 'CLAIMED_BY_ME', label: 'Claimed by Me' },
  { key: 'HUMAN', label: 'All Claimed' },
  { key: 'BOT', label: 'Bot Handling' },
  { key: 'RESOLVED', label: 'Resolved' },
];

function tabParams(tab: TabKey): { mode?: string; status?: string; claimed_by?: 'me' } {
  switch (tab) {
    case 'BOT':
      return { mode: 'BOT' };
    case 'AWAITING_HUMAN':
      return { mode: 'AWAITING_HUMAN' };
    case 'CLAIMED_BY_ME':
      return { mode: 'HUMAN', claimed_by: 'me' };
    case 'HUMAN':
      return { mode: 'HUMAN' };
    case 'RESOLVED':
      return { status: 'RESOLVED' };
  }
}

function formatTime(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

function AttachmentImage({ ticketUuid, message }: { ticketUuid: string; message: AdminSupportMessage }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;

    supportApi
      .fetchAttachmentBlobUrl(ticketUuid, message.uuid)
      .then((url) => {
        if (cancelled) return;
        objectUrl = url;
        setSrc(url);
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [ticketUuid, message.uuid]);

  if (failed) {
    return (
      <div className="flex h-20 w-28 items-center justify-center rounded-xl border border-border/50 bg-muted/40 text-muted-foreground">
        <ImageOff className="size-4" />
      </div>
    );
  }
  if (!src) {
    return (
      <div className="flex h-20 w-28 items-center justify-center rounded-xl border border-border/50 bg-muted/40">
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
      </div>
    );
  }
  return (
    <a href={src} target="_blank" rel="noreferrer">
      <img src={src} alt="Attachment" className="max-h-48 max-w-56 rounded-xl border border-border/50 object-cover" />
    </a>
  );
}

function MessageBubble({ ticketUuid, message }: { ticketUuid: string; message: AdminSupportMessage }) {
  const isAdmin = message.sender_type === 'ADMIN';
  const isBot = message.sender_type === 'BOT';
  const label = isBot ? 'Taskpadi Assistant' : isAdmin ? (message.sender_name ?? 'You') : (message.sender_name ?? 'Worker');
  const Icon = isBot ? Sparkles : isAdmin ? Headset : UserIcon;

  return (
    <div className={`flex w-full gap-2.5 ${isAdmin ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`flex size-7 shrink-0 items-center justify-center rounded-full border ${
          isBot
            ? 'border-violet-500/20 bg-violet-500/10 text-violet-600 dark:text-violet-400'
            : isAdmin
              ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'border-primary/20 bg-primary/10 text-primary'
        }`}
      >
        <Icon className="size-3.5" />
      </div>
      <div className={`flex max-w-[75%] flex-col gap-1 ${isAdmin ? 'items-end' : 'items-start'}`}>
        <div className="flex items-center gap-1.5 px-1">
          <span className="text-[10px] font-bold text-muted-foreground">{label}</span>
          <span className="text-[10px] text-muted-foreground/70">{formatTime(message.created_at)}</span>
        </div>
        {message.body && (
          <div
            className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
              isAdmin
                ? 'rounded-tr-sm bg-primary text-primary-foreground'
                : isBot
                  ? 'rounded-tl-sm border border-violet-500/20 bg-violet-500/5 text-foreground'
                  : 'rounded-tl-sm border border-border/50 bg-muted/50 text-foreground'
            }`}
          >
            {message.body}
          </div>
        )}
        {message.has_attachment && <AttachmentImage ticketUuid={ticketUuid} message={message} />}
      </div>
    </div>
  );
}

function TicketDetailModal({
  ticket,
  onClose,
  onChanged,
}: {
  ticket: AdminSupportTicket;
  onClose: () => void;
  onChanged: (updated: AdminSupportTicket) => void;
}) {
  const [messages, setMessages] = useState<AdminSupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(() => {
    supportApi
      .listMessages(ticket.uuid)
      .then((data) => setMessages(data))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [ticket.uuid]);

  useEffect(() => {
    const id = window.setTimeout(loadMessages, 0);
    supportApi.markRead(ticket.uuid).catch(() => {});
    return () => window.clearTimeout(id);
  }, [loadMessages, ticket.uuid]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleAction(action: 'claim' | 'release' | 'resolve') {
    setBusy(true);
    setError('');
    try {
      const updated =
        action === 'claim'
          ? await supportApi.claimTicket(ticket.uuid)
          : action === 'release'
            ? await supportApi.releaseTicket(ticket.uuid)
            : await supportApi.resolveTicket(ticket.uuid);
      onChanged(updated);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || sending) return;
    setSending(true);
    const text = body.trim();
    setBody('');
    try {
      await supportApi.reply(ticket.uuid, { body: text });
      loadMessages();
    } catch (err) {
      setError(errorMessage(err));
      setBody(text);
    } finally {
      setSending(false);
    }
  }

  async function handleAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const uploadTicket: SupportUploadTicket = await supportApi.requestUploadUrl();
      await supportApi.uploadAttachment(uploadTicket, file);
      await supportApi.reply(ticket.uuid, { attachment_key: uploadTicket.key });
      loadMessages();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  const canRelease = ticket.mode !== 'BOT' && ticket.claimed_by !== null;

  return (
    <div className="fixed inset-0 z-90 flex items-center justify-center p-4 font-sans">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative z-10 flex h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground">
              <span className="font-mono">{ticket.worker.name}</span>
              <span>•</span>
              <span className="rounded-full bg-muted px-2 py-0.5 font-bold">{ticket.category}</span>
            </div>
            <h3 className="mt-0.5 truncate font-heading text-base font-bold text-foreground">{ticket.subject}</h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Mode: <span className="font-bold text-foreground">{ticket.mode}</span> · Status:{' '}
              <span className="font-bold text-foreground">{ticket.status}</span>
              {ticket.claimed_by && <> · Claimed by {ticket.claimed_by.name}</>}
            </p>
          </div>
          <button onClick={onClose} className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {loading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="size-6 animate-spin text-primary" />
            </div>
          ) : messages.length === 0 ? (
            <p className="p-8 text-center text-xs text-muted-foreground">No messages yet.</p>
          ) : (
            messages.map((m) => <MessageBubble key={m.uuid} ticketUuid={ticket.uuid} message={m} />)
          )}
          <div ref={bottomRef} />
        </div>

        {error && <div className="mx-4 mb-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">{error}</div>}

        <div className="border-t border-border p-3">
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            {ticket.status !== 'RESOLVED' && (
              <>
                <button
                  onClick={() => void handleAction('claim')}
                  disabled={busy}
                  className="flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shadow-xs transition-all hover:bg-primary/90 disabled:opacity-50"
                >
                  <UserCheck className="size-3.5" /> Claim
                </button>
                {canRelease && (
                  <button
                    onClick={() => void handleAction('release')}
                    disabled={busy}
                    className="flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 text-xs font-bold text-foreground transition-all hover:bg-muted/70 disabled:opacity-50"
                  >
                    <LogOut className="size-3.5" /> Release to queue
                  </button>
                )}
                <button
                  onClick={() => void handleAction('resolve')}
                  disabled={busy}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-600 transition-all hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-400"
                >
                  <Check className="size-3.5" /> Resolve
                </button>
              </>
            )}
          </div>

          <form onSubmit={(e) => void handleSend(e)} className="flex items-end gap-2">
            <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void handleAttach(e)} />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/40 text-muted-foreground transition-all hover:bg-muted disabled:opacity-50"
            >
              {uploading ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
            </button>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Type a reply..."
              rows={1}
              maxLength={2000}
              className="max-h-28 min-h-9 flex-1 resize-none rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend(e);
                }
              }}
            />
            <button
              type="submit"
              disabled={sending || !body.trim()}
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs transition-all hover:bg-primary/90 disabled:opacity-50"
            >
              {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}

export default function SupportTickets() {
  const [tab, setTab] = useState<TabKey>('AWAITING_HUMAN');
  const [tickets, setTickets] = useState<AdminSupportTicket[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<AdminSupportTicket | null>(null);

  const loadTickets = useCallback((currentTab: TabKey) => {
    setLoading(true);
    supportApi
      .listTickets({ ...tabParams(currentTab), per_page: 50 })
      .then(({ data, pageInfo }) => {
        setTickets(data);
        setTotal(pageInfo?.total ?? data.length);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => loadTickets(tab), 0);
    return () => window.clearTimeout(id);
  }, [tab, loadTickets]);

  // Fallback poll, same interval as the pendingWithdrawalsCount pattern.
  useEffect(() => {
    const interval = window.setInterval(() => loadTickets(tab), 60_000);
    return () => window.clearInterval(interval);
  }, [tab, loadTickets]);

  // Live refetch on any support message, plus keep the open detail modal
  // in sync by re-reading it from the freshly loaded list.
  useEffect(() => {
    const echo = getEcho();
    if (!echo) return;
    const channel = echo.private('admin.dashboard');
    const handler = () => loadTickets(tab);
    channel.listen('.support.message.posted', handler);
    return () => {
      channel.stopListening('.support.message.posted', handler);
    };
  }, [tab, loadTickets]);

  const filteredTickets = useMemo(() => {
    const term = searchTerm.toLowerCase();
    if (!term) return tickets;
    return tickets.filter(
      (t) =>
        t.worker.name.toLowerCase().includes(term) ||
        t.subject.toLowerCase().includes(term) ||
        t.uuid.toLowerCase().includes(term)
    );
  }, [tickets, searchTerm]);

  function handleTicketChanged(updated: AdminSupportTicket) {
    setTickets((prev) => prev.map((t) => (t.uuid === updated.uuid ? updated : t)));
    setSelectedTicket(updated);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12 font-sans">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Worker Support Inbox</h1>
            <span className="flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
              <MessageSquare className="size-3 text-primary" /> {total}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Shared queue with an AI first-responder bot. Claim a ticket to take over, reply, and resolve.
          </p>
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-border/40 bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute top-3 left-3.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by worker name, subject, or ticket ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border-none bg-muted/40 py-2.5 pr-9 pl-10 text-sm text-foreground focus:ring-2 focus:ring-primary/45 focus:outline-none"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="absolute top-2.5 right-3 rounded-md p-0.5 text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-muted/40 p-1 text-xs font-semibold sm:text-sm">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`rounded-lg px-3.5 py-2 whitespace-nowrap transition-all ${
                  tab === t.key ? 'bg-card font-bold text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <div className="rounded-xl bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">{error}</div>}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      ) : (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTickets.length === 0 ? (
              <div className="col-span-full space-y-3 rounded-2xl border border-border/40 bg-card py-20 text-center shadow-sm">
                <MessageSquare className="mx-auto size-10 text-muted-foreground/40" />
                <div className="text-base font-semibold text-foreground">No tickets in this view</div>
                <p className="mx-auto max-w-sm text-xs text-muted-foreground">Try a different tab or clear your search.</p>
              </div>
            ) : (
              filteredTickets.map((t) => (
                <motion.button
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  key={t.uuid}
                  onClick={() => setSelectedTicket(t)}
                  className="flex cursor-pointer flex-col justify-between space-y-3 rounded-2xl border border-border/40 bg-card p-5 text-left shadow-sm transition-all hover:shadow-md"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="line-clamp-1 font-heading text-sm font-bold text-foreground">{t.subject}</h3>
                      {t.unread_count > 0 && (
                        <span className="shrink-0 rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          {t.unread_count}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          t.mode === 'BOT'
                            ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400'
                            : t.mode === 'AWAITING_HUMAN'
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {t.mode.replace('_', ' ')}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] font-bold">{t.category}</span>
                    </div>
                    <div className="rounded-xl bg-muted/20 p-3 text-xs font-mono">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Worker</span>
                        <span className="max-w-40 truncate font-bold text-foreground">{t.worker.name}</span>
                      </div>
                      {t.claimed_by && (
                        <div className="mt-1 flex justify-between">
                          <span className="text-muted-foreground">Claimed by</span>
                          <span className="max-w-40 truncate font-bold text-primary">{t.claimed_by.name}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-border/30 pt-3">
                    <span className="font-mono text-[10px] text-muted-foreground">{formatTime(t.last_message_at)}</span>
                    <span className="text-xs font-bold text-primary">View thread →</span>
                  </div>
                </motion.button>
              ))
            )}
          </motion.div>
        </AnimatePresence>
      )}

      {selectedTicket && (
        <TicketDetailModal ticket={selectedTicket} onClose={() => setSelectedTicket(null)} onChanged={handleTicketChanged} />
      )}
    </div>
  );
}
