import { docs, putAll, repairLegacy } from './store'
import { date, key, today } from './time'
import { mergeDoc } from './merge'

const APP = 'day-planner'
export const pack = () => JSON.stringify({ app: APP, version: 1, saved: new Date().toISOString(), docs: docs() })

type Obj = Record<string, any>
type Check = (v: any) => boolean
const obj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const str: Check = v => typeof v === 'string'
const num: Check = v => typeof v === 'number' && Number.isFinite(v)
const bool: Check = v => typeof v === 'boolean'
const positive: Check = v => num(v) && v > 0
const integer = (min: number, max: number): Check => v => Number.isInteger(v) && v >= min && v <= max
const dateKey: Check = v => str(v) && /^\d{4}-\d\d-\d\d$/.test(v) && key(date(v)) === v
const month: Check = v => str(v) && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
const one = (...values: unknown[]): Check => v => values.includes(v)
const list = (check: Check): Check => v => Array.isArray(v) && v.every(check)
const map = (check: Check, keys: Check = str): Check => v => obj(v) && Object.entries(v).every(([k, x]) => keys(k) && check(x))
const optional = (check: Check): Check => v => v === undefined || check(v)
const shape = (fields: Record<string, Check>): Check => v => obj(v) && Object.entries(fields).every(([k, check]) => check(v[k]))
const id = str, name = { id, t: str }, minutes = integer(0, 1440), duration = positive
const block: Check = v => shape({ ...name, a: minutes, z: minutes, n: optional(one(1)), d: optional(bool), x: optional(bool), i: optional(str), taskId: optional(str) })(v) && v.a < v.z
const blocks = list(block), days = list(integer(0, 6)), strings = list(str)
const pair: Check = v => Array.isArray(v) && v.length === 2 && v.every(num)
const timing = shape({ k: v => v === null || dateKey(v), start: v => v === null || minutes(v), lo: minutes, hi: minutes })
const spent = shape({ ...name, p: num, k: dateKey, trip: optional(str) })
const step = shape({ ...name, d: optional(bool) })
const paid = shape({ d: dateKey, p: num, k: optional(dateKey) })
const dayDoc = shape({
  growNo: optional(num), energyAdjusted: optional(bool), energyApplied: optional(integer(0, 3)), energyDeferred: optional(strings),
  wakeAt: optional(integer(0, 1439)), nightStart: optional(integer(-1440, 1439)), sleepStart: optional(integer(-1440, 1439)),
  sleepGoal: optional(integer(0, 1439)), energy: optional(integer(0, 3)),
  nap: optional(v => shape({ id, start: positive, end: positive, from: optional(integer(0, 1439)) })(v) && v.end > v.start && v.end - v.start <= 181 * 60000),
  b: optional(blocks), conflicts: optional(blocks), resolvedConflicts: optional(blocks), low: optional(blocks), tpl: optional(shape({ ...name, b: blocks, rest: optional(bool) })), did: optional(list(shape({ ...name, m: duration, taskId: optional(str) }))), rx: optional(strings), h: optional(strings), real: optional(map(num)), timed: optional(strings), slept: optional(v => pair(v) && integer(-1440,1439)(v[0]) && integer(0,1439)(v[1]) && v[1] - v[0] >= 30 && v[1] - v[0] <= 960), go: optional(map(pair)), focus: optional(list(pair)), ok: optional(map(num)), yay: optional(strings), dry: optional(strings), slip: optional(list(shape({ ...name, m: num, w: str }))), bad: optional(list(shape({ id, n: num, w: optional(str) }))), litres: optional(num), water: optional(num), mood: optional(num), memory: optional(str), note: optional(str), big: optional(str), weatherCode: optional(num), left: optional(num), leftAsk: optional(num), hold: optional(num), near: optional(num), ...Object.fromEntries(['brief','tidy','zero','sleepSeen','kept','bigD','seen','buySeen','billSeen','noSpend','payLater'].map(k => [k, optional(bool)])) })
