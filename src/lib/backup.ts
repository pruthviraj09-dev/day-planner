import { docs, putAll } from './store'
import { today } from './time'

const APP = 'day-planner'
export const pack = () => JSON.stringify({ app: APP, version: 1, saved: new Date().toISOString(), docs: docs() })
/** The documents in a backup file, or null if it is not one. */
export function unpack(text: string): Record<string, object> | null {
  try {
    const f = JSON.parse(text), l = Object.entries(f?.docs ?? {}); if (f?.app !== APP || !l.length) return null
    return l.every(([id, v]) => /^(d-\d{4}-\d\d-\d\d|[a-z]{1,20})$/.test(id) && !!v && typeof v === 'object' && !Array.isArray(v)) ? f.docs : null
  } catch { return null }
}
export const restore = (d: Record<string, object>) => putAll(d)
export function download() {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([pack()], { type: 'application/json' }))
  a.href = url; a.download = `day-planner-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1e4)
}
