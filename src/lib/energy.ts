import { add, atMinute, clock, dayName, nowMin, sort, span, today, uid, SLEEP, type Block } from './time'
import { bed, blocks, change, day, habits, isOff, later, patchDay, plan, put, routine, say, setDay, setLater, stored, setUI, ui, usual, wake } from './store'
import { APPT, cat, DAYTIME, FIXED, JOB } from './engine'
import { reps } from './repeat'
import { prepareChime } from './sound'
import { isTask, taskKey } from './tasks'
import { canWait } from './quick'
import { planned, recordedSleep, setSleep, sleepWeek, validSleep } from './slipped'

export const levels = ['Recovery', 'Low', 'Moderate', 'Full']
export function estimate(k: string) {
  const sleep = recordedSleep(k)
  if (!sleep) return undefined
  const m = sleep[1] - sleep[0]
  return m >= 480 ? 3 : m >= 420 ? 2 : m >= 360 ? 1 : 0
}

export type Scope = 'one' | 'two' | 'routine'
export type Adjustment =
  | { kind: 'wake'; up: number; sleep: [number, number] }
  | { kind: 'bed'; up: number; start: number; morning: string }
  | { kind: 'nap'; minutes: number }
  | { kind: 'energy'; level: number }
  | { kind: 'recover'; minutes: number }

const ready = (o: Block) => /^wake\b/i.test(o.t) && !JOB.test(o.t) && !APPT.test(o.t)
const fixed = (o: Block) => !ready(o) && (FIXED.test(o.t) || APPT.test(o.t) || cat(o.t) === 'travel' || /\b(meds?|medicine|pick ?up|school)\b/i.test(o.t))
const essential = (o: Block) => ready(o) || cat(o.t) === 'food' || /\b(ready|kids?|baby|feed)\b/i.test(o.t)
const length = (o: Block) => o.z - o.a
const when = (o: Block) => clock(o.a) + '–' + clock(o.z)
const restId = (kind: string) => 'rest-' + kind + '-'
export const isNap = (o: Block) => o.id.startsWith(restId('nap'))
const running = (k: string, o: Block) => !!(day(k).go?.[o.id] || (ui.run?.k === k && ui.run.id === o.id) || day(k).nap?.id === o.id)
const repeat = (o: Block) => reps().find(r => 'p' + r.id === o.id)
const anchored = (o: Block) => fixed(o) || o.n || repeat(o)?.start != null
const protectedTime = (k: string, o: Block, template: boolean) => o.d || o.x || (!template && running(k, o)) || anchored(o) || o.id.startsWith('rest-')
const bounds = (o: Block): [number, number] => {
  const r = repeat(o), h = habits().find(h => 'h' + h.id === o.id)
  return [Math.max(r?.lo ?? 0, h?.when === 'evening' ? 1020 : 0, DAYTIME.test(o.t) ? 540 : 0),
    Math.min(r?.hi ?? 1440, h?.when === 'morning' ? 720 : 1440, DAYTIME.test(o.t) ? 1140 : 1440)]
}
export function activeNap() {
  for (const k of stored().sort().reverse()) {
    const nap = day(k).nap
    if (nap && Number.isFinite(nap.start) && Number.isFinite(nap.end) && nap.end > nap.start) return { k, nap }
  }
  return null
}
const pendingNap = (k: string, now: number) => blocks(k).find(o => isNap(o) && !o.d && !o.x && o.a <= now && now < o.z)

/** Find an intact gap without moving commitments or cutting another block. */
function space(list: Block[], from: number, until: number, minutes: number) {
  let a = Math.max(0, from)
  for (const b of sort([...list])) {
    if (b.z <= a) continue
    if (b.a >= a + minutes) break
    a = b.z
  }
  return a + minutes <= Math.min(1440, until) ? a : null
}

