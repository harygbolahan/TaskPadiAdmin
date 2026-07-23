import React, { useState } from 'react';
import { 
  Globe, 
  Check, 
  Sliders,
  Smartphone,
  Mail,
  Building,
  Key,
  Database
} from 'lucide-react';
import type { AuditLog } from '../types/admin';

interface IntegrationsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

interface IntegrationItem {
  id: string;
  name: string;
  category: 'Payments' | 'Social APIs' | 'Messaging' | 'Database';
  description: string;
  status: 'Connected' | 'Disconnected' | 'Rate Limited';
  endpoint: string;
}

export default function Integrations({
  onAddAuditLog
}: IntegrationsProps) {
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([
    { id: 'INT-1', name: 'OPay Payout API Router', category: 'Payments', description: 'Settles digital workers payouts directly to bank accounts.', status: 'Connected', endpoint: 'https://api.opay-nigeria.com/v2/disbursements' },
    { id: 'INT-2', name: 'Twilio SMS Gateway Node', category: 'Messaging', description: 'Sends OTP mobile text confirmations and security overrides.', status: 'Connected', endpoint: 'https://api.twilio.com/2010-04-01/Accounts' },
    { id: 'INT-3', name: 'Sendgrid Mailer SMTP Node', category: 'Messaging', description: 'Sends automated verification emails and transactional reports.', status: 'Connected', endpoint: 'https://api.sendgrid.com/v3/mail/send' },
    { id: 'INT-4', name: 'Telegram Checker Bot social API', category: 'Social APIs', description: 'Automates Telegram group/channel joining verification check.', status: 'Connected', endpoint: 'https://api.telegram.org/bot703920194' },
    { id: 'INT-5', name: 'Twitter Developer X API', category: 'Social APIs', description: 'Checks repost/like actions status on Twitter/X posts.', status: 'Rate Limited', endpoint: 'https://api.twitter.com/2/tweets' }
  ]);

  const [activeConfigId, setActiveConfigId] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [configSuccess, setConfigSuccess] = useState('');

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConfigId || !apiKey.trim()) return;

    const item = integrations.find(i => i.id === activeConfigId);
    setConfigSuccess(`API credentials saved for ${item?.name}!`);
    
    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Update Integration Credentials',
      details: `Modified credentials for API node integration: ${item?.name}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });

    setTimeout(() => {
      setConfigSuccess('');
      setActiveConfigId(null);
      setApiKey('');
    }, 1500);
  };

  const getCategoryIcon = (category: IntegrationItem['category']) => {
    switch (category) {
      case 'Payments':
        return <Building className="size-5 text-emerald-500" />;
      case 'Messaging':
        return <Smartphone className="size-5 text-blue-500" />;
      case 'Social APIs':
        return <Globe className="size-5 text-primary" />;
      default:
        return <Database className="size-5 text-purple-500" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Third-Party API Integrations</h1>
          <p className="text-sm text-muted-foreground">Map connection statuses, configure developer access keys, and review social validators latency rules.</p>
        </div>
      </div>

      {/* Grid of cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
        {integrations.map(item => (
          <div key={item.id} className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between hover:border-primary/45 transition-all">
            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-secondary">
                    {getCategoryIcon(item.category)}
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-base text-foreground">{item.name}</h3>
                    <span className="text-sm font-mono text-muted-foreground block">{item.category}</span>
                  </div>
                </div>

                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  item.status === 'Connected' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                  item.status === 'Rate Limited' ? 'bg-amber-50 text-amber-700 border border-amber-100' :
                  'bg-rose-50 text-rose-700 border border-rose-100'
                }`}>
                  {item.status}
                </span>
              </div>

              <p className="text-muted-foreground leading-relaxed font-medium">{item.description}</p>
              <div className="font-mono text-sm text-muted-foreground bg-muted p-2 rounded truncate" title={item.endpoint}>
                Endpoint: {item.endpoint}
              </div>
            </div>

            <div className="border-t border-border/70 mt-4 pt-3 flex justify-end">
              <button
                onClick={() => { setActiveConfigId(item.id); setApiKey(''); }}
                className="bg-secondary hover:bg-muted text-foreground border-none text-sm font-bold px-3 py-1.5 rounded-xl shadow-sm transition-all cursor-pointer inline-flex items-center gap-1"
              >
                <Key className="size-3" />
                Configure Keys
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Configuration modal overlay */}
      {activeConfigId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setActiveConfigId(null)} />
          
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <Key className="size-5 text-primary" />
              Configure API Keys
            </h3>
            <p className="text-sm text-muted-foreground mb-4 font-sans">
              Provide live environment credentials for target integration node.
            </p>

            <form onSubmit={handleSaveConfig} className="space-y-4 font-sans text-sm">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">API Access Private Key / Secret Token</label>
                <input
                  type="password"
                  placeholder="e.g. sk_live_..."
                  required
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>

              {configSuccess && (
                <div className="text-sm text-emerald-600 font-semibold">{configSuccess}</div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setActiveConfigId(null)}
                  className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  Save Integration Key
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
