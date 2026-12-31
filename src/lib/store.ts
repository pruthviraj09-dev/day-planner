import type { Pose } from './me'
import type { Late } from './thief'
import type { Won } from './piggy'
import { add, date, readDay, readTask, sort, uniqueBlocks, SLEEP, today, nowMin, type Block, type Task } from './time'
import { carve, onDay } from './engine'
import type { Basics } from './routine'
import { mergeDoc, reverseChange, same } from './merge'
import type { Link } from './sync'
import { due, isRep, reps, type Rep } from './repeat'

export type Later = { id: string; t: string; m: number; text?: string; from?: string; taskId?: string; timing?: Pick<Task, 'k' | 'start' | 'lo' | 'hi'> }
export type Habit = { id: string; t: string; m: number; days: number[]; when: 'any' | 'morning' | 'evening'; /** the days it had before it was changed, each until that day, oldest first */ was?: { to: string; days: number[] }[] }
export type Day = {
  /** A day-specific Sleep & Energy layout, rather than a fresh copy of the routine. */
  energyAdjusted?: boolean
  /** no free time ideas before this minute, see grow.ts */
  growNo?: number
  energyApplied?: number
  energyDeferred?: string[]
  wakeAt?: number
  nightStart?: number
  sleepStart?: number
  sleepGoal?: number
  energy?: number
  nap?: { id: string; end: number; start: number; from?: number }
  conflicts?: Block[]; resolvedConflicts?: Block[]; weatherCode?: number; memory?: string; /** tasks ticked off that had no place in the day */ did?: { id: string; t: string; m: number; taskId?: string }[]; b?: Block[]; /** the kind of day it was switched to, and what that laid down, see kinds.ts */ tpl?: { id: string; t: string; rest?: boolean; b: Block[] }; /** repeating things taken off this day by hand */ rx?: string[]; /** the minute work really ended; past 1440 is after midnight */ left?: number; /** do not ask about it before this minute */ leftAsk?: number; /** the evening tidy up was put off */ tidy?: boolean; /** by block: how many minutes it really took, see honest.ts */ real?: Record<string, number>; /** already asked how long these took */ timed?: string[]; /** the morning brief was read */ brief?: boolean; /** a Friday that ended with nothing open */ zero?: boolean; /** bad habits given in to, see quit.ts */ bad?: { id: string; n: number; w?: string }[]; /** when you really slept, in minutes from midnight; before it is negative */ slept?: [number, number]; sleepSeen?: boolean; /** by block: the minute it was started and how long it was worked on */ go?: Record<string, [number, number]>; kept?: boolean; h?: string[]; /** 250 ml glasses, from before water was counted in litres */ water?: number; litres?: number; mood?: number; note?: string; big?: string; bigD?: boolean; seen?: boolean; /** the buying reminder was put off for this day */ buySeen?: boolean; billSeen?: boolean; /** said in the evening that nothing was spent */ noSpend?: boolean; /** the payday plan was put off for this day */ payLater?: boolean; /** the minute the phone says that today's money is nearly gone */ near?: number; /** things that may get wet, already asked about */ dry?: string[]; /** answers to "are you on it?": block and minute */ ok?: Record<string, number>; /** no questions before this minute */ hold?: number; /** praise already given */ yay?: string[]; /** times you drifted off */ slip?: { m: number; id: string; t: string; w: string }[]; /** daily things skipped on a low energy day */ low?: Block[]; /** timed work: when it ended, and how many minutes */ focus?: [number, number][] }
