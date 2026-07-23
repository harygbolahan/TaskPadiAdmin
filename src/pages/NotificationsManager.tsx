import React, { useState } from 'react';
import { 
  Bell, 
  Search, 
  Send, 
  Trash2, 
  MessageSquare, 
  Mail, 
  Smartphone,
  Check,
  CheckCircle,
  XCircle,
  Sliders,
  Calendar
} from 'lucide-react';
import type { AuditLog } from '../types/admin';

interface NotificationsManagerProps {
  onAddAuditLog: (log: AuditLog) => void;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  channel: 'Push' | 'Email' | 'SMS';
  targetGroup: string;
  status: 'Sent' | 'Scheduled' | 'Failed';
  timestamp: string;
}

export default function NotificationsManager({
  onAddAuditLog
}: NotificationsManagerProps) {
  const [activeTab, setActiveTab] = useState<'Compose' | 'Logs'>('Compose');
  const [searchTerm, setSearchTerm] = useState('');

  // Form states
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [channel, setChannel] = useState<'Push' | 'Email' | 'SMS'>('Push');
  const [targetGroup, setTargetGroup] = useState('All Workers');
  const [scheduleTime, setScheduleTime] = useState('');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Notifications logs history
  const [logs, setLogs] = useState<NotificationItem[]>([
    { id: 'NOT-102', title: 'Withdrawal queue delay update', message: 'Opays transaction settlements router is undergoing scheduled maintenance...', channel: 'Push', targetGroup: 'All Workers', status: 'Sent', timestamp: '2026-07-19T01:30:00Z' },
    { id: 'NOT-103', title: 'KYC Verification requirement reminder', message: 'Please upload valid identity documents to unlock Level 2 bank payouts...', channel: 'Email', targetGroup: 'KYC Unverified earners', status: 'Sent', timestamp: '2026-07-18T10:15:00Z' },
    { id: 'NOT-104', title: 'OPay Payout fail notice', message: 'Payout failed. Funds returned to balance.', channel: 'SMS', targetGroup: 'David Alao', status: 'Failed', timestamp: '2026-07-17T12:00:00Z' }
  ]);

  const handleDispatchNotification = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!title.trim() || !message.trim()) {
      setFormError('Fill in all notification fields');
      return;
    }

    const newNotification: NotificationItem = {
      id: `NOT-${Math.floor(100 + Math.random() * 900)}`,
      title: title.trim(),
      message: message.trim(),
      channel,
      targetGroup,
      status: scheduleTime ? 'Scheduled' : 'Sent',
      timestamp: new Date().toISOString()
    };

    setLogs([newNotification, ...logs]);
    setFormSuccess(`Notification successfully ${scheduleTime ? 'scheduled' : 'sent'}!`);
    
    // reset
    setTitle('');
    setMessage('');
    setScheduleTime('');

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: scheduleTime ? 'Schedule Notification' : 'Dispatch Notification',
      details: `Dispatched ${channel} message to cohort: ${targetGroup}. Title: "${newNotification.title}"`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const filteredLogs = logs.filter(l => 
    l.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    l.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
    l.targetGroup.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">System Message Dispatcher</h1>
          <p className="text-sm text-muted-foreground">Broadcast push alerts, dispatch transaction transactional emails, and send routing SMS updates.</p>
        </div>

        <div className="flex bg-card border-none p-0.5 rounded-xl shadow-sm text-sm font-semibold">
          <button
            onClick={() => setActiveTab('Compose')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'Compose' 
                ? 'bg-primary text-primary-foreground shadow-sm' 
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            Compose Message
          </button>
          <button
            onClick={() => setActiveTab('Logs')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'Logs' 
                ? 'bg-primary text-primary-foreground shadow-sm' 
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            Dispatch Logs History
          </button>
        </div>
      </div>

      {activeTab === 'Compose' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start max-w-4xl">
          
          {/* Dispatcher Form (Col 7) */}
          <form onSubmit={handleDispatchNotification} className="lg:col-span-7 bg-card rounded-2xl p-6 shadow-sm space-y-4 text-sm font-sans">
            <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Send className="size-4 text-primary" />
              Compose Broadcast Message
            </h3>

            {formSuccess && (
              <div className="text-sm text-emerald-600 font-semibold">{formSuccess}</div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Recipient Cohort</label>
                <select
                  value={targetGroup}
                  onChange={(e) => setTargetGroup(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                >
                  <option value="All Workers">All Registered Workers</option>
                  <option value="Elite Earners">Elite Earners Cohort Only</option>
                  <option value="KYC Verified VIP">KYC Verified VIPs Only</option>
                  <option value="KYC Unverified earners">Unverified KYC Basic earners</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Communication Channel</label>
                <div className="flex bg-muted p-0.5 rounded-xl border-none mt-0.5">
                  <button
                    type="button"
                    onClick={() => setChannel('Push')}
                    className={`flex-1 py-1.5 rounded-md text-sm font-bold transition-all flex items-center justify-center gap-1 ${
                      channel === 'Push' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                    }`}
                  >
                    <Bell className="size-3" />
                    Push Alert
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('Email')}
                    className={`flex-1 py-1.5 rounded-md text-sm font-bold transition-all flex items-center justify-center gap-1 ${
                      channel === 'Email' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                    }`}
                  >
                    <Mail className="size-3" />
                    Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('SMS')}
                    className={`flex-1 py-1.5 rounded-md text-sm font-bold transition-all flex items-center justify-center gap-1 ${
                      channel === 'SMS' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                    }`}
                  >
                    <Smartphone className="size-3" />
                    SMS Text
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">Message Headline Title</label>
              <input
                type="text"
                placeholder="e.g. Critical Wallet Settlement Gateway Scheduled Update"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">Message content body</label>
              <textarea
                placeholder="Write message details..."
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase flex items-center gap-1">
                <Calendar className="size-3.5 text-muted-foreground" />
                Schedule Dispatch Date/Time (Optional)
              </label>
              <input
                type="datetime-local"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className="border-none p-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono w-48 block"
              />
            </div>

            {formError && (
              <div className="text-sm text-rose-500 font-semibold">{formError}</div>
            )}

            <button
              type="submit"
              className="bg-primary hover:bg-primary/95 text-primary-foreground font-bold text-sm px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-1.5 justify-center cursor-pointer"
            >
              <Send className="size-4" />
              {scheduleTime ? 'Schedule Broadcast' : 'Dispatch Message'}
            </button>
          </form>

          {/* Quick Channels Guidelines (Col 5) */}
          <div className="lg:col-span-5 bg-card rounded-2xl p-6 shadow-sm space-y-4 text-sm text-muted-foreground">
            <h3 className="font-heading font-semibold text-xs text-foreground uppercase tracking-wider">Messaging parameters Guidelines</h3>
            
            <div className="space-y-3">
              <div className="flex gap-2">
                <Bell className="size-5 text-primary shrink-0" />
                <div>
                  <strong className="text-foreground block">Push Alerts (In-App Banners)</strong>
                  Delivers instant floating header popups in the worker micro-task apps. Zero flat cost.
                </div>
              </div>
              <div className="flex gap-2">
                <Mail className="size-5 text-primary shrink-0" />
                <div>
                  <strong className="text-foreground block">Email Communications</strong>
                  Sends HTML templates detailing KYC audits or ledger corrections via Sendgrid APIs nodes.
                </div>
              </div>
              <div className="flex gap-2">
                <Smartphone className="size-5 text-primary shrink-0" />
                <div>
                  <strong className="text-foreground block">SMS Text Messages</strong>
                  Dispatches direct cellular texts (OPay verification fail notification alerts). Flat API charge: ₦4.20 per unit.
                </div>
              </div>
            </div>
          </div>

        </div>
      ) : (
        <div className="space-y-6">
          {/* Logs search filter */}
          <div className="bg-card rounded-2xl p-6 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search sent message logs title or target..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
              />
            </div>
          </div>

          {/* Logs list table */}
          <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto text-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Message ID</th>
                    <th className="p-4">Title / Headline</th>
                    <th className="p-4">Target Recipient</th>
                    <th className="p-4">Dispatch Channel</th>
                    <th className="p-4">Date Sent</th>
                    <th className="p-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-sans font-medium text-foreground">
                  {filteredLogs.map(l => (
                    <tr key={l.id} className="hover:bg-muted/10 transition-all">
                      <td className="p-4 font-mono text-muted-foreground">{l.id}</td>
                      <td className="p-4">
                        <div>
                          <span className="font-semibold block">{l.title}</span>
                          <span className="text-sm text-muted-foreground block truncate max-w-sm">{l.message}</span>
                        </div>
                      </td>
                      <td className="p-4 text-muted-foreground">{l.targetGroup}</td>
                      <td className="p-4">
                        <span className="bg-secondary text-primary border-none px-2 py-0.5 rounded text-xs font-semibold">
                          {l.channel}
                        </span>
                      </td>
                      <td className="p-4 text-muted-foreground">{new Date(l.timestamp).toLocaleDateString()}</td>
                      <td className="p-4">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          l.status === 'Sent' ? 'bg-emerald-50 text-emerald-700' :
                          l.status === 'Scheduled' ? 'bg-blue-50 text-blue-700' : 'bg-rose-50 text-rose-700'
                        }`}>
                          {l.status === 'Sent' ? (
                            <CheckCircle className="size-3 text-emerald-500" />
                          ) : l.status === 'Scheduled' ? (
                            <Calendar className="size-3 text-blue-500" />
                          ) : (
                            <XCircle className="size-3 text-rose-500" />
                          )}
                          {l.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