function proposal(k: string, action: Adjustment, template: boolean, now: number, limit: number) {
  const original = sort(template ? usual(k) : blocks(k))
  const out: Block[] = [], move: Block[] = [], aside: Block[] = []
  const changes: string[] = [], warnings: string[] = [], errors: string[] = []
  const current = !template && k === today()
  const start = template ? original[0]?.a ?? 420 : wake(k)
  const floor = current ? Math.max(now, start) : start
  const waking = action.kind === 'wake' || action.kind === 'bed'
  const up = waking ? action.up : start
  const earliest = current ? Math.max(now, up) : up
  const morningShift = up !== start
  const firstAnchor = original.find(o => !o.d && !o.x && anchored(o) && o.a >= start)?.a ?? limit
  const morningEnd = Math.min(firstAnchor, Math.max(720, start + 180))
  const nap = action.kind === 'nap', recovering = action.kind === 'recover'
  const existing = nap ? original.find(o => isNap(o) && !o.d && !o.x && (current ? o.a <= now && now < o.z && !running(k, o) : o.a === now))
    : recovering ? original.find(o => o.id.startsWith(restId('recover')) && !o.d && !o.x && (template || !running(k, o)) && (!current || o.a >= now)) : undefined
  const a = nap ? now : recovering ? limit - action.minutes : 0
  // A live timer starts within the current minute. Reserve one extra minute so a
  // full-duration nap never runs into the next activity at a minute boundary.
  const z = nap ? a + action.minutes + (current ? 1 : 0) : recovering ? limit : 0
  const priorTemplate = template ? plan()?.energyReduction?.[isOff(k) ? 'weekend' : 'weekday'] : undefined
  const priorLevel = template ? priorTemplate?.level : day(k).energyApplied
  const priorCount = template ? priorTemplate?.count ?? 0 : day(k).energyDeferred?.length ?? 0
  const optional = canWait(original, current ? floor : floor - 1).filter(o => !essential(o) && !fixed(o) && repeat(o)?.start == null && (template || !running(k, o)) && !o.id.startsWith('rest-'))
    .sort((x, y) => length(y) - length(x))
  const eligible = optional.length + priorCount
  const count = action.kind !== 'energy' || priorLevel != null && action.level >= priorLevel ? 0
    : Math.max(0, [eligible, Math.ceil(eligible / 2), Math.min(1, eligible), 0][action.level] - priorCount)
  const defer = new Set(optional.slice(0, count).map(o => o.id))
  if (action.kind === 'energy' && priorLevel != null && action.level >= priorLevel) warnings.push('A lighter schedule was already applied. Your check-in can change without deferring more activities.')
  if (waking) {
    changes.push('Wake at ' + clock(up))
    if (up >= limit) errors.push('Wake time must be before bedtime.')
    if (current && action.kind === 'wake' && now - up > 30 && morningShift) warnings.push('Unfinished displaced activities will move after ' + clock(now) + '.')
    if (template && up < 180) errors.push('The usual routine needs a wake time from 3 am onward.')
  }
  if (nap || recovering) {
    if (a < floor || z > limit || z > 1440) errors.push('This time falls outside the available day. Choose a shorter duration or another time.')
    if (nap && current && (ui.run || ui.focus || activeNap())) errors.push('Finish your active timer or nap first.')
  }
  for (const o of original) {
    if (o === existing) continue
    const guarded = protectedTime(k, o, template)
    if (defer.has(o.id)) { aside.push(o); continue }
    const morning = up > start && o.a < morningEnd && o.a >= start
    const first = o === original[0] && (template || ready(o))
    const actualStart = !template && waking ? action.kind === 'wake' && k === today() ? action.sleep[0] : action.kind === 'bed' && k === action.morning ? action.start : day(k).nightStart : undefined
    const beforeSleep = actualStart != null && actualStart >= 0 && o.z <= actualStart
    const affected = waking && !beforeSleep && (o.a < up || morningShift && (morning || first))
    const afterBed = waking && o.z > limit && (!current || o.z > now)
    if (affected || afterBed) {
      if (guarded) {
        if (!o.d && !o.x && (o.a < up || afterBed)) {
          const line = o.t + ' stays at ' + when(o) + '.'
          if (current && action.kind === 'wake' && o.z <= now && !afterBed) warnings.push(line)
          else errors.push('Sleep schedule conflicts with ' + line)
        }
      } else {
        move.push(o); continue
      }
    }
    if ((nap || recovering) && o.a < z && o.z > a) {
      if (guarded || essential(o) || current && o.a < now) errors.push(o.t + ' is already scheduled at ' + when(o) + '.')
      else { move.push(o); continue }
    }
    out.push(o)
  }
  if (nap || recovering) {
    const t = nap ? 'Nap' : 'Wind down'
    out.push({ id: existing?.id ?? restId(action.kind) + a, t, a, z })
    changes.push(t + ' · ' + clock(a) + '–' + clock(z) + (nap && current ? ' (includes a 1-minute buffer)' : ''))
  }
  const firstFixed = Math.min(limit, out.find(o => !o.d && !o.x && anchored(o) && o.a >= earliest)?.a ?? limit)
  const priority = (o: Block) => ready(o) ? 0 : essential(o) ? 1 : 2
  const ordered = move.sort((x, y) => priority(x) - priority(y) || x.a - y.a)
  const shortable = (o: Block) => waking && !template && morningShift && up > start && o.a < morningEnd &&
    (ready(o) || /\bbreakfast\b/i.test(o.t)) && !isTask(o)
  const beforeCommitment = (o: Block) => waking && essential(o) && o.a < morningEnd
  for (const [i, o] of ordered.entries()) {
    const [lo, hi] = bounds(o)
    const from = Math.max(lo, nap ? z : recovering ? floor : earliest)
    const until = Math.min(hi, beforeCommitment(o) ? firstFixed : limit)
    const reserve = beforeCommitment(o) ? ordered.slice(i + 1)
      .filter(beforeCommitment).reduce((n, x) => n + (shortable(x) ? Math.min(10, length(x)) : length(x)), 0) : 0
    let duration = length(o)
    let at = space(out, from, until - reserve, duration)
    if (at == null && shortable(o)) {
      duration = Math.min(duration, 10)
      at = space(out, from, until - reserve, duration)
    }
    if (at == null) {
      if (essential(o) || template || DAYTIME.test(o.t)) errors.push('No room for ' + o.t + ' (' + span(length(o)) + ').')
      else aside.push(o)
      continue
    }
    const moved = { ...o, a: at, z: at + duration }
    out.push(moved)
    if (at !== o.a || duration !== length(o)) changes.push(o.t + ' · ' + when(o) + ' → ' + when(moved) + (duration !== length(o) ? ' (shortened to ' + span(duration) + ')' : ''))
  }
  for (const o of aside) changes.push(o.t + (template ? ' · remove from this routine' : isTask(o) ? ' → Needs a time' : ' · skip this day'))
  if (template && (!out.length || waking && sort(out)[0]?.a !== up)) errors.push('Use the usual day editor to change the first activity.')
  if (template && out.some(o => o.z > limit)) errors.push('This routine would run past bedtime.')
  return { k, template, original, b: sort(out), aside, changes, warnings, errors }
}

