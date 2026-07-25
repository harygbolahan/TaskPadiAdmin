import { useEffect, useState } from 'react';
import {
  Search,
  Clock,
  ArrowDownRight,
  TrendingUp,
  User,
  Zap,
  Award,
  Trophy,
  Loader2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { ApiError } from '../lib/apiClient';
import { workerActivityApi, type WorkerActivityEvent, type PageInfo } from '../lib/api/workerActivity';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function formatKobo(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'All event types' },
  { value: 'level_up', label: 'Level Up' },
  { value: 'xp_granted', label: 'XP Granted' },
  { value: 'badge_unlocked', label: 'Badge Unlocked' },
  { value: 'milestone_reached', label: 'Milestone Reached' },
  { value: 'withdrawal_requested', label: 'Withdrawal Requested' },
  { value: 'joined_platform', label: 'Joined Platform' },
];

function typeLabel(type: string): string {
  return TYPE_OPTIONS.find(o => o.value === type)?.label ?? type;
}

function typeIcon(type: string) {
  switch (type) {
    case 'level_up':
      return <TrendingUp className="size-4 text-emerald-500" />;
    case 'xp_granted':
      return <Zap className="size-4 text-primary" />;
    case 'badge_unlocked':
      return <Award className="size-4 text-amber-500" />;
    case 'milestone_reached':
      return <Trophy className="size-4 text-amber-500" />;
    case 'withdrawal_requested':
      return <ArrowDownRight className="size-4 text-rose-500" />;
    case 'joined_platform':
      return <User className="size-4 text-blue-500" />;
    default:
      return <User className="size-4 text-muted-foreground" />;
  }
}

/**
 * Renders the real `payload` json for each event type into a readable
 * one-line sentence — there is no free-text "details" field on the backend
 * (unlike the old mock), so this derives the copy from the structured
 * payload each producer listener actually writes.
 */
function describeEvent(event: WorkerActivityEvent): string {
  const payload = event.payload ?? {};
  switch (event.type) {
    case 'level_up': {
      const oldLevel = payload.old_level as number | undefined;
      const newLevel = payload.new_level as number | undefined;
      return oldLevel !== undefined && newLevel !== undefined
        ? `Advanced from Level ${oldLevel} to Level ${newLevel}.`
        : 'Leveled up.';
    }
    case 'xp_granted': {
      const xp = payload.xp as number | undefined;
      return xp !== undefined ? `Granted ${xp} XP.` : 'Granted XP.';
    }
    case 'badge_unlocked': {
      const code = payload.achievement_code as string | undefined;
      return code ? `Earned the "${code}" achievement badge.` : 'Unlocked an achievement badge.';
    }
    case 'milestone_reached': {
      const rewardKobo = payload.reward_kobo as number | undefined;
      return rewardKobo !== undefined
        ? `Reached a milestone. Bonus ${formatKobo(rewardKobo)}.`
        : 'Reached a milestone.';
    }
    case 'withdrawal_requested': {
      const amountKobo = payload.amount_kobo as number | undefined;
      return amountKobo !== undefined
        ? `Initiated a cash payout request of ${formatKobo(amountKobo)}.`
        : 'Requested a withdrawal.';
    }
    case 'joined_platform': {
      const referralCode = payload.referral_code as string | null | undefined;
      return referralCode ? `Registered on the platform via referral code ${referralCode}.` : 'Registered on the platform.';
    }
    default:
      return 'Event recorded.';
  }
}

export default function ActivityLogs() {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 25;

  const [events, setEvents] = useState<WorkerActivityEvent[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await workerActivityApi.list({
          type: typeFilter || undefined,
          page,
          per_page: perPage,
        });
        if (!cancelled) {
          setEvents(result.data);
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
  }, [typeFilter, page]);

  // Search is a client-side filter over the currently fetched page only —
  // the backend has no free-text search endpoint, just the structured
  // `worker_uuid`/`type`/date filters, so this narrows what's already on
  // screen rather than issuing a new request per keystroke.
  const filteredEvents = events.filter(event => {
    const term = searchTerm.toLowerCase();
    if (!term) return true;
    return (
      (event.worker?.full_name ?? '').toLowerCase().includes(term) ||
      typeLabel(event.type).toLowerCase().includes(term) ||
      describeEvent(event).toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Activities Timeline</h1>
          <p className="text-sm text-muted-foreground">Monitor real worker events — level gains, achievement unlocks, milestone bonuses, withdrawal requests, and signups — written by the backend at the moment they happen.</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search this page by worker, event type, or details..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
            className="text-sm border-none rounded-xl px-3 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
          >
            {TYPE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      {/* Timeline Style Cards list */}
      <div className="bg-card rounded-2xl p-6 shadow-sm max-w-3xl space-y-6">
        <div className="relative border-l-2 border-border pl-6 space-y-6">

          {loading ? (
            <div className="text-sm text-muted-foreground text-center py-4"><Loader2 className="size-5 animate-spin text-primary inline" /></div>
          ) : filteredEvents.length === 0 ? (
            <div className="text-sm text-muted-foreground text-center py-4">No events found matching filters.</div>
          ) : (
            filteredEvents.map(event => (
              <div key={event.uuid} className="relative text-sm">

                {/* Timeline Icon Badge */}
                <div className="absolute -left-[35px] top-0 bg-card border-none p-1.5 rounded-full shadow-sm">
                  {typeIcon(event.type)}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground">{event.worker?.full_name ?? 'Unknown worker'}</span>
                    <span className="text-sm text-muted-foreground font-mono flex items-center gap-0.5 ml-auto">
                      <Clock className="size-3" />
                      {event.created_at ? new Date(event.created_at).toLocaleString() : '—'}
                    </span>
                  </div>

                  <div className="bg-muted/15 rounded-2xl p-3 space-y-1">
                    <span className="font-semibold text-foreground block">{typeLabel(event.type)}</span>
                    <p className="text-muted-foreground leading-relaxed font-medium">{describeEvent(event)}</p>
                  </div>
                </div>

              </div>
            ))
          )}

        </div>
      </div>

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl shadow-sm px-5 py-4 flex items-center justify-between text-sm max-w-3xl">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> events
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
