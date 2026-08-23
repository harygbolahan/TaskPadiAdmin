import { apiRequest } from "@/lib/apiClient"

export interface Tutorial {
  uuid: string
  title: string
  slug: string
  content_type: "video" | "image" | "text"
  media_url: string | null
  body: string | null
  sort_order: number
  is_active: boolean
  created_at: string | null
}

function list(): Promise<Tutorial[]> {
  return apiRequest<Tutorial[]>("/admin/tutorials")
}

export interface CreateTutorialPayload {
  title: string
  content_type: "video" | "image" | "text"
  media_url?: string | null
  body?: string | null
  sort_order?: number
}

function create(payload: CreateTutorialPayload): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>("/admin/tutorials", { method: "POST", body: payload })
}

export interface UpdateTutorialPayload {
  title?: string
  content_type?: "video" | "image" | "text"
  media_url?: string | null
  body?: string | null
  sort_order?: number
  is_active?: boolean
}

function update(uuid: string, payload: UpdateTutorialPayload): Promise<{ uuid: string }> {
  return apiRequest<{ uuid: string }>(`/admin/tutorials/${uuid}`, { method: "PUT", body: payload })
}

function deactivate(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/tutorials/${uuid}/deactivate`, { method: "POST" })
}

function activate(uuid: string): Promise<{ uuid: string; is_active: boolean }> {
  return apiRequest<{ uuid: string; is_active: boolean }>(`/admin/tutorials/${uuid}/activate`, { method: "POST" })
}

function destroy(uuid: string): Promise<void> {
  return apiRequest<void>(`/admin/tutorials/${uuid}/delete`, { method: "POST" })
}

export const tutorialApi = {
  list,
  create,
  update,
  deactivate,
  activate,
  destroy,
}
