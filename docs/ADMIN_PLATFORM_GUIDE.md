# TaskPadiAdmin — Admin Platform Guide

TaskPadiAdmin is the operations console for Taskpadi: it's how staff manage workers, publish and moderate tasks, review proof-of-completion submissions, approve payouts, tune the rewards/gamification system, and monitor platform health. There's no URL routing inside the app — the sidebar switches between pages within one screen.

This guide covers every page reachable from the sidebar, grouped the same way the sidebar groups them, plus a **Known Limitations** section at the end — read that before relying on a feature that isn't listed as fully live.

---

## Core Operations

### Dashboard
The landing screen — a read-only, auto-refreshing (every 60s) command center. Widget tiles cover the review queue, withdrawal queue, workers active today, live tasks, payout health, and risk alerts, plus a 7-day earnings sparkline, a per-queue depth breakdown, a merged recent-activity feed, and a Top Workers preview. **Click any tile to jump straight to the relevant management page** (e.g. the Review Queue tile opens Task Submissions).

### Workers
The worker directory and account-management console.
- Search/filter by standing, account status, or level; switch between card and table view.
- **Bulk actions:** select multiple workers to Suspend, Reactivate, or Resend Password Reset in one action.
- Click a worker to open a 9-tab detail drawer: Overview, Assignments, Submissions, Withdrawals, Risk Events, Devices, Bank Accounts, Social Accounts, Wallet.
- From the drawer: **Suspend / Reactivate / Ban** the account (reason required), **Freeze / Unfreeze** their wallet, **Adjust risk score** (with a reason, optionally changing their standing), resend verification email or password reset, manually verify a social account, or override a flagged bank-account mismatch.

### Worker Verification (KYC)
The identity-verification review queue.
- Filter by status (Pending / Approved / Rejected / All), search.
- Open a request to view the submitted ID document image plus applicant details.
- **Approve & Verify KYC**, or **Reject** with a required note explaining why.

### Worker Groups *(not currently on the sidebar — see Known Limitations)*
Manually-managed worker cohorts. Create/edit/deactivate a group, and add/remove individual worker members by search. Each group has a reward multiplier, minimum-tasks requirement, and XP bonus — **these are stored for future use only and don't currently affect real payouts, XP, or rewards.**

---

## Analytics & Insights

### Revenue Analytics
Financial performance view: ledger-based financial summary, payout SLA, a ledger-balanced/drift banner, and an earnings trend chart, filterable by date range. Read-only. Since the platform has no advertiser-billing model, this uses platform fees as the "revenue" proxy rather than advertiser income.

### User Growth
Worker acquisition trends: signups, KYC-approval conversion, and country distribution, filterable by date range. Read-only.

---

## Campaigns & Tasks

### Tasks
Create and manage task campaigns (the paid microtasks workers complete).
- Search/filter by status, type, category.
- **Create Task:** category, type, title, instructions, target URL, reward amount, total slots, max claims per worker, expiry.
- Per task: **Pause/Resume**, **Cancel** (refunds unused slots), **Extend Expiry**, **Raise Slots** (add more capacity).

### Task Categories
Manage the category taxonomy tasks are filed under: create/edit (name, slug, icon, sort order), enable/disable.

### Task Types
Manage the fixed catalog of task-type codes (e.g. Instagram Follow, TikTok Follow, Telegram Join): create/edit metadata for each, enable/disable. The type codes themselves are fixed by the backend — you're managing display metadata for the ones not yet in use.

### Task Assignments
A live, read-only feed of individual worker↔task claims with real-time expiry countdowns. Filter by status (Active/Submitted/Completed/Expired/Abandoned/Rejected-final), worker, or task. This is a monitoring page — no actions are taken here.

