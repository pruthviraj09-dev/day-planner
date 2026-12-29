import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { EXAMPLE, patchDay, reset, setDay, setPrefs, blocks, setUI } from './store'
import { drift, hold, inRow, nudge, onIt, praise, praised, rowCheer, slipped } from './track'

// Monday 4 January 2027: work 9 to 1 and 2 to 6, lunch at 1, bed at 10:30 pm
const mon = '2027-01-04', at = (h: number, m = 0, d = 4) => vi.setSystemTime(new Date(2027, 0, d, h, m)), work = () => blocks(mon).find(b => b.t === 'Work')!
beforeEach(() => { vi.useFakeTimers(); at(9); reset({ plan: { ...EXAMPLE, from: mon } }); setUI({ run: null }) })
afterEach(() => { vi.useRealTimers() })

test('it asks 10 minutes in, and gets stricter while it is ignored', () => {
  at(9, 9); expect(nudge(null)).toBeNull(); at(9, 10); expect(nudge(null)).toMatchObject({ level: 1, o: { t: 'Work' } })
  const s = { id: work().id, at: 550 }; at(9, 18); expect(nudge(s)!.level).toBe(2); at(9, 26); expect(nudge(s)).toMatchObject({ level: 3, pose: 'angry' })
})
test('an answer calms it down for 2 hours, 5 more minutes only for 5', () => {
  at(9, 10); hold(); at(9, 14); expect(nudge(null)).toBeNull(); at(9, 15); expect(nudge(null)).not.toBeNull()
  onIt(work().id); at(11, 14); expect(nudge(null)).toBeNull(); at(11, 15); expect(nudge(null)!.line).toMatch('still on it')
})
test('a timer, a mark, meals and free time are left alone', () => {
  at(9, 20); setUI({ run: { k: mon, id: 'x', t: 'Focus', m: 25, end: Date.now() + 9e5 } }); expect(nudge(null)).toBeNull(); setUI({ run: null }); expect(nudge(null)).not.toBeNull()
  setDay(mon, blocks(mon).map(b => b.t === 'Work' ? { ...b, d: true } : b)); expect(nudge(null)).toBeNull()
  at(13, 30); expect(nudge(null)).toBeNull(); at(20, 40); expect(nudge(null)).toBeNull()
})
test('drifting off twice makes the next question stricter, and the week adds it up', () => {
  at(9, 20); slipped(work(), 'Scrolling'); slipped(work(), 'Scrolling'); at(11, 20); expect(nudge(null)).toMatchObject({ level: 2 })
  slipped(work(), 'Chatting'); expect(drift(mon)).toEqual({ n: 3, w: 'Scrolling', hour: 540 }); expect(drift('2027-01-11')).toBeNull()
})
test('gentle never raises its voice, off is off, low energy and days off stay soft', () => {
  const s = { id: work().id, at: 540 }; at(10); setPrefs({ strict: 1 }); expect(nudge(s)!.level).toBe(1); setPrefs({ strict: 0 }); expect(nudge(s)).toBeNull()
  setPrefs({ strict: 3 }); expect(nudge(s)!.level).toBe(3); patchDay(mon, { low: [] }); expect(nudge(s)!.level).toBe(1)
})
test('it sends you to bed, and stops asking once you go', () => { at(22, 39); expect(nudge(null)).toBeNull(); at(22, 40); expect(nudge(null)!.id).toBe('bed'); at(23, 0); expect(nudge({ id: 'bed', at: 1360 })!.title).toBe('Bed. Now.'); onIt('bed'); expect(nudge(null)).toBeNull() })
test('it cheers halfway and before the end, once each, and only when you are on it', () => {
  at(11); expect(praise()).toBeNull(); onIt(work().id); expect(praise()).toMatchObject({ pose: 'laughing', key: work().id + ':half' }); praised(praise()!.key); expect(praise()).toBeNull()
  at(12, 52); expect(praise()!.title).toBe('Only 8 min left. Go on!'); at(13, 20); expect(praise()).toBeNull()
})
test('coming back after drifting off gets its own praise', () => { at(9, 30); slipped(work(), 'Videos'); at(11); expect(praise()!.title).toMatch('You came back') })
test('things done in a row count up, and a missed one starts again', () => {
  const b = (s: string) => [...s].map((c, i) => ({ id: 'b' + i, a: i, z: i + 1, t: 'x', d: c === 'd', x: c === 'x' }))
  expect(inRow(b('ddxddd.'))).toBe(3); expect(rowCheer(b('d'))).toBeNull(); expect(rowCheer(b('ddd'))![0]).toMatch('so cool'); expect(rowCheer(b('ddddddddd'))![0]).toMatch('9 in a row')
})
