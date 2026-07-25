import { apiRequest } from "@/lib/apiClient"

export type LedgerBucket = "PENDING" | "AVAILABLE" | "BONUS"

export interface WalletAdjustmentTransaction {
  uuid: string
  type: string
  description: string | null
  reference_type: string | null
  reference_id: number | null
  initiated_by: number | null
  created_at: string | null
}

export interface AdjustWalletPayload {
  bucket: LedgerBucket
  amount_kobo: number
  reason: string
  approver_admin_uuid?: string
}

function adjust(walletUuid: string, payload: AdjustWalletPayload, idempotencyKey: string): Promise<WalletAdjustmentTransaction> {
  const body: Record<string, unknown> = {
    bucket: payload.bucket,
    amount_kobo: payload.amount_kobo,
    reason: payload.reason,
  }
  if (payload.approver_admin_uuid) {
    body.approver_confirmation = { admin_uuid: payload.approver_admin_uuid }
  }
  return apiRequest<WalletAdjustmentTransaction>(`/admin/wallets/${walletUuid}/adjust`, {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body,
  })
}

export const walletApi = { adjust }