/** A usual day is a list of blocks; text is how the first version saved it. */
export type Saved = Block[] | string
export type Routines = { weekday: Block[]; weekend: Block[] }
export type Plan = { weekday: Saved; weekend: Saved; from: string; energyReduction?: Partial<Record<'weekday' | 'weekend', { level: number; count: number }>> }
export const routine = (v: Saved): Block[] => (typeof v === 'string' ? readDay(v).b : uniqueBlocks(v)).map(b => ({ ...b }))
export type Prefs = {
  theme?: 'system' | 'light' | 'dark' | 'amoled'
  density?: 'comfortable' | 'compact'
  reduceMotion?: boolean
  privateMoney?: boolean
  dashboardOrder?: string[]
  dashboardHidden?: string[]
  dashboardCollapsed?: string[]
  noticeMuted?: Record<string, number>
  roomHidden?: string[]
  wall?: string
  print?: number
  studio?: string
  prints?: boolean
   /** false stops the ideas for free time */ grow?: boolean; /** false stops the question when work ended */ leaving?: boolean; /** the week the work-life warning was last read */ wl?: string; /** the month whose comic was last read */ comic?: string; /** false stops the question how long something took */ honest?: boolean; /** by name: the length that was turned down */ honestNo?: Record<string, number>; /** badges by id: the day each was earned */ badges?: Record<string, string>; /** badges whose celebration was seen */ badgesSeen?: string[]; /** where the weather is for */ place?: { n: string; la: number; lo: number }; /** what the phone reminds about, see ring.ts */ ring?: string[]; /** the kinds there were when that was chosen */ ringKnown?: string[]; /** minutes before an activity */ lead?: number; /** highest level reached and celebrated */ lvl?: number; /** what the character wears; unset follows the level */ wear?: string; /** the week that was last planned on a Sunday */ planned?: string; /** the year whose story was watched */ story?: number; work: number[]; peak: 'morning' | 'afternoon' | 'evening'; nudge: number; scene: string; /** the week whose report was last read */ report?: string; sound?: string ; /** 1 L bottles of water a day */ bottles?: number; /** remind about the buying list in the last days of a month, 0 for never */ buyDays?: number; /** the month whose money review was last read */ review?: string; /** currency sign */ cur?: string; /** remind this many days before a bill, -1 for never */ billDays?: number; /** how strict the check-ins are, 0 to 3 */ strict?: number; /** may send browser notifications */ tell?: boolean }
export type Run = { k: string; id: string; t: string; m: number; end: number; /** not tied to a block */ part?: boolean; rest?: boolean }
export type Ask = { task: Task; text?: string; skip?: string; day?: string; late?: string; missed?: { k: string; id: string } }

export const EXAMPLE = {
  weekday: `6:30-7:00 Wake up and get ready
7:00-7:45 Workout
7:45-8:15 Breakfast
8:15-9:00 Commute
9am-6pm Work
1-2 Lunch
6:00-6:45 Commute
7:00-7:45 Cook dinner
7:45-8:15 Dinner
8:15-9:15 TV
9:45-10:15 Read`,
  weekend: `8:00-8:30 Wake up
8:30-9:15 Breakfast
10:00-12:00 Chores and groceries
1:00-2:00 Lunch
7:00-8:00 Dinner
8:30-10:00 TV`,
}

const LS = 'day-planner'
const failed = new Map<string, unknown>(), unreadable = new Map<string, string | null>()
const load = <T,>(k: string, d: T): T => {
  if (typeof window === 'undefined') return d
  let raw: string | null = null
  try {
    raw = localStorage.getItem(LS + k)
    const v = raw === null ? null : JSON.parse(raw)
    if (v !== null && typeof d === 'object' && (typeof v !== 'object' || Array.isArray(v))) throw new Error('Invalid stored document')
    unreadable.delete(k)
    return v ?? d
  } catch { unreadable.set(k, raw); return d }
}
export const storageReadProblem = () => unreadable.size > 0
export const storageProblem = () => failed.size > 0 || storageReadProblem()
export const storageRecovery = () => Object.fromEntries([...unreadable].map(([k, raw]) => [LS + k, raw]))
if (typeof window !== 'undefined') window.addEventListener('beforeunload', e => { if (storageProblem()) { e.preventDefault(); e.returnValue = '' } })
const store = (k: string, v: unknown) => {
  if (typeof window === 'undefined') return
  // Never overwrite an unreadable value in the process of recovering or syncing.
  if (unreadable.has(k)) { failed.set(k, v); return }
  try { localStorage.setItem(LS + k, JSON.stringify(v)); failed.delete(k) }
  catch { failed.set(k, v) }
}
export function retryStorage() { for (const [k, v] of [...failed]) store(k, v); bump(); return !storageProblem() }
/** Explicit recovery only, after offering to export the original unreadable values. */
export function replaceUnreadableStorage() {
  const current: Record<string, unknown> = { '': D, '-sync': L, '-run': ui.run, '-draft': ui.draft, '-ack': ui.ack }
  for (const k of [...unreadable.keys()]) { unreadable.delete(k); store(k, failed.get(k) ?? current[k] ?? null) }
  retryStorage()
}


