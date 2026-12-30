import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { add, readTask } from './time'
import { blocks, day, EXAMPLE, patchDay, plan, put, reset, routine, setDay, setLater, setMissed } from './store'
import { fromBasics, BASICS } from './routine'
import { accept, answer, askTime, fitted, learned, refuse, resize, setReal, truths } from './honest'
import { patterns, surprise } from './patterns'
import { beaten, boss, hits, pick, wakeBoss } from './boss'
import { award, earned, fresh, progress, seen } from './badges'
import { brief, briefText, briefTime } from './brief'
import { words } from './sky'
import { RINGS, rings, setRing, upcoming } from './ring'
import { allowed, opened, sign } from './remind'

const mon = '2027-01-04', at = (d: number, h: number, m = 0) => vi.setSystemTime(new Date(2027, 0, d, h, m)), idOf = (k: string, t: string) => blocks(k).find(b => b.t === t)!.id
beforeEach(() => { vi.useFakeTimers(); at(20, 21); reset({ plan: { ...EXAMPLE, from: mon } }) })
afterEach(() => { vi.useRealTimers() })
const cook = (m: number, n = 3) => { for (let i = 0; i < n; i++) { const k = add(mon, i); setDay(k, blocks(k)); setReal(k, idOf(k, 'Cook dinner'), m) } }

