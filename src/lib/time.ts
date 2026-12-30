export type Block = { id: string; a: number; z: number; t: string; taskId?: string; n?: 1; d?: boolean; /** missed */ x?: boolean; /** what was done instead of a missed thing */ i?: string }
export type Task = { t: string; m: number; k: string | null; start: number | null; lo: number; hi: number; taskId?: string }

export const SLEEP = 480
const T = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm)?'
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const BED = /^(go to |time for )?(sleep\w*|bed(time)?)$/i

export const uid = () => Math.random().toString(36).slice(2, 9)
export const clock = (m: number) => { m %= 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}` }
export const span = (m: number) => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
export const hhmm = (m: number) => m >= 1440 ? '23:59' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const date = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
export const add = (k: string, n: number) => { const d = date(k); d.setDate(d.getDate() + n); return key(d) }
let calendarZone: string | undefined
let calendarFormatter: Intl.DateTimeFormat | undefined
export const timeZone = () => calendarZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
export function inCalendarZone<T>(zone: string, fn: () => T): T {
  const old = calendarZone, oldFormatter = calendarFormatter; calendarFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); calendarZone = zone; try { return fn() } finally { calendarZone = old; calendarFormatter = oldFormatter }
}
function zoned(t: number, zone: string) {
  const parts = Object.fromEntries((calendarFormatter ?? new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })).formatToParts(t).map(p => [p.type, p.value]))
  return { k: `${parts.year}-${parts.month}-${parts.day}`, m: +parts.hour * 60 + +parts.minute }
}
export const today = () => calendarZone ? zoned(Date.now(), calendarZone).k : key(new Date())
export const nowMin = () => { if (calendarZone) return zoned(Date.now(), calendarZone).m; const d = new Date(); return d.getHours() * 60 + d.getMinutes() }
/** Convert a planner-local day and minute into a real instant. For an ambiguous DST hour use the earlier occurrence. */
export function atMinute(k: string, m: number): Date {
  const d = date(k); if (!calendarZone) return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m)
  const target = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, m), candidates = new Set<number>()
  for (const offset of [-864e5, 0, 864e5]) {
    const instant = target + offset, p = zoned(instant, calendarZone), local = Date.parse(p.k + 'T00:00:00Z') + p.m * 60e3
    candidates.add(target - (local - instant))
  }
  const values = [...candidates].sort((a,b) => a-b), localAt = (t: number) => { const p = zoned(t, calendarZone!); return Date.parse(p.k + 'T00:00:00Z') + p.m * 60e3 }
  return new Date(values.find(t => localAt(t) === target) ?? values.find(t => localAt(t) > target) ?? values.at(-1)!)
}
export const fmt = (k: string, o: Intl.DateTimeFormatOptions) => date(k).toLocaleDateString('en', o)
export const dayName = (k: string) => k === today() ? 'Today' : k === add(today(), 1) ? 'Tomorrow' : fmt(k, { weekday: 'long', day: 'numeric', month: 'short' })
export const sort = (b: Block[]) => b.sort((x, y) => x.a - y.a || x.z - y.z)
// Several cuts in reverse time order can give two right-hand pieces the same ID.
// Reserve existing IDs first so repairing an old day never renames a distinct block.
export function uniqueBlocks(blocks: Block[]): Block[] {
  const reserved = new Set(blocks.map(block => block.id))
  if (reserved.size === blocks.length) return blocks
  const seen = new Set<string>()
  return blocks.map(block => {
    if (!seen.has(block.id)) {
      seen.add(block.id)
      return block
    }
    let id = block.id + 'b'
    while (reserved.has(id)) id += 'b'
    reserved.add(id)
    return { ...block, id }
  })
}

/** What is left of a block once a..z is taken out of it. */
export const pieces = (o: Block, a: number, z: number): Block[] => [
  ...(o.a < a ? [{ ...o, z: a }] : []),
  ...(o.z > z ? [{ ...o, a: z, id: o.a < a ? o.id + 'b' : o.id }] : [])]

type R = (string | undefined)[]
// am/pm is optional: an unclear hour is read as the next one after `prev`
function mins(h: string, m?: string, ap?: string, prev: number | null = null): number | null {
  const H = +h, M = +(m || 0)
  if (H > 24 || M > 59 || (ap && (H > 12 || !H))) return null
  if (ap) return (H % 12 + (ap.toLowerCase() === 'pm' ? 12 : 0)) * 60 + M
  const v = H * 60 + M
  if (H > 12 || H === 0 || h[0] === '0') return v
  if (prev == null) return H < 5 ? v + 720 : v
  return v < prev ? v + 720 : v
}
function range(r: R, prev: number | null): [number, number] | null {
  const h1 = r[0]!, h2 = r[3]!, e = mins(h2, r[4], r[5], 0)
  let ap = r[2]
  if (!ap && r[5] && +h1 <= 12 && h1[0] !== '0' && e != null) { const same = mins(h1, r[1], r[5]); ap = same != null && same < e ? r[5] : r[5].toLowerCase() === 'pm' ? 'am' : 'pm' }
  const a = mins(h1, r[1], ap, prev)
  if (a == null || e == null || a >= 1440) return null
  let z = e
  if (z <= a && !r[5] && +h2 <= 12 && z + 720 > a) z += 720
  if (z <= a || z > 1440) z = 1440
  return [a, z]
}
function duration(s: string): [string, number] {
  let m = 0
  const t = s.replace(/(?:for\s+)?(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)(?![a-z])/gi, (_, n, u) => { m += Math.round(n * (u[0].toLowerCase() === 'h' ? 60 : 1)); return ' ' })
  return [t, m]
}
const tidy = (s: string) => { s = s.replace(/\s+/g, ' ').replace(/^[\s,:.\-–]+|[\s,:\-–]+$/g, ''); return s ? s[0].toUpperCase() + s.slice(1) : '' }

export function readDay(text: string): { b: Block[]; loose: { line: string; late: boolean }[] } {
  const out: (Omit<Block, 'z'> & { z: number | null })[] = [], loose: { line: string; late: boolean }[] = []
  let prev: number | null = null
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    const [s, m] = duration(line)
    let a: number | null = null, z: number | null = null
    let hit = s.match(new RegExp(T + '\\s*(?:-|–|—|to|till|until)\\s*' + T + '(?![\\w:])', 'i'))
    if (hit) { const r = range(hit.slice(1, 7), prev); if (r) [a, z] = r }
    else {
      hit = s.match(new RegExp('^\\s*' + T + '(?![\\w:])', 'i')) || s.match(new RegExp('\\bat\\s+' + T + '(?![\\w:])', 'i')) || s.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)(?!\w)/i)
      if (hit) a = mins(hit[1], hit[2], hit[3], prev)
    }
    if (a == null || a >= 1440) { loose.push({ line, late: !!hit }); continue }
    out.push({ id: 'r' + out.length, a, z: z ?? (m ? Math.min(1440, a + m) : null), t: tidy(s.replace(hit![0], ' ')) || 'Busy' })
    prev = a
  }
  const s = [...out].sort((x, y) => x.a - y.a)
  const full: Block[] = s.map((b, i) => ({ ...b, z: b.z ?? (s[i + 1] && s[i + 1].a > b.a ? Math.min(s[i + 1].a, b.a + 60) : Math.min(1440, b.a + 30)) }))
  // lunch written inside work splits work around it
  let bl: Block[] = []
  for (const b of full.sort((x, y) => (y.z - y.a) - (x.z - x.a)))
    bl = [...bl.flatMap(o => o.a <= b.a && o.z >= b.z && o.z - o.a > b.z - b.a ? pieces(o, b.a, b.z) : [o]), b]
  return { b: uniqueBlocks(sort(bl.filter(b => !BED.test(b.t)))), loose } // sleep is worked out, never typed
}

const GUESS: [RegExp, number][] = [[/\b(email|mail|pay|bill|book|order|message|reply|text|laundry)\b/i, 15], [/\b(call|phone|walk|meditat\w*|dishes)\b/i, 20], [/\b(shop\w*|grocer\w*|cook|clean\w*|bank|haircut)\b/i, 45], [/\b(gym|workout|study|report|dentist|doctor|code|coding|project|presentation|write|class)\b/i, 60]]
export function readTask(text: string, known?: (t: string) => number | undefined): Task {
  let [s, m] = duration(text)
  let k: string | null = null, start: number | null = null, lo = 0, hi = 1440
  const cut = (re: RegExp, fn: (h: RegExpMatchArray) => boolean | void) => { const h = s.match(re); if (h && fn(h) !== false) s = s.replace(h[0], ' ') }
  const pm = (h: string, mm?: string, ap?: string) => mins(h, mm, ap || (+h <= 7 && h[0] !== '0' && +h ? 'pm' : undefined), 0)
  cut(/\b(?:on\s+)?(today|tonight|tomorrow|tmrw)\b/i, h => { const w = h[1].toLowerCase(); k = add(today(), /^tom|tmrw/.test(w) ? 1 : 0); if (w === 'tonight') lo = 1080 })
  cut(new RegExp('\\b(?:on\\s+|this\\s+|next\\s+)?(' + DAYS.join('|') + '|mon|tues?|wed|thu(?:rs?)?|fri|sat)\\b', 'i'), h => { const i = DAYS.findIndex(d => d.startsWith(h[1].toLowerCase())); k = add(today(), (i - new Date().getDay() + 7) % 7 || 7) })
  cut(new RegExp(T + '\\s*(?:-|–|to|till|until)\\s*' + T + '(?![\\w:])', 'i'), h => { const q: R = h.slice(1, 7); if (!q[2] && !q[5] && +q[0]! <= 7 && q[0]![0] !== '0') q[2] = 'pm'; const r = range(q, 0); if (!r) return false; start = r[0]; m = r[1] - r[0] })
  cut(new RegExp('\\b(before|by|after)\\s+' + T + '(?![\\w:])', 'i'), h => { const v = pm(h[2], h[3], h[4]); if (v == null) return false; if (h[1].toLowerCase() === 'after') lo = v; else hi = v })
  if (start == null) {
    const h = s.match(new RegExp('\\bat\\s+' + T + '(?![\\w:])', 'i')) || s.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)(?!\w)/i) || s.match(/\b(\d{1,2}):(\d{2})()/)
    if (h) { const v = pm(h[1], h[2], h[3]); if (v != null && v < 1440) { start = v; s = s.replace(h[0], ' ') } }
  }
  cut(/\b(?:in the\s+)?(morning|afternoon|evening)\b/i, h => { [lo, hi] = ({ morning: [0, 720], afternoon: [720, 1080], evening: [1020, 1440] } as Record<string, [number, number]>)[h[1].toLowerCase()] })
  const t = tidy(s) || 'New task'
  return { t, m: Math.min(720, Math.max(5, m || known?.(t) || GUESS.find(([r]) => r.test(t))?.[1] || 30)), k, start, lo, hi }
}

/** Reads one line of a company holiday list: "26 Jan Republic Day", "Jan 26, 2027 - Name", "2027-01-26 Name", "26/01/2027 Name". */
export function readHoliday(line: string): { k: string; t: string } | null {
  const M = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec'
  let y: number | undefined, mo = 0, d = 0
  let h = line.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (h) { y = +h[1]; mo = +h[2]; d = +h[3] }
  else if ((h = line.match(/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/))) { d = +h[1]; mo = +h[2]; y = +h[3]; if (mo > 12) [d, mo] = [mo, d] }
  else if ((h = line.match(new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+(${M})[a-z]*\\.?,?(?:[\\s-]+(\\d{4}))?`, 'i')))) { d = +h[1]; mo = M.split('|').indexOf(h[2].toLowerCase()) + 1; y = h[3] ? +h[3] : undefined }
  else if ((h = line.match(new RegExp(`\\b(${M})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`, 'i')))) { d = +h[2]; mo = M.split('|').indexOf(h[1].toLowerCase()) + 1; y = h[3] ? +h[3] : undefined }
  if (!h) return null
  const mk = (yy: number) => { const x = new Date(yy, mo - 1, d); return x.getMonth() === mo - 1 && x.getDate() === d ? key(x) : null }
  let k = mk(y ?? new Date().getFullYear())
  if (k && !y && k < today()) k = mk(new Date().getFullYear() + 1)
  if (!k) return null
  const t = tidy(line.replace(h[0], ' ').replace(new RegExp(`\\b(${DAYS.join('|')}|sun|mon|tue|wed|thu|fri|sat)\\b`, 'i'), ' ').replace(/[()|\t]/g, ' '))
  return { k, t: t || 'Holiday' }
}
