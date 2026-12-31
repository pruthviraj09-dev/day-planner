import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { alerts, dropMove, gain, holdings, invest, invested, later, move, nth, passed, setEnd, setHabit, snooze, takenOut, thirsty, tree, value, worth } from './invest'
import { upcoming } from './ring'
import { safe } from './budget'
import { EXAMPLE, reset, undo, change } from './store'

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); vi.setSystemTime(new Date(2027, 0, 19, 10)); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const h = (t: string) => holdings().find(x => x.t === t)!

test('the same place adds up, and is split by kind', () => {
  const s = safe(); invest('Index fund', 'fund', 5000, '2026-12-05'); invest(' index FUND', 'fund', 5000); invest('SBI', 'fd', 30000, '2026-11-01'); expect(holdings()).toHaveLength(2)
  expect(invested()).toMatchObject({ put: 40000, now: 40000, month: 5000, gain: null, open: 2, by: [{ kind: 'fd', p: 30000 }, { kind: 'fund', p: 10000 }] }); expect(safe()).toEqual(s)
})
test('up and down, also after adding or taking out', () => {
  invest('Gold', 'gold', 10000); const id = h('Gold').id; expect(gain(h('Gold'))).toBeNull(); value(id, 12000); expect(gain(h('Gold'))).toBe(2000)
  move(id, 1000); expect([worth(h('Gold')), gain(h('Gold'))]).toEqual([13000, 2000]); move(id, -13000); expect([worth(h('Gold')), takenOut(h('Gold')), gain(h('Gold'))]).toEqual([0, 13000, 2000]); expect(invested().by).toEqual([])
  value(id, 0); expect(gain(h('Gold'))).toBe(2000)
})
test('removing entries', () => {
  invest('A', 'stock', 100); value(h('A').id, 90); move(h('A').id, 50); dropMove(h('A').id, h('A').moves[1].id); expect([worth(h('A')), gain(h('A'))]).toEqual([90, -10])
  change(() => dropMove(h('A').id, h('A').moves[0].id), 'x'); expect(holdings()).toEqual([]); undo(); expect(holdings()).toHaveLength(1)
})
test('warns from your own numbers', () => {
  invest('Bank', 'fd', 80000); invest('Fund', 'fund', 20000); expect(alerts().map(a => a.id)).toEqual(['basket']); expect(alerts()[0].t).toMatch(/^80%/)
  setEnd(h('Bank').id, '2027-01-24'); value(h('Fund').id, 16000); expect(alerts().map(a => a.t)).toEqual(['Bank ends in 5 days', 'Fund is down 20%', '83% of your eggs are in one basket'])
  setEnd(h('Bank').id, '2027-01-18'); expect(alerts()[0].t).toBe('Bank has ended'); vi.setSystemTime(new Date(2027, 3, 1, 10)); expect(alerts().some(a => a.t === 'How is Fund doing?')).toBe(true)
})
test('reminds on the monthly day, already planned weeks ahead, until something went in', () => {
  invest('Fund', 'fund', 5000, '2026-12-05'); setHabit(h('Fund').id, { day: 31, p: 5000 }); expect(thirsty()).toEqual([]); expect(upcoming().filter(r => r.id.includes(':water')).map(r => r.id.slice(0, 10))).toEqual(['2027-01-31'])
  vi.setSystemTime(new Date(2027, 0, 28, 10)); expect(upcoming().find(r => r.id.includes(':water'))).toMatchObject({ id: expect.stringMatching(/^2027-01-31/), url: '/money' })
  vi.setSystemTime(new Date(2027, 1, 28, 10)); expect(thirsty()).toHaveLength(1); expect(tree().dry).toBe(true); snooze(h('Fund').id, '2027-03-03'); expect(thirsty()).toEqual([])
  vi.setSystemTime(new Date(2027, 2, 31, 10)); expect(thirsty()).toHaveLength(1); move(h('Fund').id, 5000); expect(thirsty()).toEqual([])
  setEnd(h('Fund').id, '2027-04-02'); expect(upcoming().filter(r => r.id.includes(':end'))).toHaveLength(1)
})
test('the tree grows with months, not with amounts', () => {
  expect(tree()).toMatchObject({ stage: 0, months: 0, total: 0 }); invest('A', 'stock', 1e6); expect(tree()).toMatchObject({ stage: 1, streak: 1 }); invest('A', 'stock', 1, '2026-12-01'); invest('A', 'stock', 1, '2026-10-01'); expect(tree()).toMatchObject({ stage: 2, months: 3, streak: 2, grow: 4, to: 25e5 })
  expect(passed(900, 200)).toBe(1000); expect(passed(0, 60000)).toBe(50000); expect(passed(1000, 10)).toBeNull(); expect([1, 2, 3, 11, 12, 21, 22, 31].map(nth)).toEqual(['1st', '2nd', '3rd', '11th', '12th', '21st', '22nd', '31st'])
})
test('the time machine', () => { expect(later(1000, 100, 1, 0)).toEqual({ put: 2200, v: 2200 }); expect(later(1000, 0, 2, 10).v).toBe(1210) })