const prefDoc = shape({ grow: optional(bool), theme: optional(one('system','light','dark','amoled')), density: optional(one('comfortable','compact')), reduceMotion: optional(bool), privateMoney: optional(bool), dashboardOrder: optional(strings), dashboardHidden: optional(strings), dashboardCollapsed: optional(strings), noticeMuted: optional(map(num)), work: optional(days), peak: optional(one('morning','afternoon','evening')), nudge: optional(num), scene: optional(str), ring: optional(strings), ringKnown: optional(strings), lead: optional(num), badges: optional(map(dateKey)), badgesSeen: optional(strings), roomHidden: optional(strings), place: optional(shape({ n: str, la: num, lo: num })), honestNo: optional(map(num)), ...Object.fromEntries(['prints','leaving','honest','tell'].map(k => [k, optional(bool)])), ...Object.fromEntries(['strict','bottles','billDays','buyDays','lvl','print','story'].map(k => [k, optional(num)])), ...Object.fromEntries(['wall','studio','wl','comic','wear','planned','report','sound','cur','review'].map(k => [k, optional(str)])) })
const move = shape({ id, p: num, k: dateKey })
const itemChecks: Record<string, Check> = {
  later: list(shape({ ...name, m: duration, text: optional(str), from: optional(dateKey), taskId: optional(str), timing: optional(timing) })),
  habits: list(shape({ ...name, m: duration, days, when: one('any','morning','evening'), was: optional(list(shape({ to: dateKey, days }))) })),
  hol: map(str, dateKey), leave: shape({ total: num, start: integer(1,12), before: optional(map(num)), days: map(one(1), dateKey) }),
  repeat: list(shape({ ...name, m: duration, every: integer(1, 400), unit: one('day','week','month','work'), from: dateKey, days: optional(days), dom: optional(integer(1,31)), start: optional(minutes), lo: optional(minutes), hi: optional(minutes), seen: optional(dateKey) })),
  grow: list(shape({ ...name, m: duration, next: optional(str) })),
  steps: map(list(step)), kinds: list(shape({ ...name, b: blocks, rest: optional(bool), e: optional(str) })),
  spent: list(spent), bills: list(shape({ ...name, p: num, due: integer(1,31), every: integer(0,12), from: month, sub: optional(bool), auto: optional(bool), off: optional(dateKey), paid: optional(map(paid,month)) })),
  buy: list(shape({ ...name, m: month, p: optional(num), d: optional(dateKey) })), budget: map(num,month), limits: map(map(num),month), cats: map(one('food','travel','fun','shop','health','home','other')),
  trips: list(shape({ ...name, from: dateKey, to: dateKey, p: num, off: optional(bool), done: optional(dateKey) })), shelf: list(shape({ ...name, p: num, k: dateKey })),
  fund: shape({ p: optional(num), goal: optional(num), pig: optional(bool) }), piggy: shape({ from: optional(dateKey), t: optional(str), goal: optional(num), seen: optional(str), shares: optional(map(num,dateKey)), skips: optional(list(shape({ ...name, p: num, k: dateKey }))), won: optional(list(shape({ ...name, p: num, k: dateKey }))), gifts: optional(list(move)) }),
  payday: shape({ day: optional(integer(1,31)), ahead: optional(bool), done: optional(map(shape({ k: dateKey, salary: num, bills: num, save: num, invest: num, moved: optional(shape({ save: optional(bool), invest: optional(bool) })) }),month)) }),
  invest: list(shape({ ...name, kind: one('stock','fund','gold','fd','pension','home','crypto','other'), moves: list(move), monthly: optional(shape({ day: integer(1,31), p: num })), end: optional(dateKey), quiet: optional(dateKey), v: optional(shape({ p: num, k: dateKey, ids: strings })) })),
  clues: map(shape({ k: dateKey, n: num })), letters: list(shape({ ...name, k: dateKey, from: dateKey, read: optional(bool) })), quit: list(shape({ ...name, from: dateKey })), goals: map(list(shape({ ...name, m: duration, b: str })),dateKey), boss: map(shape({ t: str, m: num, n: num }),dateKey),
}
// Reject prototype keys, excessively deep records and unsafe numeric values anywhere, including optional data.
function safeTree(v: unknown, depth = 0): boolean {
  if (depth > 32) return false
  if (v === null || typeof v === 'string' || typeof v === 'boolean' || num(v)) return true
  if (Array.isArray(v)) return v.every(x => safeTree(x, depth + 1))
  return obj(v) && Object.entries(v).every(([k, x]) => !['__proto__','constructor','prototype'].includes(k) && safeTree(x, depth + 1))
}
export function validDocument(id: string, v: unknown): boolean {
  if (!obj(v) || !safeTree(v)) return false
  if (!Object.keys(v).length) return /^d-/.test(id) ? dateKey(id.slice(2)) : id === 'plan' || id === 'prefs' || Object.hasOwn(itemChecks, id)
  if (id.startsWith('d-')) return dateKey(id.slice(2)) && dayDoc(v)
  if (id === 'plan') return shape({ from: dateKey, weekday: x => str(x) || blocks(x), weekend: x => str(x) || blocks(x), energyReduction: optional(map(shape({ level: integer(0, 3), count: integer(0, 10000) }), one('weekday','weekend'))) })(v)
  if (id === 'prefs') return prefDoc(v)
  return Object.hasOwn(itemChecks, id) && itemChecks[id](v.items)
}
/** Accept only the current, structurally valid format; old version-1 backups remain supported. */
export function unpack(text: string): Record<string, object> | null {
  try {
    const f = JSON.parse(text); if (f?.app !== APP || f.version !== 1 || !obj(f.docs) || !Object.keys(f.docs).length || !safeTree(f.docs)) return null
    return Object.entries(f.docs).every(([id,v]) => validDocument(id,v)) ? f.docs : null
  } catch { return null }
}
export const restore = (d: Record<string, object>) => { putAll(Object.fromEntries(Object.entries(d).map(([id, doc]) => [id, mergeDoc(id, undefined, doc, doc)]))); repairLegacy() }
export function download(prefix = 'day-planner') {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([pack()], { type: 'application/json' }))
  a.href = url; a.download = `${prefix}-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1e4)
}
