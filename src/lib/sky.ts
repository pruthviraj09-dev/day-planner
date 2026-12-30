import { today } from './time'

/* The weather, from Open-Meteo. Only the place you typed is sent, nothing about you or your plans. */
export type Place = { n: string; la: number; lo: number }
export type Sky = { k: string; at: number; p: string; code: number; hi: number; lo: number; rain: number; /** chance of rain for each hour of today and tomorrow */ wet?: number[] }
const KEY = 'day-planner-sky', AGAIN = 2 * 3600e3
export async function places(q: string): Promise<Place[]> {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=5&language=en&format=json`, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10_000) }); if (!r.ok) throw new Error('weather')
  return ((await r.json()).results ?? []).map((x: any) => ({ n: [x.name, x.admin1, x.country].filter((v, i, l) => v && l.indexOf(v) === i).join(', '), la: +x.latitude.toFixed(2), lo: +x.longitude.toFixed(2) }))
}
export const known = (p?: Place): Sky | null => { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null') as Sky | null; return p && s?.k === today() && s.p === p.n ? s : null } catch { return null } }
// The town and morning brief can mount together or remount during navigation.
const pending = new Map<string, Promise<Sky>>()
export function sky(p: Place): Promise<Sky> {
  const id = JSON.stringify([today(), p.n, p.la, p.lo])
  const request = pending.get(id)
  if (request) return request
  const forecast = fetchSky(p).finally(() => pending.delete(id))
  pending.set(id, forecast)
  return forecast
}

async function fetchSky(p: Place): Promise<Sky> {
  const k = today()
  const old = known(p); if (old && Date.now() - old.at < AGAIN) return old
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.la}&longitude=${p.lo}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&hourly=precipitation_probability&timezone=auto&forecast_days=2`, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10_000) }); if (!r.ok) throw new Error('weather')
    const all = await r.json(), d = all.daily, s: Sky = { k, at: Date.now(), p: p.n, code: d.weather_code[0], hi: Math.round(d.temperature_2m_max[0]), lo: Math.round(d.temperature_2m_min[0]), rain: d.precipitation_probability_max[0] ?? 0, wet: all.hourly?.precipitation_probability?.map((x: number | null) => x ?? 0) }
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* shown, just not kept */ } return s
  } catch (e) { if (old) return old; throw e }
}
/** WMO weather codes in words. */
export function words(c: number): [string, string] {
  return c === 0 ? ['☀️', 'Clear'] : c <= 2 ? ['🌤️', 'Partly cloudy'] : c === 3 ? ['☁️', 'Cloudy'] : c <= 48 ? ['🌫️', 'Foggy'] : c <= 57 ? ['🌦️', 'Drizzle'] : c <= 67 || c >= 80 && c <= 82 ? ['🌧️', 'Rain'] : c <= 77 || c === 85 || c === 86 ? ['🌨️', 'Snow'] : ['⛈️', 'Thunderstorms']
}
export const advice = (s: Sky, out: boolean) => s.rain >= 50 ? out ? 'Take an umbrella.' : '' : s.hi >= 35 ? 'Very hot, so drink more water.' : s.lo <= 5 && out ? 'Dress warmly.' : ''