/* ---------- documents: one each for the usual day, lists, and every day ---------- */
type Draft = { dump?: string; plan?: Routines; basics?: Basics; step?: number }
const loadDraft = (): Draft => { const d = load<Draft>('-draft', {}); if (d.plan) d.plan = { weekday: routine(d.plan.weekday), weekend: routine(d.plan.weekend) }; return d }
let D: Record<string, any> = load('', {})
type Snapshot = { before: Map<string, any>; after: Map<string, any> }
let version = 0, txn: Map<string, any> | null = null
const history: Snapshot[] = [], future: Snapshot[] = []
const subs = new Set<() => void>(), made = new Map<string, Block[]>(), read = new Map<string, Block[]>()
const bump = () => { version++; made.clear(); read.clear(); subs.forEach(f => f()) }
export const poke = bump
/** Goes up with every change, for things worth keeping between changes. */
export const edition = () => version
/* ---------- the account this browser belongs to, if any (see sync.ts) ---------- */
let L = load<Link | null>('-sync', null), changed = () => {}
export const link = () => L
export const setLink = (l: Link | null) => { L = l; store('-sync', l) }
export const docs = () => D
/** A synchronous, read-only snapshot for the server's reminder calculation. No writes or awaits inside this scope. */
export function readSnapshot<T>(snapshot: Record<string, unknown>, readOnly: () => T): T {
  const previous = D; D = snapshot; made.clear(); read.clear()
  try { return readOnly() } finally { D = previous; made.clear(); read.clear() }
}
/** Puts in documents that came from the account; they do not count as changes made here. */
export const setDocs = (d: Record<string, any>, all = false) => { D = all ? d : { ...D, ...d }; if (txn) txn = null; if (all) { history.length = 0; future.length = 0 }; store('', D); bump() }
export const onChange = (f: () => void) => { changed = f }
/** Another tab of this browser saved something. */
if (typeof addEventListener === 'function') addEventListener('storage', e => {
  if (e.key && !e.key.startsWith(LS)) return
  if (storageProblem()) return // do not discard unsaved in-memory edits
  D = load('', {}); L = load<Link | null>('-sync', null); ui.run = load<Run | null>('-run', null); bump()
})
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export const ui = {
  searchTask: null as string | null,
  searchAnchor: null as { page: string; id: string } | null,
  calendarTarget: null as string | null,
  moneyTarget: null as string | null,
  moneyTab: null as 'now' | 'spend' | 'bills' | 'invest' | 'reports' | null,
  /** something that repeats, waiting to be confirmed */ rep: null as (Omit<Rep, 'id'> & { sure?: boolean }) | null,
  sel: today(), ask: null as Ask | null, open: null as string | null, toast: null as { m: string; undo: boolean; ask?: Ask } | null,
  /** asks what was done instead of this missed thing */ instead: null as { k: string; id: string; ask?: Ask } | null,
  /** something too big for the month, see fit() in budget.ts; `id` when it is on the list already, `spent` when it is paid */ splurge: null as { t: string; p: number; m: string; id?: string; spent?: boolean } | null,
  /** something that would run past bedtime, see thief.ts */ thief: null as Late | null, /** the piggy bank: about to break, or just broken */ smash: null as 'open' | Won | null,
  /** finished before its time, see early.ts */ early: null as { k: string; id: string } | null,
  /** an offer to move the day after a late start or late work, see late.ts */ shift: null as { k: string; why: 'work' | 'wake'; from: number; at: number } | null, /** minutes slept, when that was far too little */ tired: null as { k: string; m: number } | null,
  /** a small window to correct something about money */ fix: null as { kind: 'spend' | 'buy' | 'cost' | 'bill' | 'bill-pay'; id: string; /** the month of the bill */ m?: string; /** confirmed due date */ due?: string } | null,
  focus: false, /** the week being planned */ week: null as string | null, cheer: null as string | null, /** the face that goes with it */ face: 'ok' as Pose, hop: 0, run: load<Run | null>('-run', null), draft: loadDraft(),
  ack: load<string>('-ack', ''),
}
export const setUI = (p: Partial<typeof ui>) => {
  if (p.sel && p.sel !== ui.sel) {
    ui.open = null
    ui.cheer = null
    if (ui.ask?.skip) ui.ask = null
  }
  Object.assign(ui, p)
  if ('run' in p) store('-run', ui.run)
  if ('draft' in p) store('-draft', ui.draft)
  if ('ack' in p) store('-ack', ui.ack)
  bump()
}
let hush = 0, calm = 0
export const say = (m: string, undo = false, ask?: Ask) => { setUI({ toast: { m, undo, ask } }); clearTimeout(hush); hush = window.setTimeout(() => setUI({ toast: null }), 9000) }
export const cheer = (m: string, face: Pose = 'ok') => { setUI({ cheer: m, face, hop: ui.hop + 1 }); clearTimeout(calm); calm = window.setTimeout(() => setUI({ cheer: null }), 8000) }

