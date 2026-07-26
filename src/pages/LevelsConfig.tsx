import React, { useEffect, useState, useMemo } from 'react';
import {
  Check,
  Plus,
  Trash2,
  Loader2,
  Zap,
  Award,
  Sparkles,
  TrendingUp,
  Layers,
  CheckCircle2
} from 'lucide-react';

import type { AuditLog } from '../types/admin';
import { settingsApi, type SettingEntry } from '@/lib/api/settings';
import { ApiError } from '@/lib/apiClient';

interface LevelsConfigProps {
  onAddAuditLog: (log: AuditLog) => void;
}

export default function LevelsConfig({ onAddAuditLog }: LevelsConfigProps) {
  const [rewardSettings, setRewardSettings] = useState<Record<string, SettingEntry>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // XP Level Thresholds (reward.level_thresholds) — thresholds[i] is the xp_total needed to reach level i+1.
  const [thresholds, setThresholds] = useState<number[]>([]);
  const [thresholdsSaving, setThresholdsSaving] = useState(false);
  const [thresholdsSaved, setThresholdsSaved] = useState(false);
  const [thresholdsError, setThresholdsError] = useState<string | null>(null);

  // XP earning rules (reward.xp_per_task_base / reward.xp_per_reward_divisor_kobo / reward.admin_xp_grant_max)
  const [xpPerTaskBase, setXpPerTaskBase] = useState('10');
  const [nairaPerBonusXp, setNairaPerBonusXp] = useState('100');
  const [adminXpGrantMax, setAdminXpGrantMax] = useState('1000');
  const [rulesSaving, setRulesSaving] = useState(false);
  const [rulesSaved, setRulesSaved] = useState(false);
  const [rulesError, setRulesError] = useState<string | null>(null);

  useEffect(() => {
    settingsApi
      .getRewardsConfig()
      .then((rows) => {
        const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
        setRewardSettings(byKey);

        const rawThresholds = byKey['reward.level_thresholds']?.value;
        setThresholds(Array.isArray(rawThresholds) ? rawThresholds.map(Number) : [0]);
        setXpPerTaskBase(String(byKey['reward.xp_per_task_base']?.value ?? 10));
        setNairaPerBonusXp(String(Number(byKey['reward.xp_per_reward_divisor_kobo']?.value ?? 10_000) / 100));
        setAdminXpGrantMax(String(byKey['reward.admin_xp_grant_max']?.value ?? 1000));
      })
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Failed to load reward configuration.'))
      .finally(() => setLoading(false));
  }, []);

  const handleThresholdChange = (index: number, value: number) => {
    const updated = [...thresholds];
    updated[index] = value;
    setThresholds(updated);
  };

  const handleAddLevel = () => {
    const last = thresholds[thresholds.length - 1] ?? 0;
    setThresholds([...thresholds, last + 1000]);
  };

  const handleRemoveLevel = (index: number) => {
    if (thresholds.length <= 1) return;
    setThresholds(thresholds.filter((_, i) => i !== index));
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    setThresholdsError(null);

    const sorted = [...thresholds].every((t, i) => i === 0 || t > thresholds[i - 1]);
    if (!sorted) {
      setThresholdsError("Each level's XP threshold must be strictly greater than the previous level's.");
      return;
    }

    setThresholdsSaving(true);
    try {
      const updated = await settingsApi.updateSetting(
        'reward.level_thresholds',
        thresholds,
        rewardSettings['reward.level_thresholds']?.updated_at,
        'array'
      );
      setRewardSettings((prev) => ({ ...prev, [updated.key]: updated }));
      setThresholdsSaved(true);
      setTimeout(() => setThresholdsSaved(false), 3000);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update Level Thresholds',
        details: `Set reward.level_thresholds to [${thresholds.join(', ')}]`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
    } catch (err) {
      setThresholdsError(err instanceof ApiError ? err.message : 'Failed to update level thresholds.');
    } finally {
      setThresholdsSaving(false);
    }
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setRulesError(null);
    setRulesSaving(true);

    try {
      const base = Math.max(0, parseInt(xpPerTaskBase || '0', 10));
      const naira = Math.max(1, parseFloat(nairaPerBonusXp || '1'));
      const divisorKobo = Math.round(naira * 100);
      const maxGrant = Math.max(1, parseInt(adminXpGrantMax || '0', 10));

      const updates: Array<[string, number]> = [
        ['reward.xp_per_task_base', base],
        ['reward.xp_per_reward_divisor_kobo', divisorKobo],
        ['reward.admin_xp_grant_max', maxGrant],
      ];

      const results = await Promise.all(
        updates.map(([key, value]) =>
          settingsApi.updateSetting(key, value, rewardSettings[key]?.updated_at, 'integer')
        )
      );

      setRewardSettings((prev) => {
        const next = { ...prev };
        results.forEach((row) => {
          next[row.key] = row;
        });
        return next;
      });

      setRulesSaved(true);
      setTimeout(() => setRulesSaved(false), 3000);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update XP Earning Rules',
        details: `xp_per_task_base=${base}, naira_divisor=₦${naira}, admin_grant_max=${maxGrant}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
    } catch (err) {
      setRulesError(err instanceof ApiError ? err.message : 'Failed to update XP rules.');
    } finally {
      setRulesSaving(false);
    }
  };

  // Metrics
  const highestCap = useMemo(() => {
    return thresholds[thresholds.length - 1] ?? 0;
  }, [thresholds]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Levels & XP Configuration
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <Zap className="size-3 text-primary" /> {thresholds.length} Level Tiers
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage worker experience point progression thresholds, level unlocks, and base task XP earning rates.
          </p>
        </div>
      </div>

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Layers className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Levels</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{thresholds.length} Levels</span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Award className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Highest Level Cap</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {highestCap.toLocaleString()} XP
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Zap className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Base Task XP</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              +{xpPerTaskBase} XP
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <TrendingUp className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Naira Divisor</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              ₦{nairaPerBonusXp}/XP
            </span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-card rounded-2xl border border-border/40 p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Loading level thresholds and XP configurations...</span>
        </div>
      ) : loadError ? (
        <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl text-sm font-semibold">{loadError}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Level Thresholds Editor (7 cols) */}
          <div className="lg:col-span-7 bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
            <div className="flex items-center justify-between border-b border-border/30 pb-4">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-primary/10 text-primary font-bold flex items-center justify-center">
                  <Zap className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-heading font-bold text-foreground">Level Progression Thresholds</h2>
                  <p className="text-xs text-muted-foreground">
                    Set cumulative XP targets required for earners to reach each level.
                  </p>
                </div>
              </div>

              {thresholdsSaved && (
                <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                  <CheckCircle2 className="size-3.5" /> Saved
                </span>
              )}
            </div>

            <form onSubmit={handleSaveThresholds} className="space-y-4">
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {thresholds.map((val, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 bg-muted/20 rounded-2xl border border-border/30 flex items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="size-8 rounded-xl bg-primary/10 text-primary font-mono font-bold text-xs flex items-center justify-center shrink-0">
                        L{idx + 1}
                      </span>
                      <span className="font-bold text-foreground truncate">Level {idx + 1} Target</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        value={val}
                        onChange={(e) => handleThresholdChange(idx, parseInt(e.target.value || '0', 10))}
                        className="w-32 px-3 py-1.5 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border border-border/40 font-mono font-bold text-right"
                      />
                      <span className="text-xs text-muted-foreground font-mono">XP</span>

                      {thresholds.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveLevel(idx)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer"
                          title="Remove level"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {thresholdsError && (
                <div className="bg-rose-50 text-rose-600 p-3.5 rounded-xl text-xs font-bold border border-rose-200">
                  {thresholdsError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-between border-t border-border/30">
                <button
                  type="button"
                  onClick={handleAddLevel}
                  className="bg-card hover:bg-muted text-foreground text-xs font-bold px-3.5 py-2 rounded-xl border border-border/50 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="size-4" /> Add Level Tier
                </button>

                <button
                  type="submit"
                  disabled={thresholdsSaving}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-5 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {thresholdsSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Thresholds
                </button>
              </div>
            </form>
          </div>

          {/* XP Earning Rules Card (5 cols) */}
          <div className="lg:col-span-5 bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
            <div className="flex items-center justify-between border-b border-border/30 pb-4">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold flex items-center justify-center">
                  <Sparkles className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-heading font-bold text-foreground">XP Earning Rules</h2>
                  <p className="text-xs text-muted-foreground">Configure base experience point multipliers.</p>
                </div>
              </div>

              {rulesSaved && (
                <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                  <CheckCircle2 className="size-3.5" /> Saved
                </span>
              )}
            </div>

            <form onSubmit={handleSaveRules} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase block">
                  Base XP Per Task (reward.xp_per_task_base)
                </label>
                <input
                  type="number"
                  min="0"
                  value={xpPerTaskBase}
                  onChange={(e) => setXpPerTaskBase(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono font-bold"
                />
                <p className="text-[11px] text-muted-foreground">Flat experience points granted upon completing any approved task.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase block">
                  Naira Reward Per Bonus XP (reward.xp_per_reward_divisor_kobo)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={nairaPerBonusXp}
                  onChange={(e) => setNairaPerBonusXp(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono font-bold"
                />
                <p className="text-[11px] text-muted-foreground">Task payout Naira divisor for scaling bonus XP.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase block">
                  Max Admin Manual Grant Limit (reward.admin_xp_grant_max)
                </label>
                <input
                  type="number"
                  min="1"
                  value={adminXpGrantMax}
                  onChange={(e) => setAdminXpGrantMax(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono font-bold"
                />
                <p className="text-[11px] text-muted-foreground">Maximum XP an administrator can manually grant at once.</p>
              </div>

              {rulesError && (
                <div className="bg-rose-50 text-rose-600 p-3 rounded-xl text-xs font-bold border border-rose-200">
                  {rulesError}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={rulesSaving}
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center justify-center gap-2 disabled:opacity-40"
                >
                  {rulesSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save XP Earning Rules
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
