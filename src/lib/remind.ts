import { createHmac, timingSafeEqual } from 'node:crypto'

/* Server only: checks that a request really comes from your database, and which addresses may be contacted. */
export type Job = { id: string; delivery?: string; endpoint: string; p256dh: string; auth: string; tag: string; title: string; body: string; url: string; /** lets the phone answer this one reminder */ token?: string }
/** The push services of the browsers. Anything else is refused, so this can never be used to call other sites. */
const HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/]
export const allowed = (endpoint: string) => { try { const u = new URL(endpoint); return u.protocol === 'https:' && !u.port && !u.username && HOSTS.some(h => h.test(u.hostname)) } catch { return false } }
export const sign = (at: string, load: string, secret: string) => createHmac('sha256', secret).update(`${at}.${load}`).digest('hex')
/** The jobs, or null if the signature is wrong or older than 5 minutes. */
export function opened(b: any, secret: string, now = Date.now()): Job[] | null {
  if (typeof b?.at !== 'string' || typeof b.load !== 'string' || typeof b.sign !== 'string' || !(Math.abs(now / 1e3 - +b.at) < 300)) return null
  const a = Buffer.from(sign(b.at, b.load, secret)), z = Buffer.from(b.sign); if (a.length !== z.length || !timingSafeEqual(a, z)) return null
  try { const l = JSON.parse(b.load); return Array.isArray(l) ? l : null } catch { return null }
}
