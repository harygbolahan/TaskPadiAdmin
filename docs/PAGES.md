# TaskFarmAdmin — Page Directory

Sidebar tab → component mapping and page tabs live in [App.tsx](../src/App.tsx). All 28 page components under `src/pages/` are wired to live backend APIs (`src/lib/api/*`) — none read from `src/data/mockData.ts` anymore. Three sections (`Support Tickets`, `API Logs`, `System Health`) are rendered inline in `App.tsx` rather than as separate page files; the first two still use local mock state.

## Auth

| Page | File | Purpose |
|---|---|---|
| Login | [LoginPage.tsx](../src/pages/LoginPage.tsx) | Admin sign-in screen (email/username + password), delegates to `AuthContext`. |

## Dashboard & Analytics

| Page | File | Purpose |
|---|---|---|
| Dashboard | [DashboardHome.tsx](../src/pages/DashboardHome.tsx) | Landing page: auto-refreshing widgets (users, tasks, withdrawals, system health, wallet), top workers, merged recent-activity feed. |
| Revenue Analytics | [RevenueAnalytics.tsx](../src/pages/RevenueAnalytics.tsx) | Platform fee/cost-side financials from ledger postings and payouts (fees used as a revenue proxy since there's no advertiser-billing domain). |
| User Growth | [UserGrowthAnalytics.tsx](../src/pages/UserGrowthAnalytics.tsx) | Signup/activation trends from the worker-growth report, recent-signup sample, KYC-approved counts. |
| Reports | [Reports.tsx](../src/pages/Reports.tsx) | Preview 8 report types (financial, worker growth, task performance, etc.) and queue CSV exports processed on a background queue. |

## Workers

| Page | File | Purpose |
|---|---|---|
| Workers | [WorkerManagement.tsx](../src/pages/WorkerManagement.tsx) | Worker directory: profiles, standing, risk events, devices, bank/social accounts, wallet, assignments, submissions, withdrawals, account status actions. |
| Worker Verification | [WorkerVerification.tsx](../src/pages/WorkerVerification.tsx) | KYC review — approve/reject submitted ID documents with a reason. |
| Worker Groups | [WorkerGroups.tsx](../src/pages/WorkerGroups.tsx) | Manually-managed worker cohorts with multiplier/min-tasks/XP-bonus config (not yet applied to reward calculations) and member add/remove. |

## Tasks

| Page | File | Purpose |
|---|---|---|
| Tasks | [TaskManagement.tsx](../src/pages/TaskManagement.tsx) | Task marketplace: listings and lifecycle (draft/scheduled/live/paused/etc.), List and Matrix views. |
| Task Categories | [TaskCategories.tsx](../src/pages/TaskCategories.tsx) | Task routing taxonomy — name, slug, icon, sort order; create/edit/deactivate. |
| Task Types | [TaskTypes.tsx](../src/pages/TaskTypes.tsx) | Metadata (name, description, icon, platform) for the 9 fixed backend task-type codes. |
| Task Assignments | [TaskAssignments.tsx](../src/pages/TaskAssignments.tsx) | Live task slot reservations per worker/task with real-time expiry countdowns, filterable by status/worker/task. |
| Task Submissions | [TaskSubmissions.tsx](../src/pages/TaskSubmissions.tsx) | Manual verification queue — audit proof screenshots, approve/reject payouts, tabbed by status. |
| Submission Review | [SubmissionReview.tsx](../src/pages/SubmissionReview.tsx) | Step-by-step interactive review station for individual submissions with zoomable proof viewer and approve/reject/escalate actions. |

## Wallet & Payouts

| Page | File | Purpose |
|---|---|---|
| Wallet | [WalletManager.tsx](../src/pages/WalletManager.tsx) | Search workers, view live wallet snapshot (available/pending/bonus), post manual credit/debit ledger adjustments. |
| Wallet Transactions | [WalletTransactions.tsx](../src/pages/WalletTransactions.tsx) | Ledger explorer — browse chart-of-accounts entries by account type, verify system-wide balance reconciliation. |
| Withdrawals | [Withdrawals.tsx](../src/pages/Withdrawals.tsx) | Approve/reject/retry bank settlement withdrawals across statuses; manages the bank registry. |

## Gamification & Growth

| Page | File | Purpose |
|---|---|---|
| Bonuses | [Bonuses.tsx](../src/pages/Bonuses.tsx) | Configure the worker daily streak XP bonus and max streak days. |
| Achievements | [AchievementsPage.tsx](../src/pages/AchievementsPage.tsx) | Badge definitions and monthly milestone payout rules (unlock metric, threshold, XP reward). |
| Levels | [LevelsConfig.tsx](../src/pages/LevelsConfig.tsx) | XP-per-level thresholds and XP earning rules (per-task XP, naira-per-bonus-XP, admin XP grant cap). |
| Leaderboards | [Leaderboards.tsx](../src/pages/Leaderboards.tsx) | Rank workers by XP or task volume, filterable by join-date period. |
| Referral Program | [ReferralProgram.tsx](../src/pages/ReferralProgram.tsx) | Monitor referral outcomes (Pending/Qualified/Rewarded/Void); void or restore fraudulent referrals. |

## Communications

| Page | File | Purpose |
|---|---|---|
| Announcements | [AnnouncementsManager.tsx](../src/pages/AnnouncementsManager.tsx) | Compose and dispatch platform-wide broadcasts (in-app/email/push); lists sent/scheduled broadcasts. |
| Support Tickets | inline in [App.tsx](../src/App.tsx) | Worker support ticket queue with resolve action. **Still backed by local mock state**, not a real API. |

## Operations & System

| Page | File | Purpose |
|---|---|---|
| Reports | see Dashboard & Analytics above | |
| Audit Logs | [AuditLogs.tsx](../src/pages/AuditLogs.tsx) | Append-only, filterable (action prefix, date range) trail of admin actions written by the backend. |
| Activity Logs | [ActivityLogs.tsx](../src/pages/ActivityLogs.tsx) | Worker activity timeline — level ups, XP grants, badge unlocks, milestones, withdrawal requests, signups. |
| Queues | [QueuesMonitor.tsx](../src/pages/QueuesMonitor.tsx) | Aggregate queued/failed job counts from the system_health widget. No per-job list/retry endpoint exists yet. |
| System Health | inline `SystemHealthPanel` in [App.tsx](../src/App.tsx) | Live queue depth, failed-job count, webhook backlog from the same dashboard widget as Queues. |
| API Logs | inline in [App.tsx](../src/App.tsx) | HTTP request log table (method, endpoint, status, latency, IP). **Still backed by local mock state**, not a real API. |
| Integrations | [Integrations.tsx](../src/pages/Integrations.tsx) | External task-supply sources (webhook secrets/API keys) — tabs for Sources, Webhook Inbox, Inbound Campaigns. |

## Admin & Access Control

| Page | File | Purpose |
|---|---|---|
| Roles & Permissions | [RolesPermissions.tsx](../src/pages/RolesPermissions.tsx) | RBAC matrix editor mapping roles to permission strings; each toggle backed by a real `Gate::authorize()` check. `super_admin` is locked. |
| Admins | [AdminsPage.tsx](../src/pages/AdminsPage.tsx) | System administrators directory — invite accounts, assign roles, deactivate access (one-way). |
| Settings | [Settings.tsx](../src/pages/Settings.tsx) | System settings tabs (General/Referral/Security/Providers/Api). Only the onboarding-required kill-switch is live-wired; other fields are local UI state, not yet persisted. |

## Notes on data-source status

- **Mock/stub still in play:** Support Tickets tab, API Logs tab (both inline in `App.tsx`), and most of the Settings tabs besides the onboarding kill-switch.
- **Known backend gaps called out in code comments:** Queues has no per-job list/retry endpoint; Worker Groups can't fetch a full membership roster from the backend so "recently added" members are tracked client-side.
- Everything else listed above reads/writes through `src/lib/api/*` against the live backend.
