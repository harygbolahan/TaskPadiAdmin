import React, { useEffect, useState } from 'react';
import {
  Flame,
  Check,
  Loader2
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { settingsApi, type SettingEntry } from '@/lib/api/settings';
import { ApiError } from '@/lib/apiClient';

interface BonusesProps {
  onAddAuditLog: (log: AuditLog) => void;
}

export default function Bonuses({
  onAddAuditLog
}: BonusesProps) {
  // Streak form state — backed by the real reward.streak_daily_bonus_xp / reward.streak_max_days settings.
  const [streakSettings, setStreakSettings] = useState<Record<string, SettingEntry>>({});
  const [dailyBonusXp, setDailyBonusXp] = useState('5');
  const [maxStreakDays, setMaxStreakDays] = useState('7');
  const [streaksLoading, setStreaksLoading] = useState(true);
  const [streaksSaving, setStreaksSaving] = useState(false);
  const [streaksError, setStreaksError] = useState<string | null>(null);
  const [streaksSaved, setStreaksSaved] = useState(false);

  useEffect(() => {
    settingsApi
      .getRewardsConfig()
      .then((rows) => {
        const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
        setStreakSettings(byKey);
        setDailyBonusXp(String(byKey['reward.streak_daily_bonus_xp']?.value ?? 5));
        setMaxStreakDays(String(byKey['reward.streak_max_days']?.value ?? 7));
      })
      .catch((err) => setStreaksError(err instanceof ApiError ? err.message : 'Failed to load streak configuration.'))
      .finally(() => setStreaksLoading(false));
  }, []);

  const handleSaveStreaks = async (e: React.FormEvent) => {
    e.preventDefault();
    setStreaksError(null);
    setStreaksSaving(true);

    try {
      const updates: Array<[string, number]> = [
        ['reward.streak_daily_bonus_xp', Math.max(0, parseInt(dailyBonusXp || '0', 10))],
        ['reward.streak_max_days', Math.max(1, parseInt(maxStreakDays || '0', 10))],
      ];

      const results = await Promise.all(
        updates.map(([key, value]) =>
          settingsApi.updateSetting(key, value, streakSettings[key]?.updated_at, 'integer')
        )
      );

      setStreakSettings((prev) => {
        const next = { ...prev };
        results.forEach((row) => {
          next[row.key] = row;
        });
        return next;
      });

      setStreaksSaved(true);
      setTimeout(() => setStreaksSaved(false), 3000);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update Streak Rules',
        details: `daily_bonus_xp=${dailyBonusXp}, max_streak_days=${maxStreakDays}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setStreaksError(err instanceof ApiError ? err.message : 'Failed to update streak configuration.');
    } finally {
      setStreaksSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Bonus Configurations & Streaks</h1>
          <p className="text-sm text-muted-foreground">Calibrate the worker daily streak XP bonus.</p>
        </div>
      </div>

      {streaksLoading ? (
        <div className="bg-card rounded-2xl shadow-sm p-8 flex items-center justify-center text-muted-foreground gap-2">
          <Loader2 className="size-4 animate-spin" /> Loading streak configuration…
        </div>
      ) : (
        <form onSubmit={handleSaveStreaks} className="bg-card rounded-2xl p-6 shadow-sm max-w-2xl space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Flame className="size-4 text-amber-500 fill-amber-500" />
                Daily Streak Bonus Setup
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">Consecutive-approval-day XP bonus. No cash streak bonus exists — the streak engine only grants XP.</p>
            </div>

            <button
              type="submit"
              disabled={streaksSaving}
              className="bg-primary hover:bg-primary/95 disabled:opacity-60 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1 cursor-pointer"
            >
              {streaksSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              Save Streak Configuration
            </button>
          </div>

          {streaksSaved && (
            <div className="text-sm text-emerald-600 font-semibold">Streak configuration saved successfully!</div>
          )}
          {streaksError && (
            <div className="text-sm text-rose-500 font-semibold">{streaksError}</div>
          )}

          <p className="text-sm text-muted-foreground">
            Formula: <code className="bg-muted/40 px-1 rounded font-mono">daily bonus XP × min(current streak days, max streak days)</code>, granted once per calendar day on a worker's first approval.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">Daily Bonus (XP per streak day)</label>
              <input
                type="number"
                min="0"
                value={dailyBonusXp}
                onChange={(e) => setDailyBonusXp(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">Max Streak Days (bonus cap)</label>
              <input
                type="number"
                min="1"
                value={maxStreakDays}
                onChange={(e) => setMaxStreakDays(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
              />
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