test('honest time: needs three times, uses the middle one, and the change can be made', () => {
  cook(70, 2); expect(truths()).toEqual([]); expect(learned('cook dinner')).toBeUndefined()
  cook(70); const x = truths()[0]; expect(x).toMatchObject({ t: 'Cook dinner', plan: 45, real: 70, off: true }); expect(readTask('cook dinner', learned).m).toBe(70); expect(readTask('cook dinner 20 min', learned).m).toBe(20)
  expect(accept(x)).toBe(true); const w = routine(plan()!.weekday), c = w.find(b => b.t === 'Cook dinner')!; expect(c.z - c.a).toBe(70); w.forEach((b, i) => { if (i) expect(b.a).toBeGreaterThanOrEqual(w[i - 1].z) }); expect(w.at(-1)!.z).toBeLessThanOrEqual(w[0].a + 960); expect(truths()[0].off).toBe(false)
})
test('honest time: a turned down change is not asked again until it differs', () => { cook(70); refuse(truths()[0]); expect(truths()[0].off).toBe(false); cook(95); expect(truths()[0].off).toBe(true) })
test('something before work starts earlier instead of running into it', () => {
  const w = routine(EXAMPLE.weekday), c = w.find(b => b.t === 'Commute')!, n = resize(w, c.id, 60, 1440)!, i = n.findIndex(b => b.id === c.id); expect(n[i].z).toBe(540); expect(n[i].a).toBe(480); expect(n[0].a).toBe(w[0].a - 15); expect(n[i - 1].z).toBe(480)
  for (let d = 0; d < 3; d++) { const k = add(mon, d); setDay(k, blocks(k)); setReal(k, blocks(k).find(b => b.t === 'Commute')!.id, 60) } expect(fitted(truths()[0])).not.toBeNull()
})
test('asks how long it took at most twice a day', () => {
  setDay('2027-01-20', blocks('2027-01-20').map(b => ({ ...b, d: b.a < 1240 }))); const a = askTime('2027-01-20', 1250)!; expect(a.t).toBe('Dinner'); answer('2027-01-20', a.id, 40); expect(day('2027-01-20').real).toEqual({ [a.id]: 40 }); const b = askTime('2027-01-20', 1250)!; expect(b.t).toBe('Cook dinner'); answer('2027-01-20', b.id, null); expect(askTime('2027-01-20', 1250)).toBeNull()
})
test('patterns: a real link is found, noise is not', () => {
  reset({ plan: { ...EXAMPLE, from: '2026-11-30' } }); const sp: object[] = []
  for (let i = 0; i < 50; i++) { const k = add('2026-11-30', i), short = i % 3 === 0; patchDay(k, { slept: short ? [30, 390] : [-90, 390], mood: 2 + (i * 7 % 3 === 0 ? 1 : 0) }); sp.push({ id: 's' + i, t: 'Lunch', p: (short ? 600 : 200) + (i * 37) % 90, k }) }
  put('spent', { items: sp }); const p = patterns(); expect(p.some(x => x.id === 'short-spend' && /more a day/.test(x.title) && !x.good)).toBe(true); expect(p.filter(x => x.id.startsWith('late')).length).toBe(0)
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; let false0 = 0
  for (let r = 0; r < 40; r++) { put('spent', { items: Array.from({ length: 50 }, (_, i) => ({ id: 'n' + i, t: 'x', p: Math.round(rnd() * 500), k: add('2026-11-30', i) })) }); for (let i = 0; i < 50; i++) patchDay(add('2026-11-30', i), { slept: rnd() < .4 ? [30, 390] : [-90, 390], mood: 1 + Math.floor(rnd() * 4) }); false0 += patterns().length } expect(false0).toBeLessThanOrEqual(4)
  expect(Math.abs(surprise([1, 2, 3, 4], [1, 2, 3, 4]))).toBeLessThan(.01)
}, 30e3)
test('patterns: weekends alone do not make a link', () => {
  reset({ plan: { ...EXAMPLE, from: '2026-11-30' } }); const sp: object[] = []; for (let i = 0; i < 49; i++) { const k = add('2026-11-30', i), we = i % 7 > 4; patchDay(k, { slept: we ? [60, 390] : [-90, 390] }); sp.push({ id: 's' + i, t: 'x', p: we ? 900 : 100, k }) } put('spent', { items: sp }); expect(patterns()).toEqual([])
})
test('the most skipped task becomes the boss, and three times beats it', () => {
  at(11, 9); for (const i of [0, 1, 2]) setMissed(add(mon, i), idOf(add(mon, i), 'Workout'), true); setMissed(add(mon, 3), idOf(add(mon, 3), 'Lunch'), true); setMissed(add(mon, 3), idOf(add(mon, 3), 'Read'), true)
  expect(pick('2027-01-11')).toMatchObject({ t: 'Workout', n: 3 }); wakeBoss(); for (let i = 7; i < 10; i++) { expect(boss()!.left).toBe(10 - i); const k = add(mon, i); setDay(k, blocks(k).map(b => ({ ...b, d: b.t === 'Workout' }))) }
  expect(boss()!.left).toBe(0); expect(beaten()).toHaveLength(1); expect(hits('2027-01-11', boss()!.b)).toBe(3); setMissed(mon, idOf(mon, 'Workout'), false); wakeBoss(); expect(boss()!.b.t).toBe('Workout'); expect(progress().boss).toBe(1)
})
test('badges: early mornings, quiet weekend and a clean Friday, kept once earned', () => {
  for (let i = 0; i < 7; i++) patchDay(add(mon, i), { slept: [-90, i > 4 ? 480 : 390] }); expect(progress().early).toBe(7)
  put('spent', { items: [{ id: 'a', t: 'x', p: 5, k: '2027-01-07' }, { id: 'b', t: 'x', p: 5, k: '2027-01-12' }] }); expect(progress().nospend).toBe(1)
  at(22, 21); const k = '2027-01-22'; setDay(k, blocks(k).map(b => ({ ...b, d: true }))); setLater([{ id: 'l', t: 'x', m: 5 }]); award(); expect(day(k).zero).toBeUndefined(); setLater([]); award(); expect(Object.keys(earned()).sort()).toEqual(['early', 'friday', 'nospend', 'sleep'])
  expect(fresh()).toHaveLength(4); seen(); expect(fresh()).toEqual([]); patchDay(mon, { slept: undefined }); award(); expect(earned().early).toBe(k)
})
test('a weekend nobody looked at is not a no-spend weekend', () => { put('spent', { items: [{ id: 'a', t: 'x', p: 5, k: '2027-01-07' }] }); expect(progress().nospend).toBe(0) })
test('morning brief: first task, bill, goal and sleep', () => {
  reset({ plan: { ...EXAMPLE, weekday: fromBasics(BASICS), from: mon } }); at(11, 7); const k = '2027-01-11'; put('bills', { items: [{ id: 'b', t: 'Rent', p: 100, due: 11, every: 1, from: '2027-01' }] }); patchDay(k, { big: 'Send the offer', slept: [0, 390] })
  const x = brief(k); expect(x.due).toHaveLength(1); expect(x.goal!.t).toBe('Send the offer'); expect(x.slept).toBe(390); expect(x.first!.t).not.toMatch(/^wake/i); expect(briefText(k)).toMatch(/^First: .+ Main goal: Send the offer\. Bill: Rent today\.$/)
  expect(briefTime(k, 420)).toBe(true); expect(briefTime(k, 900)).toBe(false); patchDay(k, { brief: true }); expect(briefTime(k, 420)).toBe(false)
  expect(words(0)[1]).toBe('Clear'); expect(words(81)[1]).toBe('Rain'); expect(words(75)[1]).toBe('Snow'); expect(words(95)[1]).toBe('Thunderstorms')
})
test('reminders: what is still to come, once each, at the right minute', () => {
  at(11, 7, 30); const k = '2027-01-11'; put('bills', { items: [{ id: 'b', t: 'Rent', p: 100, due: 12, every: 1, from: '2027-01' }] }); setDay(k, blocks(k).map(b => ({ ...b, d: b.t === 'Read' })))
  const l = upcoming(), now = l.filter(x => x.id.startsWith(k)); expect(now.map(x => x.title)).toEqual(['Did you do it? Workout', 'Work in 5 min', 'Half an hour until bed 🌙']); expect(new Date(now[1].at).getHours() * 60 + new Date(now[1].at).getMinutes()).toBe(535)
  expect(l.find(x => x.title === 'Rent is due today')).toMatchObject({ url: '/money' }); expect(new Set(l.map(x => x.id)).size).toBe(l.length); expect(l.every(x => /^.{1,80}$/.test(x.id) && x.title.length <= 120 && x.body.length <= 400)).toBe(true); expect(l.some(x => /Lunch|Commute|TV/.test(x.title))).toBe(false)
  put('prefs', { ring: ['bed'] }); expect(rings()).toContain('after'); expect(rings()).not.toContain('brief'); RINGS.forEach(([id]) => setRing(id, id === 'bed')); expect(upcoming().every(x => x.id.includes(':bed:'))).toBe(true)
})
test('the reminder address only trusts the database, and only calls push services', () => {
  const s = 'x'.repeat(32), at = String(Math.floor(Date.now() / 1e3)), load = '[{"id":"1"}]', ok = { at, load, sign: sign(at, load, s) }
  expect(opened(ok, s)).toEqual([{ id: '1' }]); expect(opened({ ...ok, load: '[]' }, s)).toBeNull(); expect(opened(ok, 'y'.repeat(32))).toBeNull(); expect(opened(ok, s, Date.now() + 301e3)).toBeNull(); expect(opened({}, s)).toBeNull(); expect(opened(null, s)).toBeNull()
  for (const u of ['https://fcm.googleapis.com/fcm/send/a', 'https://updates.push.services.mozilla.com/x', 'https://web.push.apple.com/x', 'https://wns2-by3p.notify.windows.com/w']) expect(allowed(u)).toBe(true)
  for (const u of ['http://fcm.googleapis.com/x', 'https://localhost/x', 'https://169.254.169.254/x', 'https://fcm.googleapis.com.evil.com/', 'https://evil.com/?fcm.googleapis.com', 'https://fcm.googleapis.com:8443/x', 'nope']) expect(allowed(u)).toBe(false)
})
