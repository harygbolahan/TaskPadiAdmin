import React, { useEffect, useState, useMemo } from 'react';
import {
  Flame,
  Check,
  Loader2,
  Zap,
  Calendar,
  Sparkles,
  CheckCircle2
} from 'lucide-react';

import type { AuditLog } from '../types/admin';
import { settingsApi, type SettingEntry } from '@/lib/api/settings';
import { ApiError } from '@/lib/apiClient';

interface BonusesProps {
  onAddAuditLog: (log: AuditLog) => void;
}

export default function Bonuses({ onAddAuditLog }: BonusesProps) {
  // Streak form state — backed by real reward.streak_daily_bonus_xp / reward.streak_max_days settings.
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
        status: 'Success',
      });
    } catch (err) {
      setStreaksError(err instanceof ApiError ? err.message : 'Failed to update streak configuration.');
    } finally {
      setStreaksSaving(false);
    }
  };

  const calculatedTotalPotentialXp = useMemo(() => {
    const daily = parseInt(dailyBonusXp || '0', 10);
    const days = parseInt(maxStreakDays || '0', 10);
    if (!daily || !days) return 0;
    // Calculate cumulative streak XP: (1*daily + 2*daily + ... + days*daily)
    return (days * (days + 1) * daily) / 2;
  }, [dailyBonusXp, maxStreakDays]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Bonus Configurations & Streaks
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <Flame className="size-3 text-amber-500" /> Active Streaks
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Calibrate daily earner login streak bonuses, XP multipliers, and maximum streak day caps.
          </p>
        </div>
      </div>

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Flame className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Daily Bonus Step</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              +{dailyBonusXp} XP / day
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Calendar className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Max Streak Cap</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              {maxStreakDays} Days
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md sm:col-span-1">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Sparkles className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Full Streak Potential</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              +{calculatedTotalPotentialXp.toLocaleString()} XP
            </span>
          </div>
        </div>
      </div>

      {/* Main Settings Card */}
      {streaksLoading ? (
        <div className="bg-card rounded-2xl border border-border/40 p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Loading streak configuration settings...</span>
        </div>
      ) : (
        <form onSubmit={handleSaveStreaks} className="bg-card rounded-2xl p-6 sm:p-8 shadow-sm border border-border/40 space-y-6 w-full">
          <div className="flex items-center justify-between border-b border-border/30 pb-4">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                <Flame className="size-5" />
              </div>
              <div>
                <h2 className="text-base font-heading font-bold text-foreground">Daily Login Streak Rules</h2>
                <p className="text-xs text-muted-foreground">
                  Earners receive escalating XP bonuses for completing daily tasks continuously.
                </p>
              </div>
            </div>
            {streaksSaved && (
              <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                <CheckCircle2 className="size-3.5" /> Saved
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                Daily Bonus XP Step (reward.streak_daily_bonus_xp)
              </label>
              <input
                type="number"
                min="0"
                value={dailyBonusXp}
                onChange={(e) => setDailyBonusXp(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono font-bold"
              />
              <p className="text-[11px] text-muted-foreground">
                XP added for each consecutive day (e.g. Day 1 = +5, Day 2 = +10, Day 3 = +15).
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                Maximum Streak Cap Days (reward.streak_max_days)
              </label>
              <input
                type="number"
                min="1"
                max="365"
                value={maxStreakDays}
                onChange={(e) => setMaxStreakDays(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono font-bold"
              />
              <p className="text-[11px] text-muted-foreground">
                Maximum consecutive days before bonus caps out at peak rate.
              </p>
            </div>
          </div>

          {/* Interactive Streak Progression Preview */}
          <div className="bg-muted/20 p-4 sm:p-5 rounded-2xl border border-border/30 space-y-3">
            <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="size-4 text-amber-500" /> Streak Rewards Preview (First {Math.min(7, parseInt(maxStreakDays || '7', 10))} Days)
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
              {Array.from({ length: Math.min(7, Math.max(1, parseInt(maxStreakDays || '7', 10))) }).map((_, idx) => {
                const dayNum = idx + 1;
                const dayXp = dayNum * (parseInt(dailyBonusXp || '0', 10) || 0);
                return (
                  <div key={dayNum} className="bg-card p-3 rounded-xl border border-border/40 text-center space-y-1">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase block">Day {dayNum}</span>
                    <span className="font-bold font-mono text-amber-600 dark:text-amber-400 text-xs sm:text-sm block">
                      +{dayXp} XP
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {streaksError && (
            <div className="bg-rose-50 text-rose-600 p-3.5 rounded-xl text-xs font-bold border border-rose-200">
              {streaksError}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={streaksSaving}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
            >
              {streaksSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              Save Streak Configuration
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
