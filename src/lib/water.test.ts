import { expect, test } from 'vitest'
import { level, litres, sip } from './water'

test('older days counted in glasses still read right', () => { expect(litres({ water: 6 })).toBe(1.5); expect(litres({ water: 8, litres: 1 })).toBe(1); expect(litres({})).toBe(0) })
test('a tap fills a bottle by half, then fully, then empties it', () => {
  expect(sip(0, 0)).toBe(.5); expect(sip(.5, 0)).toBe(1); expect(sip(1, 0)).toBe(0)
  expect(sip(1.25, 1)).toBe(1.5); expect(sip(0, 1)).toBe(1.5)
  expect([level(1.5, 0), level(1.5, 1), level(1.5, 2)]).toEqual([1, .5, 0])
})
