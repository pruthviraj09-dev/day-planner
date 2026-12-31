import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { add, date, readDay, type Block } from './time'
import { bed, blocks, change, day, EXAMPLE, isOff, later, patchDay, reset, roll, setDay, setHabits, setHolidays, setLater, setMissed, setPrefs, undo } from './store'
import { addRep, dropRep, due, nextDue, readRepeat, reps, rhythm } from './repeat'
import { kindOf, kinds, mine, saveKind, switchTo } from './kinds'
import { balance, ideas, leaveYear, setLeave, takeLeave } from './leave'
import { askLeft, lateBy, meter, setLeft, stillAtIt, warn, warned } from './worklife'
import { open, tidy, toTidy } from './tidy'
import { comic, comicWaiting, hasComic } from './comic'
import { aim } from './engine'
import { lighten } from './quick'

const mon = '2027-01-04', at = (d: number, h: number, m = 0, mo = 0) => vi.setSystemTime(new Date(2027, mo, d, h, m)), get = (k: string, t: string) => blocks(k).find(b => b.t === t), names = (k: string) => blocks(k).map(b => b.t)
const clean = (b: Block[]) => { for (let i = 1; i < b.length; i++) expect(b[i].a, `${b[i - 1].t} / ${b[i].t}`).toBeGreaterThanOrEqual(b[i - 1].z); expect(new Set(b.map(x => x.id)).size).toBe(b.length) }
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(4, 6); reset({ plan: { ...EXAMPLE, from: '2026-12-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

/* ---------- repeating ---------- */
test('reads what repeats, and leaves the rest alone', () => {
  const r = (s: string) => { const x = readRepeat(s, mon); return x && [x.rest, rhythm(x), x.from, x.sure] }
  expect(r('clean the fan every 3 weeks')).toEqual(['clean the fan', 'Every 3 weeks on Monday', mon, true])
  expect(r('pay the maid on the 1st')).toEqual(['pay the maid', 'Every month on the 1st', '2027-02-01', false])
  expect(r('water plants every Tuesday and Friday 7pm')).toEqual(['water plants 7pm', 'Every Tuesday and Friday', '2027-01-05', true])
  expect(r('haircut every other month')![1]).toBe('Every 2 months on the 4th'); expect(r('change filter every 6 months on the 15th')!.slice(1, 3)).toEqual(['Every 6 months on the 15th', '2027-01-15'])
  expect(r('stand-up every weekday 10am')![1]).toBe('Every work day'); expect(r('meditate every morning')!.slice(0, 2)).toEqual(['meditate morning', 'Every day']); expect(r('backup weekly')![1]).toBe('Every Monday'); expect(r('trash every 2 weeks on friday')!.slice(1, 3)).toEqual(['Every 2 weeks on Friday', '2027-01-08'])
  for (const s of ['call everyone', 'read every page', 'meeting on the 3rd floor', 'party on the 5th of March', 'pay rent', '2 hrs study', 'dentist Monday']) expect(readRepeat(s, mon), s).toBeNull()
})
test('due days: weeks, short months, years', () => {
  const w = { every: 2, unit: 'week' as const, days: [1, 4], from: '2027-01-07' }; expect(['2027-01-04', '2027-01-07', '2027-01-11', '2027-01-14', '2027-01-18', '2027-01-21'].map(k => due(w, k))).toEqual([false, true, false, false, true, true])
  const m = { every: 1, unit: 'month' as const, dom: 31, from: '2027-01-31' }; expect(nextDue(m, '2027-02-01')).toBe('2027-02-28'); expect(nextDue(m, '2027-03-01')).toBe('2027-03-31')
  expect(nextDue({ every: 12, unit: 'month', dom: 5, from: '2027-03-05' }, '2027-03-06')).toBe('2028-03-05')
})
test('is placed on its days, can be moved off one, and goes when removed', () => {
  addRep({ t: 'Clean the fan', m: 30, every: 1, unit: 'week', days: [3], from: mon }); const wed = '2027-01-06', next = '2027-01-13'
  expect(get(wed, 'Clean the fan')).toBeTruthy(); expect(get('2027-01-05', 'Clean the fan')).toBeUndefined(); clean(blocks(wed))
  setDay(wed, blocks(wed).filter(b => b.t !== 'Clean the fan')); setHolidays({ [wed]: 'Day' }); expect(get(wed, 'Clean the fan')).toBeUndefined(); expect(get(next, 'Clean the fan')).toBeTruthy()
  dropRep(reps()[0].id); expect(get(next, 'Clean the fan')).toBeUndefined()
})
test('keeps its time when that is free, and takes free time when it is not', () => {
  addRep({ t: 'Bins', m: 10, every: 1, unit: 'week', days: [2], from: mon, start: 1280 }); expect(get('2027-01-05', 'Bins')!.a).toBe(1280)
  addRep({ t: 'Post', m: 10, every: 1, unit: 'week', days: [2], from: mon, start: 1160 }); const o = get('2027-01-05', 'Post')!, b = blocks('2027-01-05'); expect(o.a).not.toBe(1160); expect(b.some(x => x.id !== o.id && x.a < o.z && x.z > o.a)).toBe(false); expect(get('2027-01-05', 'Cook dinner')).toMatchObject({ a: 1140 })
})
test('not done: waits for a new time once; done or moved: does not', () => {
  addRep({ t: 'Clean the fan', m: 30, every: 1, unit: 'week', days: [1], from: mon }); addRep({ t: 'Stretch it', m: 10, every: 1, unit: 'day', from: mon })
  at(5, 8); roll(); expect(later().map(l => l.t)).toEqual(['Clean the fan']); roll(); expect(later()).toHaveLength(1); setLater([]); roll(); expect(later()).toHaveLength(0)
  at(11, 20); setDay('2027-01-11', blocks('2027-01-11').map(b => b.t === 'Clean the fan' ? { ...b, d: true } : b)); at(12, 8); roll(); expect(later()).toHaveLength(0)
  at(18, 6); lighten([get('2027-01-18', 'Clean the fan')!]); expect(get('2027-01-18', 'Clean the fan')).toBeUndefined(); expect(get('2027-01-19', 'Clean the fan')).toBeTruthy(); at(19, 23); setDay('2027-01-19', blocks('2027-01-19').map(b => ({ ...b, d: true }))); at(20, 8); roll(); expect(later()).toHaveLength(0)
})

/* ---------- kinds of day ---------- */
const kind = (t: string) => kinds().find(x => x.t === t)!
test('ready-made kinds come from your own work day', () => {
  expect(kind('Work from home').b.some(b => /commute/i.test(b.t))).toBe(false); expect(kind('Work from home').b.some(b => b.t === 'Work')).toBe(true)
  const s = kind('Sick day').b.map(b => b.t); expect(s).not.toContain('Work'); expect(s).not.toContain('Workout'); expect(s).toContain('Rest'); expect(s).toContain('Lunch')
  const t = kind('Travel day').b.map(b => b.t); expect(t).toContain('Pack bags'); expect(t).toContain('Travel'); expect(t).not.toContain('Work')
})
test('switching keeps what you added, and one tap brings the usual day back', () => {
  const k = '2027-01-05'; setDay(k, [...blocks(k).filter(b => b.t !== 'TV'), { id: 'x1', t: 'Dentist', a: 1220, z: 1250, n: 1 }]); setHabits([{ id: 'q', t: 'Walk', m: 20, days: [0, 1, 2, 3, 4, 5, 6], when: 'any' }]); const was = names(k)
  switchTo(k, kind('Sick day')); expect(kindOf(k)!.id).toBe('sick'); expect(get(k, 'Dentist')!.a).toBe(1220); expect(get(k, 'Walk')).toBeUndefined(); clean(blocks(k))
  setPrefs({ work: [1, 2, 3, 4] }); expect(get(k, 'Rest')).toBeTruthy(); setPrefs({ work: [1, 2, 3, 4, 5] }) // laying days out again does not undo the switch
  switchTo(k, null); expect(kindOf(k)).toBeNull(); expect(get(k, 'Work')).toBeTruthy(); expect(get(k, 'Walk')).toBeTruthy(); expect(get(k, 'Dentist')).toBeTruthy(); clean(blocks(k)); expect(was).toContain('Work')
})
test('halfway through today the past stays', () => {
  at(4, 11); const k = mon; setDay(k, blocks(k).map(b => b.t === 'Workout' ? { ...b, d: true } : b)); switchTo(k, kind('Sick day')); const b = blocks(k); clean(b)
  expect(get(k, 'Workout')!.d).toBe(true); expect(get(k, 'Work')).toMatchObject({ a: 540, z: 660 }); expect(b.filter(x => x.t === 'Rest').every(x => x.a >= 660)).toBe(true); expect(b.at(-1)!.z).toBeLessThanOrEqual(bed(k))
  switchTo(k, kind('Work from home')); expect(names(k).filter(t => t === 'Work').length).toBeGreaterThan(1); expect(names(k)).not.toContain('Rest'); clean(blocks(k))
})
test('work that is on now simply goes on at home, and a switch can be undone', () => { at(4, 11); const was = names(mon); change(() => switchTo(mon, kind('Work from home')), ''); expect(blocks(mon).filter(b => b.t === 'Work').map(b => [b.a, b.z])).toEqual([[540, 780], [840, 1080]]); expect(blocks(mon).filter(b => b.t === 'Commute')).toHaveLength(1); clean(blocks(mon)); undo(); expect(names(mon)).toEqual(was) })
test('your own kind, saved, used and replaced', () => {
  saveKind('Office party', readDay('9am-3pm Work\n6pm-9pm Party').b); expect(mine()).toHaveLength(1); switchTo('2027-01-08', kind('Office party')); expect(names('2027-01-08')).toEqual(['Work', 'Party']); expect(get('2027-01-08', 'Work')!.z).toBe(900)
  saveKind('office party', readDay('9am-1pm Work').b); expect(mine()).toHaveLength(1); saveKind('Sick day', readDay('9am-1pm Rest').b); expect(kinds().filter(x => /sick/i.test(x.t))).toHaveLength(1); expect(kind('Sick day').b).toHaveLength(1)
  setHolidays({ '2027-01-08': 'Party day' }); expect(names('2027-01-08')).not.toContain('Work'); expect(kindOf('2027-01-08')).toBeNull()
})

/* ---------- leave ---------- */
test('leave makes a day off and is counted once', () => {
  setLeave({ total: 18, start: 4, before: { '2026-04-01': 6 } }); expect(leaveYear()).toEqual({ from: '2026-04-01', to: '2027-03-31' }); expect(balance().left).toBe(12)
  setDay('2027-01-15', blocks('2027-01-15')); takeLeave(['2027-01-15', '2027-01-16']); expect(isOff('2027-01-15')).toBe(true); expect(names('2027-01-15')).not.toContain('Work'); expect(balance()).toMatchObject({ planned: 1, taken: 6, left: 11 }) // the Saturday costs nothing
  setHolidays({ '2027-01-15': 'Pongal' }); expect(balance().left).toBe(12); setHolidays({}); takeLeave(['2027-01-15'], false); expect(names('2027-01-15')).toContain('Work'); expect(balance('2027-04-02').left).toBe(18)
})
test('best days: the one next to a holiday, with a bigger one to choose', () => {
  setLeave({ total: 18 }); setHolidays({ '2027-01-14': 'Pongal', '2027-01-26': 'Republic Day', '2027-05-01': 'Labour Day' }); const l = ideas()
  expect(l.map(x => [x.take, x.n])).toEqual([[['2027-01-15'], 4], [['2027-01-25'], 4]]); expect(l[0].more).toMatchObject({ cost: 4, n: 9 }) // a holiday on a Saturday gives nothing
  for (const x of l) { expect(x.take.every(k => !isOff(k))).toBe(true); expect(Math.round((+date(x.to) - +date(x.from)) / 864e5) + 1).toBe(x.n) }
  takeLeave(l[0].take); expect(ideas().some(x => x.take.includes('2027-01-15'))).toBe(false); setLeave({ total: 1 }); expect(ideas()).toEqual([])
})
test('a holiday on Friday is already a long weekend, so nothing small is suggested', () => { setLeave({ total: 18 }); setHolidays({ '2027-03-26': 'Good Friday' }); const l = ideas(); expect(l.every(x => x.n > x.cost + 2)).toBe(true) })

/* ---------- work-life ---------- */
test('asks once work is over, and again after "still working"', () => {
  expect(askLeft(1080)).toBeNull(); at(4, 18, 10); expect(askLeft()).toEqual({ k: mon, end: 1080 }); stillAtIt(mon); expect(askLeft()).toBeNull(); at(4, 19); expect(askLeft()).not.toBeNull(); setLeft(mon, 1140); expect(askLeft()).toBeNull(); expect(lateBy(mon)).toBe(60)
  at(6, 8); expect(askLeft()).toEqual({ k: '2027-01-05', end: 1080 }); at(10, 20); expect(askLeft()).toBeNull(); setPrefs({ leaving: false }); at(6, 8); expect(askLeft()).toBeNull()
})
test('knows late work from what was written or stretched', () => {
  const tv = get(mon, 'TV')!; setDay(mon, blocks(mon).map(b => b.id === tv.id ? { ...b, x: true, i: 'Worked late' } : b)); expect(lateBy(mon)).toBe(tv.z - 1080)
  const t = '2027-01-05', w = blocks(t).filter(b => b.t === 'Work').at(-1)!; setDay(t, blocks(t).filter(b => b.a < 1080).map(b => b.id === w.id ? { ...b, z: 1170, d: true } : b)); expect(lateBy(t)).toBe(90); expect(lateBy('2027-01-06')).toBeNull(); expect(lateBy('2027-01-09')).toBeNull()
  setDay('2027-01-07', blocks('2027-01-07').map(b => b.t === 'TV' ? { ...b, x: true, i: 'Played chess late' } : b)); expect(lateBy('2027-01-07')).toBeNull()
})
test('the needle: good, watch, habit, and the warning once a week', () => {
  at(15, 21); const d = ['04', '05', '06', '07', '08', '11', '12', '13', '14', '15'].map(x => '2027-01-' + x); expect(meter().state).toBe('new')
  d.forEach(k => setLeft(k, 1080)); expect(meter()).toMatchObject({ state: 'good', late: 0, extra: 0 }); setLeft(d[8], 1100); expect(meter().late).toBe(0); setLeft(d[8], 1140); setLeft(d[9], 1200); expect(meter().state).toBe('watch'); expect(warn()).toBe(false)
  setLeft(d[3], 1140); setLeft(d[7], 1140); expect(meter()).toMatchObject({ state: 'habit', five: 3, late: 4 }); expect(warn()).toBe(true); warned(); expect(warn()).toBe(false)
  reset({ plan: { ...EXAMPLE, from: '2026-12-01' } }); ['2026-12-24', '2026-12-31', d[3], d[8]].forEach(k => setLeft(k, 1140)); expect(meter().on).toBe(4)
})

/* ---------- tidy up ---------- */
test('tidy up: all done but what was different, in one step', () => {
  at(4, 18); expect(toTidy()).toBeNull(); at(4, 21, 30); expect(toTidy()).toBe(mon); const l = open(mon), tv = get(mon, 'Workout')!; expect(l.every(o => o.z <= 1290)).toBe(true)
  change(() => tidy(mon, l, { [tv.id]: ' Slept in ' }), ''); expect(get(mon, 'Workout')).toMatchObject({ x: true, d: false, i: 'Slept in' }); expect(blocks(mon).filter(b => b.d)).toHaveLength(l.length - 1); expect(toTidy()).toBeNull(); expect(get(mon, 'Read')!.d).toBeUndefined(); undo(); expect(open(mon)).toHaveLength(l.length)
})
test('yesterday is asked about until noon, but only when it was used', () => { at(5, 8); expect(toTidy()).toBeNull(); setMissed(mon, get(mon, 'Workout')!.id, true); expect(toTidy()).toBe(mon); at(5, 13); expect(toTidy()).toBeNull(); at(5, 8); patchDay(mon, { tidy: true }); expect(toTidy()).toBeNull() })

/* ---------- comic ---------- */
const mark = (k: string, done: number, i?: string, t = 'Workout') => setDay(k, blocks(k).map((b, n) => b.t === t && i ? { ...b, x: true, i } : n < done ? { ...b, d: true } : { ...b, x: true }))
test('the comic: four panels from real days, and nothing sad is joked about', () => {
  at(28, 21); expect(comic('2027-01')).toBeNull(); mark(mon, 99); mark('2027-01-05', 2); mark('2027-01-06', 9, 'Went to the hospital'); expect(hasComic('2027-01')).toBe(true)
  let c = comic('2027-01')!; expect(c.map(p => p.id)).toEqual(['best', 'worst', 'miss', 'win']); expect(c[0].big).toMatch(/4/); expect(c[1].big).toMatch(/5/); expect(c[2].say).not.toMatch(/hospital/i)
  mark('2027-01-07', 9, 'Scrolled my phone'); c = comic('2027-01')!; expect(c[2]).toMatchObject({ big: 'Workout', say: 'Scrolled my phone!' }); expect(comic('2027-01')).toEqual(c)
  patchDay('2027-01-07', { big: 'Finish the report', bigD: true }); expect(comic('2027-01')![3].big).toBe('Finish the report')
})
test('the comic without a bad day, and when it is offered', () => { at(28, 21); for (let i = 0; i < 5; i++) mark(add(mon, i), 99); const c = comic('2027-01')!; expect(c[1].big).toBe('Not found'); expect(c[3].big).toBe('5 good days'); expect(comicWaiting()).toBeNull(); at(2, 9, 0, 1); expect(comicWaiting()).toBe('2027-01'); setPrefs({ comic: '2027-01' }); expect(comicWaiting()).toBeNull(); setPrefs({ comic: '' }); at(9, 9, 0, 1); expect(comicWaiting()).toBeNull() })

/* ---------- dragging ---------- */
test('a block held over another one lands before or after it', () => { const r = get(mon, 'Read')!, tv = get(mon, 'TV')!; expect(aim(mon, r.id, tv.a + 10, tv.a + 40)).toMatchObject({ a: tv.a, z: tv.a + 30 }); expect(aim(mon, r.id, 700, 730)).toBeNull(); expect(aim(mon, r.id, 1300, 1330)).toMatchObject({ a: 1300 }); expect(day(mon).b).toBeUndefined() })
