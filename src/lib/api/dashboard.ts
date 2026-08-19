import { apiRequest } from "@/lib/apiClient"

export interface Money {
  kobo: number
  formatted: string
  currency: string
}

export interface ReviewQueueWidget {
  pending_count: number
  oldest_age_seconds: number | null
  sla_breaches: number
}

export interface WithdrawalQueueWidget {
  pending_count: number
  total_held: Money
}

export interface WorkersTodayWidget {
  signups: number
  dau: number
  verified_bank_conversions: number
}

export interface TasksLiveWidget {
  live_count: number
  open_slots: number
  fill_rate: number
}

export interface PayoutHealthWidget {
  sent_over_threshold: number
  failed_today: number
  provider_balance: number | null
}

export interface EarningsFlowWidget {
  approved_today: Money
  released_today: Money
  withdrawn_today: Money
  sparkline: { date: string; approved_kobo: number }[]
}

export interface RiskAlertsWidget {
  new_high_or_critical_24h: number
}

export interface SystemHealthWidget {
  queue_depths: Record<string, number>
  failed_jobs: number
  webhook_backlog: number
}

interface WidgetResponseMap {
  review_queue: ReviewQueueWidget
  withdrawal_queue: WithdrawalQueueWidget
  workers_today: WorkersTodayWidget
  tasks_live: TasksLiveWidget
  payout_health: PayoutHealthWidget
  earnings_flow: EarningsFlowWidget
  risk_alerts: RiskAlertsWidget
  system_health: SystemHealthWidget
}

export type WidgetKey = keyof WidgetResponseMap

export interface WidgetDateRange {
  date_from?: string
  date_to?: string
}

function widget<K extends WidgetKey>(key: K, range: WidgetDateRange = {}): Promise<WidgetResponseMap[K]> {
  const query = new URLSearchParams()
  if (range.date_from) query.set("date_from", range.date_from)
  if (range.date_to) query.set("date_to", range.date_to)
  const suffix = query.toString()
  return apiRequest<WidgetResponseMap[K]>(`/admin/dashboard/widgets/${key}${suffix ? `?${suffix}` : ""}`)
}

export interface DashboardWidgets {
  review_queue: ReviewQueueWidget
  withdrawal_queue: WithdrawalQueueWidget
  workers_today: WorkersTodayWidget
  tasks_live: TasksLiveWidget
  payout_health: PayoutHealthWidget
  earnings_flow: EarningsFlowWidget
  risk_alerts: RiskAlertsWidget
  system_health: SystemHealthWidget
}

async function all(range: WidgetDateRange = {}): Promise<DashboardWidgets> {
  const [review_queue, withdrawal_queue, workers_today, tasks_live, payout_health, earnings_flow, risk_alerts, system_health] =
    await Promise.all([
      widget("review_queue"),
      widget("withdrawal_queue"),
      widget("workers_today", range),
      widget("tasks_live"),
      widget("payout_health", range),
      widget("earnings_flow", range),
      widget("risk_alerts", range),
      widget("system_health"),
    ])
  return { review_queue, withdrawal_queue, workers_today, tasks_live, payout_health, earnings_flow, risk_alerts, system_health }
}

export const dashboardApi = { widget, all }
