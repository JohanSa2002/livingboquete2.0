import type { H3Event } from 'h3'

// Submissions per client IP, kept in memory like the login throttle: on Vercel
// each warm instance counts on its own, so this is a brake on floods (every
// lead also sends an email), not a hard global limit.
const MAX_LEADS = 5
const WINDOW_MS = 10 * 60 * 1000
const recent = new Map<string, number[]>()

// Records one submission and returns 0, or, when the client is over the limit,
// the seconds until it may try again.
export function takeLeadSlot(event: H3Event): number {
  const now = Date.now()
  const live = (times: number[]) => times.filter(t => now - t < WINDOW_MS)

  // Forget idle clients once the map grows, so it can't grow without bound.
  if (recent.size > 1000) {
    for (const [ip, times] of recent) if (!live(times).length) recent.delete(ip)
  }

  const key = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  const times = live(recent.get(key) ?? [])
  if (times.length >= MAX_LEADS) return Math.ceil((times[0]! + WINDOW_MS - now) / 1000)
  recent.set(key, [...times, now])
  return 0
}