### Task Submissions
The main proof-of-completion moderation queue.
- Filter by status tab (Pending / Approved / Rejected / Auto-Rejected / All), flagged-only, or SLA-breached-only.
- Open a submission — this **claims** it (a soft lock so two reviewers don't collide) — to view the proof screenshot(s).
- **Approve**, **Reject** (reason code + note), or **Escalate** (with a note). Closing the drawer releases the claim.
- Multi-select for **Bulk Approve** / **Bulk Reject**.

### Submission Review
A "fast-track" alternate interface over the exact same submission queue — reviews the pending queue one item at a time, auto-advancing after each decision (Approve / Reject with reason / Escalate). No filters or bulk actions; use Task Submissions instead when you need those.

---

## Financials & Wallets

### Wallet
Manual wallet-adjustment tool for a single worker (goodwill credits, corrections — anything outside the normal task-reward/withdrawal flow).
**Flow:** search a worker → view their live wallet snapshot (Available/Pending/Bonus) → enter an amount, choose Credit or Debit and which bucket, give a reason → submit. **Large adjustments require dual control** — the system will ask for a second approving admin's ID before it goes through.

### Wallet Transactions
The ledger explorer: a balanced/drift reconciliation banner up top, then browse accounts by type (Pending/Available/Bonus/System) or search by worker name, and drill into an account's individual entries. Read-only — post adjustments from the **Wallet** page instead.

### Withdrawals
The payout queue — the core financial-ops screen.
- **Queue tab:** filter by status (Pending Review / Approved / Processing / Paid / Failed / Rejected / Reversed / All) or SLA-aged-only. **Approve** a request (triggers the real payout), **Reject** or **Abandon** with a reason, **Retry** a failed payout, or select multiple pending items for **Bulk Approve**.
- **Banks tab:** view the settlement-bank registry, **Activate/Deactivate** a bank, or **Refresh Bank Registry** to re-sync from the provider list.

---

## Incentives & Gamification

### Bonuses & Streaks
Configure the daily-login streak bonus: set the XP step per day and the maximum streak cap, with a live preview of the first 7 days' progression, then **Save**.

### Achievements
Two tabs:
- **Badges** — one-time unlockable achievements. Create a badge: code, name, description, unlock metric (tasks completed, referrals, streak days, approval rate, etc.), threshold, XP reward, and cash bonus.
- **Milestones** — recurring monthly targets. Create one: code, title, metric, monthly target, and cash reward.

*(Editing or deactivating an existing badge/milestone isn't available in the UI yet — only creating new ones.)*

### Levels Configuration
Edit the XP-level ladder (add/remove thresholds — must stay strictly increasing) and the XP-earning rules: XP per task, ₦-per-bonus-XP conversion rate, and the maximum XP an admin can manually grant. Two independent Save actions (levels, and rules).

### Leaderboards
Ranked worker leaderboard by XP or by tasks-completed, with Today/Week/Month/All-Time period tabs and a top-3 podium view. Read-only.

> Note: the period tabs filter by **when the worker joined**, not by activity within that period — it's not a true rolling weekly/monthly reset.

### Referral Program
Monitor and moderate referrals: filter by status (Pending/Qualified/Rewarded/Void), search, **Void** a referral with a reason (or **Restore** a voided one), and see a Top 5 Referrers panel. Referral commission *rates* themselves are configured under **Settings**, not here.

---

## Communications

### Announcements
Compose and send broadcast messages to workers.
**Flow:** write a title + body → pick channels (In-app Banner / Email / Push) → send immediately or schedule → track delivery status (Sent/Sending/Scheduled/Failed) in the history list below.

### Support Tickets ⚠️
*(See Known Limitations — this page is not backed by real data yet.)*

---

## System Administration

### Reports Suite
Generate on-demand reports (financial summary, worker growth, task performance, reviewer performance, withdrawal/payout, referral program, risk/abuse, integration supply).
**Flow:** pick a report type and date range → **Generate** → preview inline once ready, or browse the paginated history of past runs (Queued/Generating/Ready/Failed/Too Large) → **Download** a ready report.

### Activity Logs
A read-only worker-activity timeline distinct from Audit Logs — level-ups, XP grants, badge unlocks, milestones, withdrawal requests, and signups. Filter by event name.

### Roles & Permissions
View existing admin roles and the full permission catalog; **Create Role** by picking a code, name, and a checklist of permissions.

*(Editing an existing role's permissions, or deleting a role, isn't available in the UI yet — only creating new roles. `super_admin` can't be edited at all, by design.)*

### Admins
The administrator directory. View existing admins with their role badges; **Invite Administrator** (email, name, password, role assignment).

*(There's no deactivate button in the UI yet for an existing admin, even though the backend supports it.)*

### Settings
Platform-wide configuration, across four tabs: General & Platform, Payouts & Gateways, Security & KYC, and Task & Auto-Approve Rules. Each field saves independently — minimum/maximum withdrawal amount, KYC threshold, task auto-approve ceiling, referral commission schedule, and the worker-onboarding requirement kill-switch all live here.

### System Health / Queues
Two sidebar entries that currently show the **same** underlying telemetry (queued/failed job counts, webhook backlog, per-queue depth) — System Health as KPI tiles, Queues with an added table view. Manual **Refresh** button on both. Read-only.

---

## Known Limitations

Read this before documenting or relying on the pages below as fully functional — they either aren't wired to real data yet, or have a real backend feature with no UI to use it.

| Area | Status |
|---|---|
| **Support Tickets** | Entirely mock — a hardcoded 3-ticket list with no backend behind it. "Resolve Ticket" only changes local state; it doesn't persist and reverts on refresh. Do not use this for real ticket tracking yet. |
| **Audit Logs** | Renders from a local mock fixture, not the real audit trail. It's also not currently on the sidebar. A real audit-log API and backend trail exist — this page just isn't wired to them. |
| **API Logs** | Same as Audit Logs — mock data, not on the sidebar, and no real backend endpoint exists for this yet at all. |
| **Integrations** (Sources / Webhook Inbox / Inbound Campaigns) | The visible page is a hardcoded decoy (fake providers, a "Test Ping" that always succeeds without calling anything) and isn't on the sidebar. A fully-built real integrations API exists server-side but has no UI at all currently — this is the single biggest "built but not exposed" gap in the app. |
| **Worker Groups** | Fully functional and connected to the real backend — it's simply missing from the sidebar, so there's currently no way to reach it through normal navigation. |
| **Settings kill-switches** | The backend has a kill-switches endpoint; no Settings tab currently exposes it. |
| **Roles & Permissions / Admins / Achievements** | Each has real backend support for editing/deactivating existing records, but the current UI only supports creating new ones (see each section above for specifics). |
| **Leaderboards period filter** | Filters by worker join date, not by in-period activity — see the note above. |
| **System Health vs. Queues** | Genuinely duplicate — both pages show the identical underlying widget. |

If you need any of these for day-to-day operations, flag it to engineering rather than assuming the on-screen data or action is real.