/* ---------- saving, with undo ---------- */
export function put(id: string, v: object) {
  if (txn && !txn.has(id)) {
    const old = D[id]; txn.set(id, structuredClone(id.startsWith('d-') && 'b' in v && !old?.b ? { ...old, b: blocks(id.slice(2)) } : old))
  }
  note(id); D[id] = v
  store('', D); bump(); changed()
}
/** Remembers the last shared version before the first change made here. */
function note(id: string) { if (L && !(id in L.base)) setLink({ ...L, base: { ...L.base, [id]: D[id] ?? null } }) }
/** Everything in one go. What is not in `d` is emptied. */
export function putAll(d: Record<string, any>) {
  const all: Record<string, any> = { ...d }; for (const id in D) if (!(id in d)) all[id] = {}
  for (const id in all) { if (txn && !txn.has(id)) txn.set(id, structuredClone(D[id])); note(id) }
  D = all; store('', D); bump(); changed()
}
/** Leaves nothing behind in this browser. */
export const wipe = () => { D = {}; L = null; history.length = 0; future.length = 0; failed.clear(); unreadable.clear(); try { Object.keys(localStorage).filter(k => k.startsWith(LS)).forEach(k => localStorage.removeItem(k)) } catch { /* nothing was kept */ } setUI({ run: null, ack: '', toast: null, open: null, ask: null, instead: null, draft: {}, sel: today() }) }
export function change(fn: () => void, msg: string, ask?: Ask) {
  if (txn) return fn()
  const before = new Map<string, any>(); txn = before
  try { fn() } finally { txn = null }
  const after = new Map([...before].map(([id]) => [id, structuredClone(D[id])]))
  const changed = [...before].some(([id, v]) => !same(v, after.get(id)))
  if (changed) { history.push({ before, after }); if (history.length > 50) history.shift(); future.length = 0 }
  say(msg, changed, ask)
}
export const canRedo = () => future.length > 0
export const canUndo = () => history.length > 0
function replay(from: Snapshot[], to: Snapshot[]) {
  const entry = from.pop(); if (!entry) return
  const before = new Map<string, any>(), after = new Map<string, any>()
  for (const [id, old] of entry.before) {
    const now = D[id], reversed = reverseChange(old, entry.after.get(id), now), value = id.startsWith('d-') ? mergeDoc(id, undefined, reversed, reversed) : reversed
    if (same(now, value)) continue
    before.set(id, structuredClone(now)); put(id, value ?? {}); after.set(id, structuredClone(D[id]))
  }
  if (before.size) to.push({ before, after })
  setUI({ open: null }); say(from === history ? 'Action undone.' : 'Action redone.', from === future)
}
export const undo = () => replay(history, future)
export const redo = () => replay(future, history)


