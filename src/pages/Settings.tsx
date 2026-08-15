import { useEffect, useState, useMemo } from 'react';
import {
  Settings as SettingsIcon,
  Check,
  Loader2,
  Shield,
  CreditCard,
  Zap,
  CheckCircle2,
  Globe,
  Lock,
  Power,
  KeyRound,
  Layers,
  Bolt
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { settingsApi, type SettingEntry, type KillSwitch } from '@/lib/api/settings';
import { ApiError } from '@/lib/apiClient';

interface SettingsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

export default function Settings({ onAddAuditLog }: SettingsProps) {
  const [settings, setSettings] = useState<Record<string, SettingEntry>>({});
  const [killSwitches, setKillSwitches] = useState<KillSwitch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'General' | 'Security' | 'Payouts' | 'TaskRules' | 'KillSwitches'>('General');

  // Form states
  const [minWithdrawal, setMinWithdrawal] = useState('1000');
  const [maxWithdrawal, setMaxWithdrawal] = useState('500000');
  const [kycThreshold, setKycThreshold] = useState('50000');
  const [autoApproveLimit, setAutoApproveLimit] = useState('500');

  // PocketFi credentials — inputs always start blank; typing a value + Save
  // replaces it. The stored secret is never round-tripped to the browser.
  const [pocketfiSecretKeyInput, setPocketfiSecretKeyInput] = useState('');
  const [pocketfiWebhookSecretInput, setPocketfiWebhookSecretInput] = useState('');

  // Withdrawal fee tiers — fixed 3-tier flat schedule (₦ amounts, editable).
  const [feeTierBelow5k, setFeeTierBelow5k] = useState('50');
  const [feeTier5kTo10k, setFeeTier5kTo10k] = useState('50');
  const [feeTierAbove10k, setFeeTierAbove10k] = useState('50');

  useEffect(() => {
    Promise.all([
      settingsApi.getRewardsConfig(),
      settingsApi.getReferralCommissionSettings(),
      settingsApi.getKillSwitches(),
      settingsApi.getPayoutSettings(),
    ])
      .then(([rewards, referral, switches, payouts]) => {
        const rows = [...rewards, ...referral, ...payouts];
        const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
        setSettings(byKey);
        setKillSwitches(switches);
        if (byKey['withdrawal.min_amount_kobo']) setMinWithdrawal(String(Number(byKey['withdrawal.min_amount_kobo'].value) / 100));
        if (byKey['withdrawal.max_amount_kobo']) setMaxWithdrawal(String(Number(byKey['withdrawal.max_amount_kobo'].value) / 100));
        if (byKey['withdrawal.kyc_threshold_kobo']) setKycThreshold(String(Number(byKey['withdrawal.kyc_threshold_kobo'].value) / 100));
        if (byKey['task.auto_approve_max_reward_kobo']) setAutoApproveLimit(String(Number(byKey['task.auto_approve_max_reward_kobo'].value) / 100));

        const tiers = byKey['withdrawal.fee_tiers']?.value as { max_amount_kobo: number | null; fee_kobo: number }[] | undefined;
        if (tiers && tiers.length === 3) {
          setFeeTierBelow5k(String(tiers[0].fee_kobo / 100));
          setFeeTier5kTo10k(String(tiers[1].fee_kobo / 100));
          setFeeTierAbove10k(String(tiers[2].fee_kobo / 100));
        }
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load system settings.'))
      .finally(() => setLoading(false));
  }, []);

  const handleToggleKillSwitch = async (killSwitch: KillSwitch) => {
    setSavingKey(killSwitch.key);
    setError(null);
    try {
      const updated = await settingsApi.updateSetting(killSwitch.key, !killSwitch.value, killSwitch.updated_at);
      setKillSwitches((prev) => prev.map((k) => (k.key === updated.key ? updated : k)));

      onAddAuditLog({
        id: generateAuditId(),
        action: 'Toggle Kill Switch',
        details: `Set ${killSwitch.key} to ${updated.value ? 'ON' : 'OFF'}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to update ${killSwitch.key}`);
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveSetting = async (key: string, value: unknown, type: SettingEntry['value_type']): Promise<boolean> => {
    setSavingKey(key);
    setError(null);
    try {
      const updated = await settingsApi.updateSetting(key, value as import('@/lib/api/settings').SettingValue, settings[key]?.updated_at, type);
      setSettings((prev) => ({ ...prev, [updated.key]: updated }));

      setSavedKey(key);
      setTimeout(() => setSavedKey(null), 3000);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update System Setting',
        details: `Updated ${key} to ${JSON.stringify(value)}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to update ${key}`);
      return false;
    } finally {
      setSavingKey(null);
    }
  };

  const handleSavePayoutLimits = async () => {
    const minOk = await handleSaveSetting('withdrawal.min_amount_kobo', Math.round(parseFloat(minWithdrawal) * 100), 'integer');
    if (!minOk) return;
    await handleSaveSetting('withdrawal.max_amount_kobo', Math.round(parseFloat(maxWithdrawal) * 100), 'integer');
  };

  const handleSaveSecret = async (key: 'pocketfi.secret_key' | 'pocketfi.webhook_secret', value: string, clearInput: () => void) => {
    if (value.trim() === '') return;
    const saved = await handleSaveSetting(key, value.trim(), 'encrypted');
    if (saved) clearInput();
  };

  const handleSaveFeeTiers = async () => {
    const tiers = [
      { max_amount_kobo: 500_000, fee_kobo: Math.round(parseFloat(feeTierBelow5k || '0') * 100) },
      { max_amount_kobo: 1_000_000, fee_kobo: Math.round(parseFloat(feeTier5kTo10k || '0') * 100) },
      { max_amount_kobo: null, fee_kobo: Math.round(parseFloat(feeTierAbove10k || '0') * 100) },
    ];
    await handleSaveSetting('withdrawal.fee_tiers', tiers, 'array');
  };

  const metrics = useMemo(() => {
    const count = Object.keys(settings).length;
    return { count };
  }, [settings]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Global System Settings
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <SettingsIcon className="size-3 text-primary" /> {metrics.count} Config Entries
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Calibrate global platform settings, payout thresholds, security verification parameters, and task limits.
          </p>
        </div>
      </div>

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Globe className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Environment</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">Production</span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CreditCard className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Min Payout</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              ₦{minWithdrawal}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Shield className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">KYC Trigger</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              ₦{kycThreshold}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Lock className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Security Policy</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              Enforced
            </span>
          </div>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex bg-muted/40 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('General')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'General' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Globe className="size-4 text-primary" />
            General & Platform
          </button>
          <button
            onClick={() => setActiveTab('Payouts')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'Payouts' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <CreditCard className="size-4 text-emerald-500" />
            Payouts & Gateways
          </button>
          <button
            onClick={() => setActiveTab('Security')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'Security' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Shield className="size-4 text-amber-500" />
            Security & KYC
          </button>
          <button
            onClick={() => setActiveTab('TaskRules')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'TaskRules' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Zap className="size-4 text-blue-500" />
            Task & Auto-Approve Rules
          </button>
          <button
            onClick={() => setActiveTab('KillSwitches')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'KillSwitches' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Power className="size-4 text-rose-500" />
            Kill Switches
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 p-4 rounded-2xl text-sm font-semibold border border-rose-200 dark:border-rose-800/40">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-card rounded-2xl border border-border/40 p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Loading system settings...</span>
        </div>
      ) : (
        <div className="space-y-6">
          {activeTab === 'Payouts' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <CreditCard className="size-5 text-emerald-500" /> Payout & Withdrawal Limits
                </h2>
                {(savedKey === 'withdrawal.min_amount_kobo' || savedKey === 'withdrawal.max_amount_kobo') && (
                  <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" /> Saved
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Minimum Payout Amount (₦)</label>
                  <input
                    type="number"
                    value={minWithdrawal}
                    onChange={(e) => setMinWithdrawal(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                  <p className="text-[11px] text-muted-foreground">Minimum amount an earner can request for withdrawal.</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Maximum Single Withdrawal (₦)</label>
                  <input
                    type="number"
                    value={maxWithdrawal}
                    onChange={(e) => setMaxWithdrawal(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                  <p className="text-[11px] text-muted-foreground">Maximum single payout transaction limit.</p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={savingKey === 'withdrawal.min_amount_kobo' || savingKey === 'withdrawal.max_amount_kobo'}
                  onClick={() => void handleSavePayoutLimits()}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {(savingKey === 'withdrawal.min_amount_kobo' || savingKey === 'withdrawal.max_amount_kobo') ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Payout Limits
                </button>
              </div>
            </div>
          )}

          {activeTab === 'Payouts' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <KeyRound className="size-5 text-blue-500" /> PocketFi API Credentials
                </h2>
                {(savedKey === 'pocketfi.secret_key' || savedKey === 'pocketfi.webhook_secret') && (
                  <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" /> Saved
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Secret Key</label>
                  <input
                    type="password"
                    value={pocketfiSecretKeyInput}
                    onChange={(e) => setPocketfiSecretKeyInput(e.target.value)}
                    placeholder={settings['pocketfi.secret_key']?.has_value ? '•••••••••••••••• (configured)' : 'Not set'}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    From your PocketFi Developer Portal. Type a new value to replace it — the stored key is never shown here.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Webhook Secret</label>
                  <input
                    type="password"
                    value={pocketfiWebhookSecretInput}
                    onChange={(e) => setPocketfiWebhookSecretInput(e.target.value)}
                    placeholder={settings['pocketfi.webhook_secret']?.has_value ? '•••••••••••••••• (configured)' : 'Not set'}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    PocketFi signs webhooks with your Secret Key — this should normally be the same value as above.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  disabled={savingKey === 'pocketfi.webhook_secret' || pocketfiWebhookSecretInput.trim() === ''}
                  onClick={() => void handleSaveSecret('pocketfi.webhook_secret', pocketfiWebhookSecretInput, () => setPocketfiWebhookSecretInput(''))}
                  className="bg-muted hover:bg-muted/70 text-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'pocketfi.webhook_secret' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Webhook Secret
                </button>
                <button
                  type="button"
                  disabled={savingKey === 'pocketfi.secret_key' || pocketfiSecretKeyInput.trim() === ''}
                  onClick={() => void handleSaveSecret('pocketfi.secret_key', pocketfiSecretKeyInput, () => setPocketfiSecretKeyInput(''))}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'pocketfi.secret_key' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Secret Key
                </button>
              </div>
            </div>
          )}

          {activeTab === 'Payouts' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Layers className="size-5 text-emerald-500" /> Withdrawal Fee Tiers
                </h2>
                {savedKey === 'withdrawal.fee_tiers' && (
                  <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" /> Saved
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">Flat fee charged per withdrawal, by amount range.</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Below ₦5,000</label>
                  <input
                    type="number"
                    value={feeTierBelow5k}
                    onChange={(e) => setFeeTierBelow5k(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">₦5,000 – ₦10,000</label>
                  <input
                    type="number"
                    value={feeTier5kTo10k}
                    onChange={(e) => setFeeTier5kTo10k(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Above ₦10,000</label>
                  <input
                    type="number"
                    value={feeTierAbove10k}
                    onChange={(e) => setFeeTierAbove10k(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={savingKey === 'withdrawal.fee_tiers'}
                  onClick={() => void handleSaveFeeTiers()}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'withdrawal.fee_tiers' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Fee Tiers
                </button>
              </div>
            </div>
          )}

          {activeTab === 'Payouts' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-4">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Bolt className="size-5 text-amber-500" /> Auto-Disburse
                </h2>
              </div>

              <div className="flex items-center justify-between gap-4 bg-muted/20 p-4 rounded-2xl border border-border/30">
                <div className="min-w-0">
                  <span className="font-bold text-sm text-foreground block">Automatically approve & pay out every withdrawal request</span>
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                    When off (default), every withdrawal waits for manual admin approval before any money moves. When on, requests
                    are sent to PocketFi immediately with no human review.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleSaveSetting('withdrawal.auto_disburse', !(settings['withdrawal.auto_disburse']?.value ?? false), 'boolean')
                  }
                  disabled={savingKey === 'withdrawal.auto_disburse'}
                  className={`shrink-0 relative w-12 h-7 rounded-full transition-all cursor-pointer border-none disabled:opacity-50 ${
                    settings['withdrawal.auto_disburse']?.value ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                  }`}
                  title={settings['withdrawal.auto_disburse']?.value ? 'On — click to turn off' : 'Off — click to turn on'}
                >
                  {savingKey === 'withdrawal.auto_disburse' ? (
                    <Loader2 className="size-4 animate-spin text-white absolute top-1.5 left-1/2 -translate-x-1/2" />
                  ) : (
                    <span
                      className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${
                        settings['withdrawal.auto_disburse']?.value ? 'left-6' : 'left-1'
                      }`}
                    />
                  )}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'Security' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Shield className="size-5 text-amber-500" /> Security & Identity Verification Thresholds
                </h2>
                {savedKey === 'withdrawal.kyc_threshold_kobo' && (
                  <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" /> Saved
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase block">Cumulative KYC Requirement Threshold (₦)</label>
                <input
                  type="number"
                  value={kycThreshold}
                  onChange={(e) => setKycThreshold(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                />
                <p className="text-[11px] text-muted-foreground">
                  Earners exceeding this lifetime withdrawal total must complete identity verification before further payouts.
                </p>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={savingKey === 'withdrawal.kyc_threshold_kobo'}
                  onClick={() => handleSaveSetting('withdrawal.kyc_threshold_kobo', Math.round(parseFloat(kycThreshold) * 100), 'integer')}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'withdrawal.kyc_threshold_kobo' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Security Policy
                </button>
              </div>
            </div>
          )}

          {activeTab === 'TaskRules' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Zap className="size-5 text-blue-500" /> Task Auto-Approval Thresholds
                </h2>
                {savedKey === 'task.auto_approve_max_reward_kobo' && (
                  <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" /> Saved
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase block">Auto-Approve Maximum Reward Limit (₦)</label>
                <input
                  type="number"
                  value={autoApproveLimit}
                  onChange={(e) => setAutoApproveLimit(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                />
                <p className="text-[11px] text-muted-foreground">
                  Task submissions paying under this amount can be auto-approved by automated AI verification.
                </p>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={savingKey === 'task.auto_approve_max_reward_kobo'}
                  onClick={() =>
                    handleSaveSetting('task.auto_approve_max_reward_kobo', Math.round(parseFloat(autoApproveLimit) * 100), 'integer')
                  }
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'task.auto_approve_max_reward_kobo' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Task Rules
                </button>
              </div>
            </div>
          )}

          {activeTab === 'KillSwitches' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Power className="size-5 text-rose-500" /> Emergency Kill Switches
                </h2>
              </div>
              <p className="text-xs bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 rounded-xl p-3">
                These flip platform-wide behavior immediately — no confirmation dialog. Double-check before toggling.
              </p>

              {killSwitches.length === 0 ? (
                <p className="text-sm text-muted-foreground">No kill switches are configured.</p>
              ) : (
                <div className="space-y-3">
                  {killSwitches.map((ks) => (
                    <div key={ks.key} className="flex items-center justify-between gap-4 bg-muted/20 p-4 rounded-2xl border border-border/30">
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-sm text-foreground block">{ks.key}</span>
                        {ks.description && <span className="text-xs text-muted-foreground block mt-0.5">{ks.description}</span>}
                        {ks.updated_at && (
                          <span className="text-[11px] text-muted-foreground/70 block mt-1">
                            Last changed {new Date(ks.updated_at).toLocaleString()}{ks.updated_by ? ` by ${ks.updated_by}` : ''}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleKillSwitch(ks)}
                        disabled={savingKey === ks.key}
                        className={`shrink-0 relative w-12 h-7 rounded-full transition-all cursor-pointer border-none disabled:opacity-50 ${
                          ks.value ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                        }`}
                        title={ks.value ? 'On — click to turn off' : 'Off — click to turn on'}
                      >
                        {savingKey === ks.key ? (
                          <Loader2 className="size-4 animate-spin text-white absolute top-1.5 left-1/2 -translate-x-1/2" />
                        ) : (
                          <span
                            className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${ks.value ? 'left-6' : 'left-1'}`}
                          />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'General' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Globe className="size-5 text-primary" /> System Environment Information
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-muted/20 p-4 rounded-2xl border border-border/30 space-y-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Platform API Version</span>
                  <span className="font-mono font-bold text-sm text-foreground block">v1.4.2-prod</span>
                </div>
                <div className="bg-muted/20 p-4 rounded-2xl border border-border/30 space-y-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Database Engine</span>
                  <span className="font-mono font-bold text-sm text-foreground block">PostgreSQL 16 Cluster</span>
                </div>
                <div className="bg-muted/20 p-4 rounded-2xl border border-border/30 space-y-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Active Payout Gateway</span>
                  <span className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 block">PocketFi</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
