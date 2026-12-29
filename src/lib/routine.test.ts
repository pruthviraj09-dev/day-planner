import { expect, test } from 'vitest'
import { BASICS, DAY, fit, fromBasics, gap, place } from './routine'
import type { Block } from './time'
import { JOB } from './engine'

const tidy = (b: Block[]) => b.forEach((x, i) => { expect(x.z).toBeGreaterThan(x.a); if (i) expect(x.a).toBeGreaterThanOrEqual(b[i - 1].z) })
test('every set of answers gives a day without overlaps that ends before bed', () => {
  for (const wake of [300, 390, 480, 520]) for (const start of [540, 600]) for (const len of [480, 540, 600]) for (const commute of [0, 15, 45, 90]) for (const lunch of [720, 780]) {
    if (start - commute < wake || start + len + commute > wake + DAY) continue
    const b = fromBasics({ wake, start, end: start + len, commute, lunch }); tidy(b)
    expect(b[b.length - 1].z).toBeLessThanOrEqual(wake + DAY)
    expect(b.filter(x => JOB.test(x.t)).reduce((s, x) => s + x.z - x.a, 0)).toBe(len - 60)
  }
})
test('placing never overlaps, and splits work like lunch', () => {
  const b = fromBasics(BASICS), n: Block = { id: 'rn', t: 'Coffee', a: 600, z: 615 }
  const r = place(b, n); tidy(r); expect(r.filter(x => JOB.test(x.t)).length).toBe(3)
  for (const x of b) for (let a = 390; a < 1300; a += 25) tidy(place(b, { ...x, a, z: a + x.z - x.a }))
})
test('an evening past bedtime is brought back', () => {
  for (const lim of [1350, 1320, 1290, 1200, 1130]) { const r = fit(fromBasics(BASICS), lim); tidy(r.b); expect(Math.max(...r.b.map(x => x.z))).toBeLessThanOrEqual(lim) }
  expect(fit(fromBasics(BASICS), 1320).dropped).toEqual([])
})
test('gaps', () => { const b = fromBasics(BASICS); expect(gap(b, 30, 1260, 390, 1350)).toBe(1275); expect(gap(b, 300, 1260, 390, 1350)).toBeNull() })
