// Maps the admin's internal "tab" identifiers (still used for badge lookups
// and cross-page navigation callbacks) to real, bookmarkable URL paths.
export const TAB_ROUTES: Record<string, string> = {
  Dashboard: '/dashboard',
  'Platform Analytics': '/analytics/platform',
  'Revenue Analytics': '/analytics/revenue',
  'User Growth': '/analytics/user-growth',
  Workers: '/workers',
  'Worker Verification': '/workers/verification',
  'Worker Groups': '/workers/groups',
  Tasks: '/tasks',
  'Task Categories': '/tasks/categories',
  'Task Types': '/tasks/types',
  'Task Assignments': '/tasks/assignments',
  'Task Submissions': '/tasks/submissions',
  'Submission Review': '/submissions/review',
  Wallet: '/wallet',
  'Wallet Transactions': '/wallet/transactions',
  Withdrawals: '/withdrawals',
  Bonuses: '/incentives/bonuses',
  Achievements: '/incentives/achievements',
  Levels: '/incentives/levels',
  Leaderboards: '/incentives/leaderboards',
  'Referral Program': '/incentives/referral-program',
  Announcements: '/communications/announcements',
  'Support Tickets': '/communications/support-tickets',
  Reports: '/system/reports',
  'Audit Logs': '/system/audit-logs',
  'Activity Logs': '/system/activity-logs',
  'Roles & Permissions': '/system/roles-permissions',
  Admins: '/system/admins',
  Settings: '/system/settings',
  Queues: '/system/queues',
  Integrations: '/system/integrations',
};

export function pathForTab(tab: string): string {
  return TAB_ROUTES[tab] ?? TAB_ROUTES.Dashboard;
}
