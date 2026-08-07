import Echo from "laravel-echo"
import Pusher from "pusher-js"

import { getStoredToken } from "@/lib/apiClient"

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "http://localhost:8000/api/v1"
const PUSHER_APP_KEY = import.meta.env.VITE_PUSHER_APP_KEY as string | undefined
const PUSHER_APP_CLUSTER = import.meta.env.VITE_PUSHER_APP_CLUSTER as string | undefined

declare global {
  interface Window {
    Pusher: typeof Pusher
  }
}

let echo: Echo<"pusher"> | null = null

/**
 * Laravel Echo, bearer-token authenticated (mirrors TaskFarm's echoClient.ts
 * exactly). Echo's default authorizer assumes cookie-based XHR/CSRF, which
 * doesn't apply to this Sanctum bearer-token API. Returns null when no
 * Pusher key is configured, so callers can treat live delivery as an
 * optional enhancement over the page's polling fallback.
 */
export function getEcho(): Echo<"pusher"> | null {
  if (echo) return echo
  if (!PUSHER_APP_KEY || !PUSHER_APP_CLUSTER) return null

  window.Pusher = Pusher

  echo = new Echo({
    broadcaster: "pusher",
    key: PUSHER_APP_KEY,
    cluster: PUSHER_APP_CLUSTER,
    forceTLS: true,
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: (error: Error | null, data: any) => void) => {
        const token = getStoredToken()

        fetch(`${API_BASE_URL}/broadcasting/auth`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ socket_id: socketId, channel_name: channel.name }),
        })
          .then((response) => (response.ok ? response.json() : Promise.reject(new Error("Broadcast auth failed"))))
          .then((data) => callback(null, data))
          .catch((err: unknown) => callback(err instanceof Error ? err : new Error(String(err)), null))
      },
    }),
  })

  return echo
}

export function disconnectEcho(): void {
  echo?.disconnect()
  echo = null
}