/* ---------- reading ---------- */
export const plan = (): Plan | null => D.plan?.weekday != null ? D.plan : null
export const saved = <T,>(id: string): T | undefined => D[id]?.items
export const later = (): Later[] => D.later?.items ?? []
export const habits = (): Habit[] => D.habits?.items ?? []
export const holidays = (): Record<string, string> => D.hol?.items ?? {}
/** Days of leave that are taken or planned, see leave.ts. */
export const leaves = (): Record<string, 1> => D.leave?.items?.days ?? {}
export const prefs = (): Prefs => ({ work: [1, 2, 3, 4, 5], peak: 'morning', nudge: 60, scene: '', ...D.prefs })
export const day = (k: string): Day => D['d-' + k] ?? {}
export const stored = () => Object.keys(D).filter(i => i.startsWith('d-')).map(i => i.slice(2))
export const isOff = (k: string) => k in holidays() || k in leaves() || !prefs().work.includes(date(k).getDay())
export function usual(k: string): Block[] {
  const w = isOff(k) ? 'weekend' : 'weekday'
  if (!read.has(w)) read.set(w, plan() ? routine(plan()![w]) : [])
  return read.get(w)!.map(b => ({ ...b }))
}
export function blocks(k: string): Block[] {
  const own = day(k).b
  if (own) return uniqueBlocks(own).map(b => ({ ...b }))
  if (!plan() || k < plan()!.from) return []
  if (!made.has(k)) made.set(k, withHabits(k, usual(k)))
  return made.get(k)!.map(b => ({ ...b }))
}
// Default to eight hours unless a specific night was planned.
export const wake = (k: string) => {
  const d = day(k), override = d.wakeAt
  if (override != null && Number.isInteger(override) && override >= 0 && override < 1440) return override
  const v = [usual(k)[0]?.a, d.b?.[0]?.a].filter((x): x is number => x != null && x >= 180 && x < 1440)
  return v.length ? Math.min(...v) : 420
}
export const bed = (k: string) => {
  const next = add(k, 1)
  const up = wake(next), start = day(next).nightStart
  return 1440 + (start != null && Number.isInteger(start) && up - start >= 30 && up - start <= 960 ? start : up - SLEEP)
}
export const sleepLength = (k: string) => Math.max(0, 1440 + wake(add(k, 1)) - bed(k))

/* ---------- writing ---------- */
export function patchDay(k: string, p: Day) {
  const id = 'd-' + k
  put(id, { ...day(k), ...p })
}
export function setDay(k: string, b: Block[]) {
  // a repeating thing that is taken off or moved to another day must not come back to this one
  const all = reps().map(r => 'p' + r.id), rx = (day(k).rx ?? []).filter(i => !b.some(o => o.id === i)), gone = all.length ? blocks(k).map(o => o.id).filter(i => all.includes(i) && !b.some(o => o.id === i)) : []
  patchDay(k, { b: sort(b), ...(gone.length || day(k).rx ? { rx: [...new Set([...rx, ...gone])] } : {}) })
}
export const setLater = (items: Later[]) => put('later', { items: items.map(i => { if (i.timing || !i.text) return i; const { k, start, lo, hi } = readTask(i.text); return { ...i, timing: { k, start, lo, hi } } }) })
export const setPrefs = (p: Partial<Prefs>) => { const w = prefs().work.join(); put('prefs', { ...prefs(), ...p }); if (p.work && p.work.join() !== w) rebuildAhead() }

