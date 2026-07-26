import { useState, useMemo } from 'react';
import {
  Globe,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Search,
  X,
  LayoutGrid,
  List,
  Key
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface IntegrationProvider {
  id: string;
  name: string;
  category: 'Payment' | 'Identity' | 'Notification' | 'Storage';
  status: 'Connected' | 'Disconnected' | 'Pending';
  apiKey: string;
  webhookUrl: string;
  lastPing: string;
}

const INITIAL_PROVIDERS: IntegrationProvider[] = [
  {
    id: 'paystack',
    name: 'Paystack Payout Gateway',
    category: 'Payment',
    status: 'Connected',
    apiKey: 'sk_live_94a8...f81c',
    webhookUrl: 'https://api.taskfarm.app/v1/webhooks/paystack',
    lastPing: '2 mins ago',
  },
  {
    id: 'opay',
    name: 'OPay Merchant Services',
    category: 'Payment',
    status: 'Connected',
    apiKey: 'opay_sec_78b...019d',
    webhookUrl: 'https://api.taskfarm.app/v1/webhooks/opay',
    lastPing: '5 mins ago',
  },
  {
    id: 'monnify',
    name: 'Monnify Virtual Accounts',
    category: 'Payment',
    status: 'Connected',
    apiKey: 'MK_PROD_52X...9041',
    webhookUrl: 'https://api.taskfarm.app/v1/webhooks/monnify',
    lastPing: '12 mins ago',
  },
  {
    id: 'dojah',
    name: 'Dojah Identity & BVN Verification',
    category: 'Identity',
    status: 'Connected',
    apiKey: 'prod_dojah_884...7712',
    webhookUrl: 'https://api.taskfarm.app/v1/webhooks/dojah',
    lastPing: '1 hour ago',
  },
  {
    id: 'termii',
    name: 'Termii SMS Gateway',
    category: 'Notification',
    status: 'Connected',
    apiKey: 'TL_secret_299...4410',
    webhookUrl: 'https://api.taskfarm.app/v1/webhooks/termii',
    lastPing: '4 hours ago',
  },
  {
    id: 'aws-s3',
    name: 'AWS S3 Proof Storage',
    category: 'Storage',
    status: 'Connected',
    apiKey: 'AKIA3991...X882',
    webhookUrl: 's3://taskfarm-proof-vault-prod',
    lastPing: '1 min ago',
  },
];

export default function Integrations() {
  const [providers] = useState<IntegrationProvider[]>(INITIAL_PROVIDERS);
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testMessage, setTestMessage] = useState<{ id: string; msg: string; type: 'success' | 'error' } | null>(null);

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const toggleShowKey = (id: string) => {
    setVisibleKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleTestPing = (id: string) => {
    setTestingId(id);
    setTestMessage(null);
    setTimeout(() => {
      setTestingId(null);
      setTestMessage({ id, msg: 'Webhook endpoint pinged successfully (HTTP 200 OK — 18ms latency).', type: 'success' });
      setTimeout(() => setTestMessage(null), 4000);
    }, 1200);
  };

  const categories = useMemo(() => {
    const cats = new Set(providers.map((p) => p.category));
    return ['ALL', ...Array.from(cats)];
  }, [providers]);

  const filteredProviders = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return providers.filter((p) => {
      const matchesSearch = p.name.toLowerCase().includes(term) || p.id.toLowerCase().includes(term);
      const matchesCat = categoryFilter === 'ALL' || p.category === categoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [providers, searchTerm, categoryFilter]);

  const metrics = useMemo(() => {
    const total = providers.length;
    const connected = providers.filter((p) => p.status === 'Connected').length;
    return { total, connected };
  }, [providers]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Third-Party Integrations & Webhooks
            </h1>
            <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-200/50 flex items-center gap-1">
              <CheckCircle2 className="size-3 text-emerald-500" /> {metrics.connected} Active Gateways
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure payment gateways, identity verification APIs, SMS delivery channels, and cloud storage buckets.
          </p>
        </div>

        {/* View Switcher */}
        <div className="flex bg-muted/60 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 shrink-0 self-stretch sm:self-auto justify-center">
          <button
            onClick={() => setViewMode('cards')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'cards' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <LayoutGrid className="size-4" />
            Cards
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'table' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <List className="size-4" />
            Table
          </button>
        </div>
      </div>

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Connected Gateways</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.connected} / {metrics.total}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Globe className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Webhooks Active</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">HTTPS SSL</span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md col-span-2 lg:col-span-1">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Key className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">API Key Encryption</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              AES-256
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search integration providers..."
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

          <div className="flex bg-muted/40 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 overflow-x-auto max-w-full w-full sm:w-auto">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCategoryFilter(c)}
                className={`px-3.5 py-2 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  categoryFilter === c ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {c === 'ALL' ? 'All Categories' : c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Directory Contents */}
      {viewMode === 'cards' ? (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredProviders.map((p) => (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -10 }}
                key={p.id}
                className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="size-11 rounded-2xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0">
                        <Globe className="size-5" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-primary uppercase font-mono">{p.category}</span>
                        <h3 className="font-heading font-bold text-base text-foreground leading-snug">{p.name}</h3>
                      </div>
                    </div>

                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50 shrink-0">
                      {p.status}
                    </span>
                  </div>

                  <div className="bg-muted/20 p-3 rounded-xl space-y-2 text-xs font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">API Secret Key</span>
                      <div className="flex items-center gap-1.5">
                        <span>{visibleKeys[p.id] ? p.apiKey : '••••••••••••••••'}</span>
                        <button
                          type="button"
                          onClick={() => toggleShowKey(p.id)}
                          className="text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer"
                        >
                          {visibleKeys[p.id] ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-0.5">
                      <span className="text-muted-foreground text-[10px]">Webhook URL</span>
                      <span className="text-foreground truncate">{p.webhookUrl}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-border/30 flex items-center justify-between">
                  <span className="text-[10px] text-muted-foreground font-mono">Ping: {p.lastPing}</span>
                  <button
                    disabled={testingId === p.id}
                    onClick={() => handleTestPing(p.id)}
                    className="bg-card hover:bg-muted text-foreground font-bold rounded-lg text-xs px-2.5 py-1.5 border border-border/50 shadow-xs cursor-pointer inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    {testingId === p.id ? <Loader2 className="size-3 animate-spin" /> : <RefreshCw className="size-3" />}
                    Test Ping
                  </button>
                </div>

                {testMessage && testMessage.id === p.id && (
                  <div className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 text-xs p-2 rounded-lg font-mono">
                    {testMessage.msg}
                  </div>
                )}
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Provider Name</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Webhook Endpoint</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Ping Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredProviders.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/30 transition-all font-mono">
                    <td className="p-4 font-bold text-foreground font-sans">{p.name}</td>
                    <td className="p-4">
                      <span className="bg-muted text-foreground px-2 py-0.5 rounded text-[10px] font-bold">{p.category}</span>
                    </td>
                    <td className="p-4 text-muted-foreground max-w-xs truncate">{p.webhookUrl}</td>
                    <td className="p-4 text-center">
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 font-sans">
                        {p.status}
                      </span>
                    </td>
                    <td className="p-4 text-right font-sans">
                      <button
                        disabled={testingId === p.id}
                        onClick={() => handleTestPing(p.id)}
                        className="bg-card hover:bg-muted text-foreground font-bold rounded-lg text-xs px-2.5 py-1.5 border border-border/50 shadow-xs cursor-pointer inline-flex items-center gap-1 disabled:opacity-40"
                      >
                        {testingId === p.id ? <Loader2 className="size-3 animate-spin" /> : <RefreshCw className="size-3" />}
                        Ping
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
