import { apiRequest, apiRequestPaginated, getStoredToken, type PaginatedResult } from "@/lib/apiClient"

export type KycStatus = "PENDING" | "APPROVED" | "REJECTED"

export interface KycSubmission {
  uuid: string
  id_type: string
  id_number: string
  status: KycStatus
  rejection_reason: string | null
  submitted_at: string | null
  reviewed_at: string | null
  worker: {
    uuid: string
    username: string | null
    email: string
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "https://taskfarm.bitrahq.com/api/v1"

function list(params?: { status?: KycStatus; page?: number }): Promise<PaginatedResult<KycSubmission[]>> {
  const query = new URLSearchParams()
  if (params?.status) query.set("status", params.status)
  if (params?.page) query.set("page", String(params.page))
  const suffix = query.toString() ? `?${query.toString()}` : ""
  return apiRequestPaginated<KycSubmission[]>(`/admin/kyc${suffix}`)
}

function show(uuid: string): Promise<KycSubmission> {
  return apiRequest<KycSubmission>(`/admin/kyc/${uuid}`)
}

function documentUrl(uuid: string): string {
  return `${API_BASE_URL}/admin/kyc/${uuid}/document`
}

async function fetchDocumentBlob(uuid: string): Promise<string> {
  const token = getStoredToken()
  const response = await fetch(documentUrl(uuid), {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  if (!response.ok) throw new Error("Failed to load document.")
  const blob = await response.blob()
  return URL.createObjectURL(blob)
}

function approve(uuid: string): Promise<KycSubmission> {
  return apiRequest<KycSubmission>(`/admin/kyc/${uuid}/approve`, { method: "POST" })
}

function reject(uuid: string, reason: string): Promise<KycSubmission> {
  return apiRequest<KycSubmission>(`/admin/kyc/${uuid}/reject`, { method: "POST", body: { reason } })
}

export const kycApi = { list, show, fetchDocumentBlob, approve, reject }