export function preview(action: Adjustment, scope: Scope, now: number) {
  const t = today()
  const k = action.kind === 'bed' ? action.morning : t
  const waking = action.kind === 'wake' || action.kind === 'bed'
  const dateKeys = scope === 'two' ? [k, add(k, 1)] : [k]
  const tab: 'weekday' | 'weekend' = isOff(k) ? 'weekend' : 'weekday'
  const trend = action.kind === 'recover' && sleepWeek(add(t, -6))
  const newNight = (key: string) => waking && dateKeys.includes(key)
    ? key === k ? (action.kind === 'bed' ? action.start : action.sleep[0]) : day(key).nightStart ?? action.up - SLEEP
    : waking && scope === 'routine' && !day(key).b && day(key).wakeAt == null && day(key).nightStart == null && isOff(key) === isOff(k)
      ? action.up - SLEEP : bed(add(key, -1)) - 1440
  const days = dateKeys.map((key, i) => {
    const limit = Math.min(1440, 1440 + newNight(add(key, 1)))
    const step = action.kind === 'recover' && trend && trend.bed.n >= 2 && i > 0
      ? { ...action, minutes: action.minutes + 15 } : action
    const row = proposal(key, step, false, now, limit)
    if (action.kind === 'recover' && 1440 + newNight(add(key, 1)) > 1440) row.warnings.push('Bedtime is after midnight; this wind-down ends at midnight so it stays on this day.')
    if (waking && !validSleep(newNight(key), action.up)) row.errors.push('The existing bedtime and new wake time do not form a valid sleep interval.')
    if (waking && i > 0 && (day(key).sleepStart != null || recordedSleep(key))) row.errors.push('This morning already has a sleep check-in. Change it separately.')
    return row
  })
  if (scope === 'routine' && plan()) {
    const target = waking ? action.up : usual(k)[0]?.a ?? 420
    const other = routine(plan()![tab === 'weekday' ? 'weekend' : 'weekday'])
    const nextWake = Math.min(other[0]?.a ?? target, target)
    const template = proposal(k, action, true, now, Math.min(1440, nextWake + 1440 - SLEEP))
    if (waking && other.some(o => o.z > target + 1440 - SLEEP)) template.errors.push('The other routine finishes too late for this wake time.')
    if (ui.draft.plan) template.errors.push('Finish editing your usual day in Settings first.')
    // Check materialized dates and their preceding evenings. Existing dates keep their own wake time.
    if (waking) for (const key of stored().filter(x => x >= t && !!day(x).b && !dateKeys.includes(x))) {
      const next = add(key, 1)
      if (!dateKeys.includes(next) && !day(next).b && day(next).wakeAt == null && day(next).nightStart == null && isOff(next) === isOff(k) &&
          blocks(key).some(o => !o.d && !o.x && o.z > target + 1440 - SLEEP)) template.errors.push(dayName(key) + ' has activities past the new bedtime.')
    }
    days.push(template)
  }
  if (action.kind === 'bed' && k === add(t, 1)) {
    const bedtime = 1440 + action.start
    const original = blocks(t)
    const aside = original.filter(o => !o.d && !o.x && o.z > bedtime)
    const errors = aside.filter(o => protectedTime(t, o, false) || essential(o) || o.a < now)
      .map(o => o.t + ' overlaps bedtime at ' + when(o) + '.')
    days.unshift({ k: t, original, template: false, b: original.filter(o => !aside.includes(o)), aside,
      changes: ['Bed at ' + clock(bedtime), ...aside.map(o => o.t + (isTask(o) ? ' → Needs a time' : ' · skip tonight'))], warnings: [], errors })
  }
  if (action.kind === 'bed' && k === t) {
    if (action.start < 0) days[0].changes.unshift('Bed last night at ' + clock(1440 + action.start))
    else days[0].changes.unshift('Bed at ' + clock(action.start))
  }
  const invalid = !plan() || !Number.isInteger(now) || now < 0 || now >= 1440 ||
    (action.kind === 'wake' && (!validSleep(...action.sleep) || action.up !== action.sleep[1] || action.up > now)) ||
    (action.kind === 'bed' && (!validSleep(action.start, action.up) || k !== t && k !== add(t, 1) ||
      k === t && (action.start > now || action.up <= now) || k !== t && (action.start >= 0 || action.start + 1440 > now) || !!recordedSleep(k))) ||
    (action.kind === 'nap' && (!Number.isInteger(action.minutes) || action.minutes < 1 || action.minutes > 180)) ||
    (action.kind === 'recover' && (!Number.isInteger(action.minutes) || action.minutes < 15 || action.minutes > 60)) ||
    (action.kind === 'energy' && (!Number.isInteger(action.level) || action.level < 0 || action.level > 3))
  if (invalid) days[0].errors.push('Check your sleep and energy settings before applying.')
  if (action.kind === 'bed') {
    const other = k === t ? add(t, 1) : t
    if (day(other).sleepStart != null && !recordedSleep(other)) days[0].errors.push('Confirm or correct the other pending bedtime first.')
    if (k !== t && recordedSleep(t) && action.start + 1440 < recordedSleep(t)![1]) days[0].errors.push('Bedtime is before today’s recorded wake time.')
  }
  if (waking && activeNap()) days[0].errors.push('End the current nap before changing your sleep schedule.')
  return { days, tab, t, k, now, action, scope }
}