/** Adds what comes back by itself: repeating things first, then habits. Nothing starts before `now`. */
export function withHabits(k: string, b: Block[], now = 0, freeOnly = false): Block[] {
  for (const r of reps()) {
    const id = 'p' + r.id; if (!due(r, k) || day(k).rx?.includes(id) || b.some(x => x.id === id) || freeOnly && day(k).low?.some(x => x.id === id)) continue
    const all = onDay({ t: r.t, m: r.m, k, start: r.start != null && r.start >= now ? r.start : null, lo: Math.max(now, r.lo ?? 0), hi: r.hi ?? 1440 }, k, { from: b, anytime: true, id })
    const o = all.find(x => x.kind === 'at' && !x.off && !x.replaces && (!freeOnly || !b.some(y => y.a < x.a + r.m && y.z > x.a))) ?? (freeOnly && r.start != null ? undefined : all.find(x => x.kind === 'free')) ?? (!freeOnly ? all.find(x => x.kind === 'ease' || x.kind === 'lunch' || x.kind === 'shift') : undefined)
    if (o) b = o.b
  }
  for (const h of habits()) {
    if (!habitDue(h, k) || b.some(x => x.id === 'h' + h.id) || freeOnly && day(k).low?.some(x => x.id === 'h' + h.id)) continue
    const [lo, hi] = h.when === 'morning' ? [0, 720] : h.when === 'evening' ? [1020, 1440] : [0, 1440]
    const o = onDay({ t: h.t, m: h.m, k, start: null, lo: Math.max(lo, now), hi }, k, { from: b, anytime: true, id: 'h' + h.id }).find(x => x.kind === 'free' || !freeOnly && x.kind === 'ease')
    if (o) b = o.b
  }
  return b
}
/** Lays the usual day down again, keeping what was added, what was ticked and habits. */
export function rebuild(k: string) {
  const old = day(k).b
  if (!old) return
  if (day(k).energyAdjusted || day(k).wakeAt != null || day(k).nap || old.some(o => o.id.startsWith('rest-') && !usual(k).some(u => u.id === o.id))) {
    const d = day(k), low = d.low ?? []
    const keep = old.filter(o => o.d || o.x || o.n || (!o.id.startsWith('p') && !o.id.startsWith('h')) ||
      reps().some(r => 'p' + r.id === o.id && due(r, k)) || habits().some(h => 'h' + h.id === o.id && habitDue(h, k)))
    const all = d.tpl?.rest ? keep : withHabits(k, keep, k === today() ? Math.max(wake(k), nowMin()) : wake(k), true)
    patchDay(k, { b: sort(all.filter(o => !low.some(l => l.id === o.id || l.t === o.t && l.a === o.a))) })
    return
  }
  const mine = old.filter(b => b.n || b.d || b.x || isRep(b.id) && (b.d || reps().some(r => 'p' + r.id === b.id && due(r, k))) || b.id[0] === 'h' && (b.d || habits().some(h => 'h' + h.id === b.id && habitDue(h, k))))
  let b: Block[] = (day(k).tpl?.b ?? usual(k)).map(x => ({ ...x, d: old.some(o => o.d && o.t === x.t && o.a === x.a) }))
  mine.forEach(x => { b = carve(b, x.a, x.z) })
  const low = day(k).low
  const all = sort([...b, ...mine])
  patchDay(k, { b: (day(k).tpl?.rest ? all : withHabits(k, all)).filter(o => !low?.some(l => l.id === o.id || l.t === o.t && l.a === o.a)) })
}
export const rebuildAhead = () => stored().filter(k => k >= today()).forEach(rebuild)
/** On its days. A change of days only counts from then on, so it never breaks a streak. */
export const habitDue = (h: Habit, k: string) => (h.was?.find(w => k < w.to)?.days ?? h.days).includes(date(k).getDay())
/** Changes a habit and keeps its history. Today only gets the new name; days that are laid out already make new room for it. */
export function editHabit(id: string, p: Pick<Habit, 't' | 'm' | 'days' | 'when'>) {
  const t = today(), l = habits().map(h => h.id !== id ? h : { ...h, ...p, ...(h.days.slice().sort().join() !== p.days.slice().sort().join() && h.was?.at(-1)?.to !== t ? { was: [...(h.was ?? []), { to: t, days: h.days }] } : {}) })
  put('habits', { items: l })
  for (const k of stored().filter(k => k >= t && day(k).b)) patchDay(k, { b: day(k).b!.flatMap(b => b.id !== 'h' + id || b.d || b.x ? [b] : k > t ? [] : [{ ...b, t: p.t }]) })
  rebuildAhead()
}
export const setHabits = (items: Habit[]) => { put('habits', { items }); rebuildAhead() }
export const setHolidays = (items: Record<string, string>) => {
  const was = holidays(); put('hol', { items })
  relay(k => (k in was) !== (k in items))
}
/** Days that became a day off, or stopped being one, are laid out again as such. */
export const relay = (is: (k: string) => boolean) => stored().filter(k => k >= today() && is(k)).forEach(k => { if (day(k).tpl) patchDay(k, { tpl: undefined }); rebuild(k) })
export const habitDone = (id: string, k: string) => !!day(k).h?.includes(id) || !!day(k).b?.some(b => b.id === 'h' + id && b.d)
export function tickHabit(id: string, k: string) {
  const on = !habitDone(id, k), b = blocks(k), x = b.find(o => o.id === 'h' + id)
  if (x) { x.d = on; if (on) x.x = false }
  patchDay(k, { ...(x ? { b } : {}), h: [...(day(k).h ?? []).filter(i => i !== id), ...(on ? [id] : [])] })
}
/** Marks something as missed, or takes the mark off again. */
export function setMissed(k: string, id: string, on: boolean) {
  patchDay(k, { b: blocks(k).map(o => o.id === id ? { ...o, x: on, d: on ? false : o.d, ...(on ? {} : { i: undefined }) } : o), h: (day(k).h ?? []).filter(i => 'h' + i !== id) })
}
/** Writes down what was done in the time of a missed thing. Empty text clears it. */
export function setInstead(k: string, id: string, text: string) {
  patchDay(k, { b: blocks(k).map(({ i, ...o }) => o.id === id ? text.trim() ? { ...o, i: text.trim() } : o : i ? { ...o, i } : o) })
}
const USUAL = ['Rested', 'Worked late', 'Family time', 'Scrolled my phone', 'Slept in']
/** Quick answers: your own latest ones first, then common ones. */
export function insteads(): string[] {
  const mine = stored().sort().reverse().flatMap(k => (day(k).b ?? []).filter(b => b.x && b.i).map(b => b.i!).reverse())
  const seen = new Set<string>(); return [...mine, ...USUAL].filter(t => { const l = t.toLowerCase(); return seen.has(l) ? false : (seen.add(l), true) }).slice(0, 6)
}
/** Once a missed thing has a new place, it should not come back to the waiting list as well. */
export const settle = (k: string, id: string) => patchDay(k, { ...(isRep(id) ? { rx: [...new Set([...(day(k).rx ?? []), id])] } : {}), b: blocks(k).map(({ n, ...o }) => o.id === id || !n ? o : { ...o, n }) })
/** Things added to a past day and never done go back to the waiting list. */
export function roll() {
  const items = [...later()]
  for (const k of stored()) {
    if (k >= today() || day(k).kept) continue
    const left = (day(k).b ?? []).filter(b => b.n && !b.d)
    if (!left.length) continue
    left.forEach(b => items.some(i => i.id === 'r' + k + b.id) || items.push({ id: 'r' + k + b.id, taskId: b.taskId ?? (b.n ? b.id : `${k}:${b.id}`), t: b.t, m: b.z - b.a, from: k })); patchDay(k, { kept: true })
  }
  // a repeating thing that was due and not done waits for a new time, once; daily ones simply come again tomorrow
  let seen = false; const list = reps().map(r => {
    if (r.unit === 'work' || r.unit === 'day' && r.every < 7) return r
    let k = add(today(), -1), i = 0; while (i < 35 && k >= r.from && !due(r, k)) { k = add(k, -1); i++ }
    if (i >= 35 || k < r.from || k <= (r.seen ?? '')) return r
    seen = true; const id = 'p' + r.id
    if (!day(k).rx?.includes(id) && !blocks(k).some(b => b.id === id && b.d) && !items.some(x => x.id === 'r' + k + id || x.taskId === `${k}:${id}`)) items.push({ id: 'r' + k + id, taskId: `${k}:${id}`, t: r.t, m: r.m, from: k })
    return { ...r, seen: k }
  })
  if (seen) put('repeat', { items: list })
  if (items.length !== later().length) setLater(items)
}

