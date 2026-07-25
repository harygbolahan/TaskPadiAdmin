import React, { useState, useEffect } from 'react';
import {
  Search,
  Bell,
  Sun,
  Moon,
  Server,
  Zap,
  Check,
  Menu,
  Loader2
} from 'lucide-react';
import { dashboardApi, type SystemHealthWidget } from '@/lib/api/dashboard';
import { withdrawalApi } from '@/lib/api/withdrawal';

// Import Types
import type {
  Worker,
  Task,
  Submission,
  AuditLog,
  ApiLog
} from './types/admin';

// Import Mock Data
import {
  initialWorkers,
  initialTasks,
  initialSubmissions,
  initialAuditLogs,
  initialApiLogs
} from './data/mockData';

// Import Sub Pages
import DashboardHome from './pages/DashboardHome';
import WorkerManagement from './pages/WorkerManagement';
import TaskManagement from './pages/TaskManagement';
import TaskSubmissions from './pages/TaskSubmissions';

// New Sub Pages Imports
import WorkerVerification from './pages/WorkerVerification';
import WorkerGroups from './pages/WorkerGroups';
import TaskCategories from './pages/TaskCategories';
import TaskTypes from './pages/TaskTypes';
import TaskAssignments from './pages/TaskAssignments';
import SubmissionReview from './pages/SubmissionReview';
import WalletManager from './pages/WalletManager';
import WalletTransactions from './pages/WalletTransactions';
import Bonuses from './pages/Bonuses';
import AchievementsPage from './pages/AchievementsPage';
import LevelsConfig from './pages/LevelsConfig';
import Leaderboards from './pages/Leaderboards';
import Withdrawals from './pages/Withdrawals';
import ReferralProgram from './pages/ReferralProgram';
import AnnouncementsManager from './pages/AnnouncementsManager';
import Reports from './pages/Reports';
import AuditLogs from './pages/AuditLogs';
import ActivityLogs from './pages/ActivityLogs';
import RolesPermissions from './pages/RolesPermissions';
import AdminsPage from './pages/AdminsPage';
import SettingsPage from './pages/Settings';
import QueuesMonitor from './pages/QueuesMonitor';
import Integrations from './pages/Integrations';
import RevenueAnalytics from './pages/RevenueAnalytics';
import UserGrowthAnalytics from './pages/UserGrowthAnalytics';

// Sidebar component
import Sidebar from './components/Sidebar';
import { motion, AnimatePresence } from 'framer-motion';
import LoginPage from './pages/LoginPage';
import { useAuth } from '@/context/AuthContext';

