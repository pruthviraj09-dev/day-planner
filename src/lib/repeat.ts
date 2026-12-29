import { add, date, fmt, today, uid } from './time'
import { isOff, put, rebuildAhead, saved } from './store'

/** Something that comes back by itself. It is due every `every` days, weeks or months counted from `from`; "work" means every work day. */
export type Rep = { id: string; t: string; m: number; every: number; unit: 'day' | 'week' | 'month' | 'work'; /** weekdays, for weeks */ days?: number[]; /** day of the month */ dom?: number; from: string; start?: number; lo?: number; hi?: number; /** the last due day that was dealt with, see roll() */ seen?: string }
export type Rhythm = Pick<Rep, 'every' | 'unit' | 'days' | 'dom' | 'from'>
export const reps = (): Rep[] => saved<Rep[]>('repeat') ?? []
export const isRep = (id: string) => id[0] === 'p' && reps().some(r => 'p' + r.id === id)
const set = (items: Rep[]) => { put('repeat', { items }); rebuildAhead() }
export const addRep = (r: Omit<Rep, 'id'>) => set([...reps(), { ...r, id: uid() }])
export const patchRep = (id: string, p: Partial<Rep>) => set(reps().map(r => r.id === id ? { ...r, ...p } : r))
export const dropRep = (id: string) => set(reps().filter(r => r.id !== id))

const apart = (a: string, b: string) => Math.round((+date(b) - +date(a)) / 864e5), monday = (k: string) => add(k, -((date(k).getDay() + 6) % 7))
const months = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7), lastDom = (k: string) => new Date(+k.slice(0, 4), +k.slice(5, 7), 0).getDate()
export function due(r: Rhythm, k: string): boolean {
  if (k < r.from) return false
  if (r.unit === 'work') return !isOff(k)
  if (r.unit === 'day') return apart(r.from, k) % r.every === 0
  if (r.unit === 'week') return r.days?.length ? r.days.includes(date(k).getDay()) && apart(monday(r.from), monday(k)) / 7 % r.every === 0 : apart(r.from, k) % (7 * r.every) === 0
  return months(r.from, k) % r.every === 0 && +k.slice(8) === Math.min(r.dom ?? +r.from.slice(8), lastDom(k)) // the 31st becomes the last day of a short month
}
/** The first due day from `k` on. */
export function nextDue(r: Rhythm, k = today()): string | null { let x = k < r.from ? r.from : k; for (let i = 0; i < 1500; i++, x = add(x, 1)) if (due(r, x)) return x; return null }

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
const list = (l: string[]) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`
/** "Every 3 weeks", in words. */
export function rhythm(r: Rhythm): string {
  if (r.unit === 'work') return 'Every work day'
  if (r.unit === 'day') return r.every === 1 ? 'Every day' : `Every ${r.every} days`
  if (r.unit === 'week') { const d = r.days?.length ? list([...r.days].sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(x => DAY[x])) : DAY[date(r.from).getDay()]; return r.every === 1 ? `Every ${d}` : `Every ${r.every} weeks on ${d}` }
  const dom = r.dom ?? +r.from.slice(8), on = dom > 28 ? dom === 31 ? 'on the last day' : `on the ${nth(dom)}` : `on the ${nth(dom)}`
  return r.every % 12 === 0 ? `Every ${r.every === 12 ? 'year' : r.every / 12 + ' years'} on ${fmt(r.from, { day: 'numeric', month: 'long' })}` : r.every === 1 ? `Every month ${on}` : `Every ${r.every} months ${on}`
}

const NUM: Record<string, number> = { other: 2, second: 2, two: 2, third: 3, three: 3, four: 4, fourth: 4, five: 5, six: 6 }, D3 = '(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?s?', UNIT: Record<string, [Rep['unit'], number]> = { day: ['day', 1], week: ['week', 1], fortnight: ['week', 2], month: ['month', 1], quarter: ['month', 3], year: ['month', 12] }
const dayNo = (s: string) => DAY.findIndex(d => d.toLowerCase().startsWith(s.slice(0, 3).toLowerCase()))
/** Finds "every 3 weeks", "every Monday and Friday", "monthly" or "on the 1st" and gives back what is left of the text. `sure` is false when it could also mean just once. */
export function readRepeat(text: string, base = today()): (Rhythm & { rest: string; sure: boolean }) | null {
  let s = ` ${text} `, h: RegExpMatchArray | null, every = 0, unit: Rep['unit'] = 'week', days: number[] | undefined, dom: number | undefined, sure = true
  const cut = (re: RegExp) => { h = s.match(re); if (h) s = s.replace(h[0], ' '); return h }
  const on = (x: string) => { days = [...x.matchAll(new RegExp(D3 + '\\b', 'gi'))].map(m => dayNo(m[1])).filter((d, i, l) => d >= 0 && l.indexOf(d) === i) }
  const many = `${D3}(?:\\s*(?:,|and|&|\\+)\\s*${D3})*`
  if (cut(/\b(?:every|each)\s+(?:week|work(?:ing)?)[\s-]?days?\b/i)) { unit = 'work'; every = 1 }
  else if (cut(new RegExp(`\\b(?:every|each)\\s+(?:(other|second|third|\\d{1,2})\\s+)?(${many})\\b`, 'i'))) { every = h![1] ? NUM[h![1].toLowerCase()] ?? +h![1] : 1; on(h![2]) }
  else if (cut(/\b(?:every|each|once an?|once every)\s+(?:(\d{1,3}|other|second|third|two|three|four|fourth|five|six)\s+)?(day|week|fortnight|month|quarter|year)s?\b/i)) { const [u, n] = UNIT[h![2].toLowerCase()]; unit = u; every = n * (h![1] ? NUM[h![1].toLowerCase()] ?? +h![1] : 1) }
  else if (h = s.match(/\b(?:every|each)\s+(morning|afternoon|evening|night)\b/i)) { s = s.replace(h[0], h[1].toLowerCase() === 'night' ? 'evening' : h[1]); unit = 'day'; every = 1 }
  else if (cut(/\b(daily|weekly|fortnightly|monthly|quarterly|yearly|annually)\b/i)) { const w = h![1].toLowerCase(), [u, n] = UNIT[w === 'daily' ? 'day' : w === 'annually' ? 'year' : w.slice(0, -2)]; unit = u; every = n }
  if (unit === 'month' || !every) {
    const m = s.match(/\b(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)(?:\s+(?:of\s+)?(?:every|each|the)\s+month)?\b(?!\s+(?:floor|time|of|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|street|row|chapter|page))/i)
    if (m && +m[1] >= 1 && +m[1] <= 31) { s = s.replace(m[0], ' '); dom = +m[1]; if (!every) { every = 1; unit = 'month'; sure = /month/i.test(m[0]) } }
  } else if (unit === 'week' && !days && cut(new RegExp(`\\bon\\s+(${many})\\b`, 'i'))) on(h![1])
  if (!every || every > 400) return null
  let from = base
  if (dom) while (+from.slice(8) !== Math.min(dom, lastDom(from))) from = add(from, 1)
  if (days?.length) while (!days.includes(date(from).getDay())) from = add(from, 1)
  return { every, unit, ...(days?.length ? { days } : {}), ...(unit === 'month' ? { dom: dom ?? +from.slice(8) } : {}), from, rest: s.replace(/\s+/g, ' ').trim(), sure }
}