/** Older records did not keep an absolute date or an instance checklist. Migrate without changing their titles. */
export function repairLegacy() {
  const wait = later()
  if (wait.some(i => i.text && !i.timing)) setLater(wait)
  const doc = D.steps
  if (!doc?.items || doc.schema === 2) return
  const items = { ...doc.items }
  const copy = (t: string, id: string, clean = false) => {
    const old = items[t.trim().toLowerCase()]
    if (Array.isArray(old) && !(`@${id}` in items)) items[`@${id}`] = old.map((s: { id: string; t: string; d?: boolean }) => clean ? { id: s.id, t: s.t } : { ...s })
  }
  for (const i of wait) copy(i.t, i.taskId ?? i.id)
  for (const k of new Set([...stored(), today()])) {
    for (const b of blocks(k)) copy(b.t, b.taskId ?? (b.n ? b.id : `${k}:${b.id}`))
    for (const b of day(k).did ?? []) copy(b.t, b.taskId ?? b.id)
  }
  for (const r of reps()) copy(r.t, `p${r.id}`, true)
  put('steps', { ...doc, schema: 2, items })
}

/** For tests. */
export const reset = (d: Record<string, any>) => { D = d; L = null; history.length = 0; future.length = 0; failed.clear(); unreadable.clear(); bump() }
