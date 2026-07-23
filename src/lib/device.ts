const FINGERPRINT_STORAGE_KEY = "tfa_device_fingerprint"

export interface DeviceInfo {
  fingerprint: string
  platform: "WEB"
  name?: string
}

function generateFingerprint(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function getDeviceInfo(): DeviceInfo {
  let fingerprint = localStorage.getItem(FINGERPRINT_STORAGE_KEY)
  if (!fingerprint) {
    fingerprint = generateFingerprint()
    localStorage.setItem(FINGERPRINT_STORAGE_KEY, fingerprint)
  }

  return {
    fingerprint,
    platform: "WEB",
    name: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 120) : undefined,
  }
}