function armNap(k: string, o: Block, minutes?: number) {
  const start = Date.now(), end = Math.min(+atMinute(k, o.z), minutes == null ? Infinity : start + minutes * 60000)
  if (end <= start) return
  prepareChime()
  patchDay(k, { nap: { id: o.id, start, end, from: nowMin() } })
}

export function startPlannedNap(k: string, id?: string) {
  const o = pendingNap(k, nowMin())
  if (k !== today() || !o || id != null && id !== o.id || activeNap() || ui.run || ui.focus) { say('A nap can start only during its available time, with no other timer running.'); return false }
  if (blocks(k).some(b => b.id !== o.id && !b.d && !b.x && b.a < o.z && b.z > nowMin()) || o.z > bed(k)) { say('This nap overlaps another activity or bedtime. Choose a new time.'); return false }
  change(() => armNap(k, o), 'Nap timer started.')
  setUI({ open: null })
  return true
}

export function applyEnergy(view: ReturnType<typeof preview>) {
  const { t, k, action, scope, tab, now } = view
  if (t !== today() || now !== nowMin() || JSON.stringify(view) !== JSON.stringify(preview(action, scope, now))) {
    say('The schedule changed. Check the updated preview and try again.')
    return false
  }
  if (view.days.some(d => d.errors.length)) return false
  change(() => {
    const wakeBefore = new Map(view.days.filter(row => !row.template).map(row => [row.k, wake(row.k)] as const))
    const goals = new Map(view.days.map(row => [row.k, planned(row.k)[1]] as const))
    // Pin previously materialized dates before replacing a template.
    if (scope === 'routine' && (action.kind === 'wake' || action.kind === 'bed')) {
      for (const key of stored().filter(x => x >= t && !!day(x).b && day(x).wakeAt == null && isOff(x) === isOff(k))) patchDay(key, { wakeAt: wake(key) })
      for (const key of stored().filter(x => x < t && !!recordedSleep(x) && day(x).sleepGoal == null)) patchDay(key, { sleepGoal: planned(key)[1] })
    }
    for (const row of view.days) {
      const key = row.k
      const b = row.b.map(o => o.id.startsWith('rest-') && !row.original.some(x => x.id === o.id) ? { ...o, id: o.id + '-' + uid() } : o)
      if (row.template) {
        const p = plan()!
        const previous = p.energyReduction?.[tab]
        put('plan', { ...p, [tab]: b, ...(action.kind === 'energy' ? { energyReduction: {
          ...p.energyReduction, [tab]: { level: Math.min(previous?.level ?? 3, action.level), count: (previous?.count ?? 0) + row.aside.length }
        } } : {}) })
        continue
      }
      const tasks = row.aside.filter(isTask), skip = row.aside.filter(o => !isTask(o))
      if (tasks.length) setLater([...later(), ...tasks.filter(o => !later().some(l => l.taskId === taskKey(o, key))).map(o => ({ id: uid(), taskId: taskKey(o, key), t: o.t, m: length(o), from: key, ...(repeat(o) ? { timing: { k: null, start: null, lo: repeat(o)?.lo ?? 0, hi: repeat(o)?.hi ?? 1440 } } : {}) }))])
      if (JSON.stringify(b) !== JSON.stringify(row.original)) {
        setDay(key, b)
        patchDay(key, { energyAdjusted: true, wakeAt: wakeBefore.get(key) })
      }
      if (skip.length) patchDay(key, { low: [...(day(key).low ?? []).filter(o => !skip.some(x => x.id === o.id)), ...skip] })
      if (action.kind === 'energy') patchDay(key, { energy: action.level, energyApplied: Math.min(day(key).energyApplied ?? 3, action.level),
        energyDeferred: [...new Set([...(day(key).energyDeferred ?? []), ...row.aside.map(o => o.id)])] })
      if ((action.kind === 'wake' || action.kind === 'bed') && key >= k) {
        patchDay(key, { wakeAt: action.up, sleepGoal: goals.get(key), energyAdjusted: true,
          nightStart: key === k ? (action.kind === 'bed' ? action.start : action.sleep[0]) : day(key).nightStart })
        // Materialize even unchanged layouts so future rebuilds respect this day's wake time.
        if (!day(key).b) setDay(key, b)
      }
      if (action.kind === 'nap' && key === t) {
        const nap = b.find(o => isNap(o) && !o.d && !o.x && o.a === now)
        if (nap) armNap(key, nap, action.minutes)
      }
    }
    if (action.kind === 'wake') setSleep(k, action.sleep)
    if (action.kind === 'bed') patchDay(k, { sleepStart: action.start, sleepGoal: goals.get(k) })
  }, 'Sleep & Energy updated.')
  return true
}
