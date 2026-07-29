// const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "https://taskfarm.bitrahq.com/api/v1"

const API_BASE_URL = "https://taskfarm.bitrahq.com/api/v1"
const TOKEN_STORAGE_KEY = "tfa_auth_token"

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
}

export interface ApiFieldErrors {
  [field: string]: string[]
}

interface ApiErrorShape {
  code: string
  message: string
  errors?: ApiFieldErrors | null
}

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly errors?: ApiFieldErrors | null

  constructor(shape: ApiErrorShape, status: number) {
    super(shape.message)
    this.name = "ApiError"
    this.code = shape.code
    this.status = status
    this.errors = shape.errors
  }

  fieldError(field: string): string | undefined {
    return this.errors?.[field]?.[0]
  }
}

type ApiEnvelope<T> = { success: true; data: T } | { success: false; error: ApiErrorShape }

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"
  body?: unknown
  auth?: boolean
  headers?: Record<string, string>
}

type UnauthorizedHandler = () => void

let onUnauthorized: UnauthorizedHandler | null = null

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler
}

interface EnvelopeMeta {
  next_cursor?: string | null
  [key: string]: unknown
}

export interface PaginatedResult<T> {
  data: T
  nextCursor: string | null
  meta: EnvelopeMeta
}

async function performRequest<T>(path: string, options: RequestOptions): Promise<{ data: T; meta: EnvelopeMeta }> {
  const { method = "GET", body, auth = true, headers: extraHeaders } = options

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...extraHeaders,
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json"
  }

  if (auth) {
    const token = getStoredToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (response.status === 204) {
    return { data: undefined as T, meta: {} }
  }

  const json = (await response.json().catch(() => null)) as (ApiEnvelope<T> & { meta?: EnvelopeMeta }) | null

  if (!response.ok || json === null || !json.success) {
    const shape: ApiErrorShape = json && !json.success
      ? json.error
      : { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." }

    if (response.status === 401) {
      setStoredToken(null)
      onUnauthorized?.()
    }

    throw new ApiError(shape, response.status)
  }

  return { data: json.data, meta: json.meta ?? {} }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { data } = await performRequest<T>(path, options)
  return data
}

export async function apiRequestPaginated<T>(path: string, options: RequestOptions = {}): Promise<PaginatedResult<T>> {
  const { data, meta } = await performRequest<T>(path, options)
  return { data, nextCursor: meta.next_cursor ?? null, meta }
}