export default function App() {
  const { status, user, logout } = useAuth();
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<string>('Dashboard');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Dark/Light Mode
  const [darkMode, setDarkMode] = useState(false);

  // Command palette search
  const [globalSearch, setGlobalSearch] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);

  // Overlay Quick Actions states
  const [isAnnounceModalOpen, setIsAnnounceModalOpen] = useState(false);
  const [announcementText, setAnnouncementText] = useState('');
  const [announceSuccess, setAnnounceSuccess] = useState(false);

  // Notifications state
  const [notifications, setNotifications] = useState([
    { id: '1', msg: '5 submissions pending manual KYC identity verification', read: false },
    { id: '2', msg: 'OPay Payout payout queue node latency warning: 120ms', read: false },
    { id: '3', msg: 'Sponsor Pepsi top-up deposit invoice completed: ₦250,000', read: true }
  ]);
  const [showNotifications, setShowNotifications] = useState(false);

  // Support Tickets State (Communications)
  const [supportTickets, setSupportTickets] = useState([
    { id: 'TCK-294', workerName: 'Mabrook Yusuf', subject: 'Withdrawal failed but balance debited', category: 'Payouts', message: 'I initiated a withdrawal of ₦15,000 to my Kuda Bank account, but the app crashed. The money was deducted but I did not receive credit. Please help!', status: 'Open', timestamp: '2026-07-19T01:10:00Z' },
    { id: 'TCK-842', workerName: 'Priya Sharma', subject: 'Instagram Task Verification Error', category: 'Tasks', message: 'The automated API checker says I did not follow the sponsor handle, but I did. I uploaded screenshot proof.', status: 'Open', timestamp: '2026-07-18T22:45:00Z' },
    { id: 'TCK-105', workerName: 'John Doe', subject: 'KYC Document upload failing', category: 'Security', message: 'I tried uploading my drivers license photo but it keeps returning a 413 error code. Is the size too large?', status: 'Resolved', timestamp: '2026-07-18T14:30:00Z' }
  ]);

  // Keyboard shortcut listener for Dark Mode toggling (Press 'd')
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'd' && e.target instanceof HTMLBodyElement) {
        setDarkMode(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Update HTML class when dark mode changes
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // ==========================================
  // State Initialization from Mock Data
  // ==========================================
  const [workers] = useState<Worker[]>(initialWorkers);
  const [tasks] = useState<Task[]>(initialTasks);
  const [submissions] = useState<Submission[]>(initialSubmissions);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(initialAuditLogs);
  const [apiLogs] = useState<ApiLog[]>(initialApiLogs);

  // Live pending-withdrawals count for the sidebar badge (was reading a
  // static mock fixture before, so it never reflected the real queue).
  const [pendingWithdrawalsCount, setPendingWithdrawalsCount] = useState(0);
  useEffect(() => {
    if (status !== 'authenticated') return;
    let cancelled = false;
    const refresh = () => {
      withdrawalApi
        .list({ status: 'PENDING_REVIEW', per_page: 1 })
        .then(({ pageInfo }) => { if (!cancelled) setPendingWithdrawalsCount(pageInfo?.total ?? 0); })
        .catch(() => {});
    };
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [status]);

  // ==========================================
  // Global Handlers
  // ==========================================
  const handleAddAuditLog = (log: AuditLog) => {
    setAuditLogs([log, ...auditLogs]);
  };

  // Broadcast announcement
  const triggerAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementText.trim()) return;

    handleAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Broadcast Announcement',
      details: `Dispatched operational alert to all workers: "${announcementText}"`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });

    setAnnounceSuccess(true);
    setAnnouncementText('');
    setTimeout(() => {
      setAnnounceSuccess(false);
      setIsAnnounceModalOpen(false);
    }, 2000);
  };

  // Support Resolver
  const handleResolveSupportTicket = (ticketId: string) => {
    setSupportTickets(supportTickets.map(t => t.id === ticketId ? { ...t, status: 'Resolved' } : t));
    
    const tck = supportTickets.find(t => t.id === ticketId);
    handleAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Resolve Support Ticket',
      details: `Resolved worker support ticket: ${ticketId} (${tck?.workerName})`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  if (status === 'guest') {
    return <LoginPage />;
  }

  return (
    <div className="flex h-screen bg-background text-foreground transition-colors duration-200 overflow-hidden font-sans">

      {/* ==========================================
          SIDEBAR NAVIGATION (Desktop)
          ========================================== */}
      <div className="hidden md:flex">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={(tab) => setActiveTab(tab as any)}
          submissions={submissions}
          pendingWithdrawalsCount={pendingWithdrawalsCount}
          supportTickets={supportTickets}
        />
      </div>

      {/* ==========================================
          SIDEBAR NAVIGATION (Mobile Drawer)
          ========================================== */}
      <AnimatePresence>
        {isMobileSidebarOpen && (
          <div className="fixed inset-0 z-[90] flex md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={() => setIsMobileSidebarOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              className="relative z-10 shadow-lg"
            >
              <Sidebar
                activeTab={activeTab}
                setActiveTab={(tab) => setActiveTab(tab as any)}
                submissions={submissions}
                pendingWithdrawalsCount={pendingWithdrawalsCount}
                supportTickets={supportTickets}
                isMobile
                onCloseMobile={() => setIsMobileSidebarOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==========================================
          MAIN CONTENT WORKSPACE Shell
          ========================================== */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        {/* ==========================================
            TOP NAVBAR
            ========================================== */}
        <header className="h-16 bg-card/80 backdrop-blur-sm border-b border-border px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">

          {/* Mobile menu trigger */}
          <button
            onClick={() => setIsMobileSidebarOpen(true)}
            className="p-2 -ml-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded-xl transition-all md:hidden shrink-0"
          >
            <Menu className="size-5" />
          </button>

          {/* Global Command palette search */}
          <div className="relative w-full max-w-sm hidden sm:block">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search earners, tasks..."
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setShowSearchResults(e.target.value.trim().length > 0);
              }}
              className="w-full pl-10 pr-4 py-2.5 border border-border rounded-xl text-sm bg-muted/50 text-foreground focus:outline-none focus:bg-card focus:border-primary focus:ring-4 focus:ring-primary/10 placeholder-muted-foreground/70 transition-all font-sans"
            />
            {/* Global Search simulated results */}
            {showSearchResults && (
              <div className="absolute top-12 left-0 w-full bg-card border border-border rounded-xl shadow-lg z-[80] overflow-hidden text-sm">
                <div className="bg-muted/40 px-3.5 py-2 border-b border-border font-semibold text-[11px] text-muted-foreground uppercase tracking-wide">
                  Earners Matches
                </div>
                {workers.filter(w => w.name.toLowerCase().includes(globalSearch.toLowerCase())).map(w => (
                  <div
                    key={w.id}
                    className="px-3.5 py-2.5 hover:bg-muted/40 cursor-pointer flex justify-between"
                    onClick={() => { setActiveTab('Workers'); setShowSearchResults(false); setGlobalSearch(''); }}
                  >
                    <span className="font-semibold">{w.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">{w.id}</span>
                  </div>
                ))}
                <div className="bg-muted/40 px-3.5 py-2 border-t border-b border-border font-semibold text-[11px] text-muted-foreground uppercase tracking-wide">
                  Marketplace Tasks
                </div>
                {tasks.filter(t => t.title.toLowerCase().includes(globalSearch.toLowerCase())).map(t => (
                  <div
                    key={t.id}
                    className="px-3.5 py-2.5 hover:bg-muted/40 cursor-pointer flex justify-between"
                    onClick={() => { setActiveTab('Tasks'); setShowSearchResults(false); setGlobalSearch(''); }}
                  >
                    <span className="font-semibold truncate max-w-[150px]">{t.title}</span>
                    <span className="font-mono text-xs text-muted-foreground">{t.id}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions & Indicators */}
          <div className="flex items-center gap-3 ml-auto">

            {/* Realtime indicators */}
            <div className="items-center gap-3 hidden lg:flex text-xs font-medium text-muted-foreground bg-muted/50 rounded-xl px-3.5 py-2">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                API latency: <strong className="text-foreground font-mono">14ms</strong>
              </span>
              <span className="text-border">•</span>
              <span className="flex items-center gap-1.5">
                <Server className="size-3.5" />
                Dispatch: <strong className="text-foreground font-mono">4,120/hr</strong>
              </span>
            </div>

            {/* Quick action button */}
            <button
              onClick={() => setIsAnnounceModalOpen(true)}
              className="bg-secondary text-secondary-foreground hover:bg-secondary/70 text-sm px-4 py-2.5 rounded-xl font-semibold flex items-center gap-1.5 transition-all shadow-xs"
            >
              <Zap className="size-4" />
              <span className="hidden sm:inline">Broadcast Alert</span>
            </button>

            {/* Dark mode toggle */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded-xl transition-all"
              title="Toggle theme (Press 'd')"
            >
              {darkMode ? <Sun className="size-4.5 text-amber-500" /> : <Moon className="size-4.5" />}
            </button>

            {/* Notifications panel drawer */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded-xl relative transition-all"
              >
                <Bell className="size-4.5" />
                {notifications.filter(n => !n.read).length > 0 && (
                  <span className="absolute top-1.5 right-1.5 bg-rose-500 size-2.5 rounded-full border-2 border-card" />
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-12 w-80 bg-card border border-border rounded-2xl shadow-lg z-[80] overflow-hidden text-sm font-sans">
                  <div className="px-4 py-3 border-b border-border font-semibold flex justify-between items-center text-foreground">
                    <span>Notifications ({notifications.filter(n => !n.read).length})</span>
                    <button
                      onClick={() => setNotifications(notifications.map(n => ({ ...n, read: true })))}
                      className="text-xs text-primary hover:underline font-semibold"
                    >
                      Clear unread
                    </button>
                  </div>
                  <div className="divide-y divide-border max-h-[240px] overflow-y-auto">
                    {notifications.map(n => (
                      <div key={n.id} className={`p-3.5 hover:bg-muted/30 transition-colors ${!n.read ? 'bg-secondary/20' : ''}`}>
                        <span className="text-foreground leading-relaxed block text-xs">{n.msg}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="flex items-center gap-2.5 pl-2">
              <div className="size-8 rounded-full bg-slate-900 border border-slate-700 text-white font-bold flex items-center justify-center text-xs shrink-0">
                {user ? `${user.first_name[0] ?? ''}${user.last_name[0] ?? ''}`.toUpperCase() : 'OP'}
              </div>
              <span className="text-sm font-semibold text-foreground hidden sm:inline">
                {user ? `${user.first_name} ${user.last_name}`.trim() : 'Operations'}
              </span>
              <button
                onClick={() => void logout()}
                className="text-xs font-semibold text-muted-foreground hover:text-foreground transition-all px-2 py-1 rounded-lg hover:bg-muted"
              >
                Log out
              </button>
            </div>

          </div>

        </header>

        {/* ==========================================
            ACTIVE VIEW CONTENTS
            ========================================== */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 bg-background">

          {activeTab === 'Dashboard' && (
            <DashboardHome
              setActiveTab={(tab) => setActiveTab(tab as any)}
            />
          )}

          {activeTab === 'Revenue Analytics' && (
            <RevenueAnalytics />
          )}

          {activeTab === 'User Growth' && (
            <UserGrowthAnalytics />
          )}

          {activeTab === 'Workers' && (
            <WorkerManagement
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Worker Verification' && (
            <WorkerVerification
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Worker Groups' && (
            <WorkerGroups
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Tasks' && (
            <TaskManagement
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Task Categories' && (
            <TaskCategories
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Task Types' && (
            <TaskTypes
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Task Assignments' && (
            <TaskAssignments />
          )}

          {activeTab === 'Task Submissions' && (
            <TaskSubmissions
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Submission Review' && (
            <SubmissionReview
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Wallet' && (
            <WalletManager
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Wallet Transactions' && (
            <WalletTransactions />
          )}

          {activeTab === 'Withdrawals' && (
            <Withdrawals
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Bonuses' && (
            <Bonuses
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Achievements' && (
            <AchievementsPage
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Levels' && (
            <LevelsConfig
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Leaderboards' && (
            <Leaderboards />
          )}

          {activeTab === 'Referral Program' && (
            <ReferralProgram
              onAddAuditLog={handleAddAuditLog}
              setActiveTab={setActiveTab}
            />
          )}

          {activeTab === 'Announcements' && (
            <AnnouncementsManager
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Support Tickets' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Support Tickets</h1>
                <p className="text-sm text-muted-foreground">Reconcile issues filed by digital workers, troubleshoot payouts, or reverse invalid bot penalties.</p>
              </div>

              <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        <th className="p-4">Ticket ID</th>
                        <th className="p-4">Earner / Worker</th>
                        <th className="p-4">Subject</th>
                        <th className="p-4">Category</th>
                        <th className="p-4">Message Log</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {supportTickets.map(ticket => (
                        <tr key={ticket.id} className="hover:bg-muted/20 transition-all font-sans font-medium text-foreground">
                          <td className="p-4 font-mono text-xs font-semibold text-muted-foreground">
                            {ticket.id}
                          </td>
                          <td className="p-4 font-semibold text-foreground">
                            {ticket.workerName}
                          </td>
                          <td className="p-4 font-semibold text-foreground">
                            {ticket.subject}
                          </td>
                          <td className="p-4">
                            <span className="bg-muted px-2 py-0.5 rounded-full text-xs font-semibold">
                              {ticket.category}
                            </span>
                          </td>
                          <td className="p-4 text-muted-foreground max-w-xs truncate" title={ticket.message}>
                            {ticket.message}
                          </td>
                          <td className="p-4">
                            <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                              ticket.status === 'Open'
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/20'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20'
                            }`}>
                              {ticket.status}
                            </span>
                          </td>
                          <td className="p-4 text-center">
                            {ticket.status === 'Open' ? (
                              <button
                                onClick={() => handleResolveSupportTicket(ticket.id)}
                                className="bg-primary hover:bg-primary/80 text-primary-foreground text-xs font-bold px-2.5 py-1.5 rounded-xl shadow-sm transition-all cursor-pointer"
                              >
                                Resolve Ticket
                              </button>
                            ) : (
                              <span className="text-emerald-500 font-semibold inline-flex items-center gap-0.5 text-xs">
                                <Check className="size-3.5" />
                                Resolved
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Reports' && (
            <Reports />
          )}

          {activeTab === 'Audit Logs' && (
            <AuditLogs />
          )}

          {activeTab === 'Activity Logs' && (
            <ActivityLogs />
          )}

          {activeTab === 'Roles & Permissions' && (
            <RolesPermissions
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'Admins' && (
            <AdminsPage />
          )}

          {activeTab === 'Settings' && (
            <SettingsPage
              onAddAuditLog={handleAddAuditLog}
            />
          )}

          {activeTab === 'System Health' && (
            <SystemHealthPanel />
          )}

          {activeTab === 'API Logs' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-heading font-semibold tracking-tight">API HTTP Request logs</h1>
                <p className="text-sm text-muted-foreground">Monitor webhook payload callbacks and microservices API requests history.</p>
              </div>

              <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        <th className="p-4">HTTP Method</th>
                        <th className="p-4">Endpoint</th>
                        <th className="p-4 text-center">Status</th>
                        <th className="p-4 text-right">Latency</th>
                        <th className="p-4">IP Address</th>
                        <th className="p-4">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm font-mono">
                      {apiLogs.map(log => (
                        <tr key={log.id} className="hover:bg-muted/20 transition-all">
                          <td className="p-4 font-bold text-primary">{log.method}</td>
                          <td className="p-4 font-semibold text-foreground">{log.endpoint}</td>
                          <td className="p-4 text-center">
                            <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${
                              log.statusCode < 400 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/20'
                            }`}>
                              {log.statusCode}
                            </span>
                          </td>
                          <td className="p-4 text-right text-muted-foreground">{log.latencyMs}ms</td>
                          <td className="p-4 text-muted-foreground">{log.ipAddress}</td>
                          <td className="p-4 text-muted-foreground font-sans">{new Date(log.timestamp).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Queues' && (
            <QueuesMonitor />
          )}

          {activeTab === 'Integrations' && (
            <Integrations />
          )}

        </div>

      </main>

      {/* ==========================================
          OVERLAYS & MODALS
          ========================================== */}
      {/* Broadcast Alert announcement modal */}
      {isAnnounceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden font-sans">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsAnnounceModalOpen(false)} />

          <div className="bg-card border border-border rounded-2xl shadow-lg w-full max-w-md p-7 relative z-10 mx-4">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary w-fit mb-3">
              <Zap className="size-5" />
            </div>
            <h3 className="text-lg font-heading font-semibold text-foreground mb-1.5">
              Broadcast System Announcement
            </h3>
            <p className="text-sm text-muted-foreground mb-5 leading-relaxed">
              Enter an operational text bulletin. This will immediately display in the banner header of all active earner web apps.
            </p>

            <form onSubmit={triggerAnnouncement} className="space-y-4">
              <textarea
                placeholder="e.g. OPay payments gateway undergoes scheduled maintenance from 3AM to 4AM WAT today. Please use Moniepoint or OPay alternative methods."
                rows={4}
                required
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                className="w-full border border-border p-3.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:bg-background focus:border-primary focus:ring-4 focus:ring-primary/10 placeholder-muted-foreground/60 transition-all"
              />

              {announceSuccess && (
                <div className="text-xs text-emerald-600 font-semibold">Announcement broadcast successfully!</div>
              )}

              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setIsAnnounceModalOpen(false)}
                  className="bg-muted hover:bg-muted/70 text-foreground text-sm font-semibold px-4 py-2.5 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-primary hover:bg-primary/85 text-primary-foreground text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer"
                >
                  Send Broadcast
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

function SystemHealthPanel() {
  const [widget, setWidget] = useState<SystemHealthWidget | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    dashboardApi.widget('system_health')
      .then(w => { if (!cancelled) setWidget(w); })
      .catch(() => { if (!cancelled) setError('Could not load system health.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const totalQueued = widget ? Object.values(widget.queue_depths).reduce((sum, n) => sum + n, 0) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-semibold tracking-tight">System Infrastructure Health</h1>
        <p className="text-sm text-muted-foreground">Live queue depth, failed-job count, and webhook backlog straight off the database — the same widget the Queues page uses.</p>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      {loading ? (
        <div className="text-center py-8"><Loader2 className="size-5 animate-spin text-primary inline" /></div>
      ) : widget && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-4xl font-sans">
          <div className="bg-card rounded-2xl p-6 shadow-sm space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-muted-foreground uppercase">Queued Jobs</span>
              <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 text-xs px-2 py-0.5 rounded-full font-semibold">Live</span>
            </div>
            <div className="text-lg font-bold font-mono text-foreground">{totalQueued.toLocaleString()} jobs</div>
          </div>
          <div className={`rounded-2xl p-6 shadow-sm space-y-2 ${widget.failed_jobs > 0 ? 'bg-rose-50/40 dark:bg-rose-950/10' : 'bg-card'}`}>
            <div className="flex justify-between items-center">
              <span className={`text-xs font-bold uppercase ${widget.failed_jobs > 0 ? 'text-rose-600' : 'text-muted-foreground'}`}>Failed Jobs</span>
            </div>
            <div className={`text-lg font-bold font-mono ${widget.failed_jobs > 0 ? 'text-rose-600' : 'text-foreground'}`}>{widget.failed_jobs.toLocaleString()}</div>
          </div>
          <div className="bg-card rounded-2xl p-6 shadow-sm space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-muted-foreground uppercase">Webhook Backlog</span>
            </div>
            <div className="text-lg font-bold font-mono text-foreground">{widget.webhook_backlog.toLocaleString()}</div>
          </div>
        </div>
      )}
    </div>
  );
}
