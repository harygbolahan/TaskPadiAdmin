import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Check,
  Lock,
  Server,
  MessageSquare,
  Shield,
  Smartphone,
  FolderOpen,
  Globe,
  Loader2,
  Percent
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { settingsApi, type SettingEntry, type SettingValue } from '@/lib/api/settings';
import { ApiError } from '@/lib/apiClient';

interface SettingsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

export default function Settings({
  onAddAuditLog
}: SettingsProps) {
  const [activeTab, setActiveTab] = useState<'General' | 'Referral' | 'Security' | 'Providers' | 'Api'>('General');
  const [saved, setSaved] = useState(false);

  // General settings state
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maxExecutionTime, setMaxExecutionTime] = useState('45');
  const [cooldownHours, setCooldownHours] = useState('24');

  // Onboarding kill-switch — the only setting on this page backed by the real API.
  const [onboardingRequired, setOnboardingRequired] = useState(true);
  const [onboardingUpdatedAt, setOnboardingUpdatedAt] = useState<string | null>(null);
  const [onboardingLoading, setOnboardingLoading] = useState(true);
  const [onboardingSaving, setOnboardingSaving] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);

  useEffect(() => {
    settingsApi
      .getKillSwitches()
      .then((switches) => {
        const onboarding = switches.find((s) => s.key === 'onboarding.required');
        if (onboarding) {
          setOnboardingRequired(onboarding.value);
          setOnboardingUpdatedAt(onboarding.updated_at);
        }
      })
      .catch((err) => setOnboardingError(err instanceof ApiError ? err.message : 'Failed to load kill-switches.'))
      .finally(() => setOnboardingLoading(false));
  }, []);

  const handleToggleOnboarding = async () => {
    const nextValue = !onboardingRequired;
    setOnboardingSaving(true);
    setOnboardingError(null);

    try {
      const updated = await settingsApi.updateSetting('onboarding.required', nextValue, onboardingUpdatedAt);
      setOnboardingRequired(updated.value);
      setOnboardingUpdatedAt(updated.updated_at);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update Kill-Switch',
        details: `Set onboarding.required to ${updated.value ? 'true' : 'false'}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setOnboardingError(err instanceof ApiError ? err.message : 'Failed to update setting.');
    } finally {
      setOnboardingSaving(false);
    }
  };

  // Referral commission engine — admin-configurable schedule/rate/value, backed by the real API.
  const [referralSettings, setReferralSettings] = useState<Record<string, SettingEntry>>({});
  const [referralSchedule, setReferralSchedule] = useState<'one_time' | 'recurring'>('one_time');
  const [referralRateType, setReferralRateType] = useState<'flat' | 'percent'>('flat');
  const [referralValueDisplay, setReferralValueDisplay] = useState('200');
  const [referredBonusNaira, setReferredBonusNaira] = useState('100');
  const [qualifyingTasks, setQualifyingTasks] = useState('5');
  const [monthlyCap, setMonthlyCap] = useState('50');
  const [referralLoading, setReferralLoading] = useState(true);
  const [referralSaving, setReferralSaving] = useState(false);
  const [referralError, setReferralError] = useState<string | null>(null);
  const [referralSaved, setReferralSaved] = useState(false);

  useEffect(() => {
    settingsApi
      .getReferralCommissionSettings()
      .then((rows) => {
        const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
        setReferralSettings(byKey);

        const rateType = byKey['referral.commission_rate_type']?.value === 'percent' ? 'percent' : 'flat';
        setReferralSchedule(byKey['referral.commission_schedule']?.value === 'recurring' ? 'recurring' : 'one_time');
        setReferralRateType(rateType);
        setReferralValueDisplay(String(Number(byKey['referral.commission_value']?.value ?? 20_000) / 100));
        setReferredBonusNaira(String(Number(byKey['referral.referred_bonus_kobo']?.value ?? 10_000) / 100));
        setQualifyingTasks(String(byKey['referral.qualifying_tasks']?.value ?? 5));
        setMonthlyCap(String(byKey['referral.monthly_cap']?.value ?? 50));
      })
      .catch((err) => setReferralError(err instanceof ApiError ? err.message : 'Failed to load referral commission settings.'))
      .finally(() => setReferralLoading(false));
  }, []);

  const handleSaveReferralSettings = async () => {
    setReferralSaving(true);
    setReferralError(null);

    try {
      const updates: Array<[string, SettingValue, 'string' | 'integer']> = [
        ['referral.commission_schedule', referralSchedule, 'string'],
        ['referral.commission_rate_type', referralRateType, 'string'],
        ['referral.commission_value', Math.max(0, Math.round(parseFloat(referralValueDisplay || '0') * 100)), 'integer'],
        ['referral.referred_bonus_kobo', Math.max(0, Math.round(parseFloat(referredBonusNaira || '0') * 100)), 'integer'],
        ['referral.qualifying_tasks', Math.max(0, parseInt(qualifyingTasks || '0', 10)), 'integer'],
        ['referral.monthly_cap', Math.max(0, parseInt(monthlyCap || '0', 10)), 'integer'],
      ];

      const results = await Promise.all(
        updates.map(([key, value, valueType]) =>
          settingsApi.updateSetting(key, value, referralSettings[key]?.updated_at, valueType)
        )
      );

      setReferralSettings((prev) => {
        const next = { ...prev };
        results.forEach((row) => {
          next[row.key] = row;
        });
        return next;
      });

      setReferralSaved(true);
      setTimeout(() => setReferralSaved(false), 3000);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update Referral Commission',
        details: `schedule=${referralSchedule}, rate_type=${referralRateType}, value=${referralValueDisplay}${referralRateType === 'percent' ? '%' : ' NGN'}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setReferralError(err instanceof ApiError ? err.message : 'Failed to update referral commission settings.');
    } finally {
      setReferralSaving(false);
    }
  };

  // Security configs
  const [force2FA, setForce2FA] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState('60');

  // Gateway providers keys
  const [smsGateway, setSmsGateway] = useState('Twilio SMS Router');
  const [emailGateway, setEmailGateway] = useState('Sendgrid Node V3');
  const [storageGateway, setStorageGateway] = useState('AWS S3 Standard');

  // API integrations keys
  const [opayKey, setOpayKey] = useState('pk_live_89204810294801948301928490');
  const [flutterwaveKey, setFlutterwaveKey] = useState('flw_live_10928409283010482019483021');

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Save System Settings',
      details: `Modified general parameters: Maintenance=${maintenanceMode}, Timeout=${sessionTimeout}m`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">System Settings panel</h1>
          <p className="text-sm text-muted-foreground">Adjust task reservation limits, toggle maintenance mode, configure SMS/Email gateways, and map API keys.</p>
        </div>
      </div>

      {/* Settings layout split tabs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start max-w-4xl">
        
        {/* Navigation Sidebar (Col 3) */}
        <div className="lg:col-span-3 bg-card rounded-2xl p-3 shadow-sm flex flex-row lg:flex-col gap-1 overflow-x-auto text-sm font-semibold">
          <button
            onClick={() => setActiveTab('General')}
            className={`w-full text-left px-3 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'General' ? 'bg-secondary text-primary' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <Sliders className="size-4 shrink-0" />
            General Tasks Rules
          </button>
          <button
            onClick={() => setActiveTab('Referral')}
            className={`w-full text-left px-3 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'Referral' ? 'bg-secondary text-primary' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <Percent className="size-4 shrink-0" />
            Referral Commission
          </button>
          <button
            onClick={() => setActiveTab('Security')}
            className={`w-full text-left px-3 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'Security' ? 'bg-secondary text-primary' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <Shield className="size-4 shrink-0" />
            Security & Session
          </button>
          <button
            onClick={() => setActiveTab('Providers')}
            className={`w-full text-left px-3 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'Providers' ? 'bg-secondary text-primary' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <Server className="size-4 shrink-0" />
            SMS & Email Gateways
          </button>
          <button
            onClick={() => setActiveTab('Api')}
            className={`w-full text-left px-3 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'Api' ? 'bg-secondary text-primary' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <Globe className="size-4 shrink-0" />
            Payout API Integrations
          </button>
        </div>

        {/* Content pane form (Col 9) */}
        <form onSubmit={handleSaveSettings} className="lg:col-span-9 bg-card rounded-2xl p-6 shadow-sm space-y-6 text-sm font-sans">
          
          <div className="flex justify-between items-center pb-2 border-b border-border/50">
            <h3 className="font-heading font-semibold text-base text-foreground uppercase tracking-wider">
              {activeTab} Configurations
            </h3>
            <button
              type={activeTab === 'Referral' ? 'button' : 'submit'}
              disabled={activeTab === 'Referral' && (referralLoading || referralSaving)}
              onClick={activeTab === 'Referral' ? () => void handleSaveReferralSettings() : undefined}
              className="bg-primary hover:bg-primary/95 text-primary-foreground font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {activeTab === 'Referral' && referralSaving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Check className="size-4" />
              )}
              Save Configuration Settings
            </button>
          </div>

          {activeTab === 'Referral' ? (
            <>
              {referralSaved && (
                <div className="text-sm text-emerald-600 font-semibold font-sans">Referral commission settings updated and applied successfully!</div>
              )}
              {referralError && (
                <div className="text-sm text-rose-600 font-semibold font-sans">{referralError}</div>
              )}
            </>
          ) : (
            saved && (
              <div className="text-sm text-emerald-600 font-semibold font-sans">Settings updated and applied successfully!</div>
            )
          )}

          {activeTab === 'General' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-2xl bg-muted/5">
                <div>
                  <strong className="text-foreground block">System Maintenance Mode</strong>
                  <span className="text-sm text-muted-foreground">Blocks all worker task submissions and registration accesses.</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMaintenanceMode(!maintenanceMode)}
                  className={`size-6 rounded border transition-all inline-flex items-center justify-center ${
                    maintenanceMode ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {maintenanceMode && <Check className="size-3.5 stroke-[3px]" />}
                </button>
              </div>

              <div className="flex items-center justify-between p-3 rounded-2xl bg-muted/5">
                <div>
                  <strong className="text-foreground block">Require onboarding before accepting tasks</strong>
                  <span className="text-sm text-muted-foreground">
                    Workers must link and verify a social account before they can accept tasks. Live kill-switch — takes effect immediately.
                  </span>
                  {onboardingError && (
                    <span className="text-sm text-rose-600 font-semibold block mt-1">{onboardingError}</span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={onboardingLoading || onboardingSaving}
                  onClick={() => void handleToggleOnboarding()}
                  className={`size-6 rounded border transition-all inline-flex items-center justify-center shrink-0 disabled:opacity-50 ${
                    onboardingRequired ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {onboardingLoading || onboardingSaving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    onboardingRequired && <Check className="size-3.5 stroke-[3px]" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Max Slot Reserve Timer (mins)</label>
                  <input
                    type="number"
                    value={maxExecutionTime}
                    onChange={(e) => setMaxExecutionTime(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Re-attempt cooldown (hrs)</label>
                  <input
                    type="number"
                    value={cooldownHours}
                    onChange={(e) => setCooldownHours(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                  />
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Referral commission economics moved to the <button type="button" onClick={() => setActiveTab('Referral')} className="font-bold text-primary underline cursor-pointer">Referral Commission</button> tab.
              </p>
            </div>
          )}

          {activeTab === 'Referral' && (
            <div className="space-y-4">
              {referralLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Loading referral commission settings...
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Referrer payout schedule</label>
                      <select
                        value={referralSchedule}
                        onChange={(e) => setReferralSchedule(e.target.value as 'one_time' | 'recurring')}
                        className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                      >
                        <option value="one_time">One-time (paid once, on qualification)</option>
                        <option value="recurring">Recurring (paid on every task reward the friend earns)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Rate type</label>
                      <select
                        value={referralRateType}
                        onChange={(e) => setReferralRateType(e.target.value as 'flat' | 'percent')}
                        className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                      >
                        <option value="flat">Flat amount (₦)</option>
                        <option value="percent">Percent of friend's task reward (%)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-muted-foreground uppercase">
                        {referralRateType === 'percent' ? 'Referrer commission (%)' : 'Referrer commission (₦)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={referralRateType === 'percent' ? '0.01' : '1'}
                        value={referralValueDisplay}
                        onChange={(e) => setReferralValueDisplay(e.target.value)}
                        className="w-full border-none p-2.5 rounded-xl bg-muted/40 focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono text-primary font-bold"
                      />
                      <span className="text-[11px] text-muted-foreground block">
                        {referralSchedule === 'recurring'
                          ? 'Paid to the referrer every time this friend earns a task reward — lifetime, no cap on payout count.'
                          : 'Paid to the referrer once, the moment the friend qualifies.'}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Referred friend's welcome bonus (₦)</label>
                      <input
                        type="number"
                        min={0}
                        value={referredBonusNaira}
                        onChange={(e) => setReferredBonusNaira(e.target.value)}
                        className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                      />
                      <span className="text-[11px] text-muted-foreground block">Always a flat, one-time payout to the friend who signed up — independent of the referrer's schedule above.</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Qualifying tasks required</label>
                      <input
                        type="number"
                        min={1}
                        value={qualifyingTasks}
                        onChange={(e) => setQualifyingTasks(e.target.value)}
                        className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                      />
                      <span className="text-[11px] text-muted-foreground block">Approved tasks a referred friend needs before the referral qualifies.</span>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Monthly cap (credits / referrer)</label>
                      <input
                        type="number"
                        min={0}
                        value={monthlyCap}
                        onChange={(e) => setMonthlyCap(e.target.value)}
                        className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                      />
                      <span className="text-[11px] text-muted-foreground block">Anti-abuse ceiling — referrals beyond this stay queued for manual review instead of auto-paying.</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'Security' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-2xl bg-muted/5">
                <div>
                  <strong className="text-foreground block">Force Enforced 2FA Access</strong>
                  <span className="text-sm text-muted-foreground">Force all admin and finance manager accounts to enforce 2FA verification.</span>
                </div>
                <button
                  type="button"
                  onClick={() => setForce2FA(!force2FA)}
                  className={`size-6 rounded border transition-all inline-flex items-center justify-center ${
                    force2FA ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {force2FA && <Check className="size-3.5 stroke-[3px]" />}
                </button>
              </div>

              <div className="space-y-1 max-w-[200px]">
                <label className="text-xs font-bold text-muted-foreground uppercase">Admin Session Timeout Limit (mins)</label>
                <input
                  type="number"
                  value={sessionTimeout}
                  onChange={(e) => setSessionTimeout(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>
            </div>
          )}

          {activeTab === 'Providers' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">SMS Router API Node Gateway</label>
                <select
                  value={smsGateway}
                  onChange={(e) => setSmsGateway(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                >
                  <option value="Twilio SMS Router">Twilio Cellular Router API Node</option>
                  <option value="Termii SMS API">Termii Nigeria Local SMS Node</option>
                  <option value="Infobip SMS">Infobip International SMS Node</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Transactional Email gateway</label>
                <select
                  value={emailGateway}
                  onChange={(e) => setEmailGateway(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                >
                  <option value="Sendgrid Node V3">Sendgrid Cloud SMTP Router</option>
                  <option value="Mailgun SMTP API">Mailgun SMTP Delivery API</option>
                  <option value="Amazon SES Node">Amazon Simple Email Service (SES)</option>
                </select>
              </div>

              <div className="space-y-1 col-span-2">
                <label className="text-xs font-bold text-muted-foreground uppercase">Proof storage media</label>
                <select
                  value={storageGateway}
                  onChange={(e) => setStorageGateway(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                >
                  <option value="AWS S3 Standard">Amazon S3 Secure Object bucket</option>
                  <option value="Google Cloud Storage">Google Cloud Storage bucket</option>
                  <option value="Local Disk mount">Local Server Mounted Disk Drive</option>
                </select>
              </div>
            </div>
          )}

          {activeTab === 'Api' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">OPay bank payout API Private Key</label>
                <input
                  type="password"
                  value={opayKey}
                  onChange={(e) => setOpayKey(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Flutterwave disbursement key</label>
                <input
                  type="password"
                  value={flutterwaveKey}
                  onChange={(e) => setFlutterwaveKey(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>
            </div>
          )}

        </form>
      </div>
    </div>
  );
}
