import { expect, test } from 'vitest'
import { ROOM, scale } from './scale'

const b = [{ id: 'a', a: 540, z: 550, t: 'Meditate' }, { id: 'b', a: 550, z: 555, t: 'Stretch' }, { id: 'c', a: 600, z: 720, t: 'Work' }]
test('short blocks get room and never run into the next one', () => {
  const s = scale(b, 480, 780, 1.6)
  expect(s.y(550) - s.y(540)).toBeCloseTo(ROOM); expect(s.y(555) - s.y(550)).toBeCloseTo(ROOM)
  expect(s.y(720) - s.y(600)).toBeCloseTo(192); expect(s.y(540)).toBeCloseTo(96)
})
test('pixels turn back into the same minute, also outside the day drawn', () => {
  const s = scale(b, 480, 780, 1.6)
  for (const m of [450, 480, 543, 553, 580, 700, 780, 800]) expect(s.minute(s.y(m))).toBeCloseTo(m)
})
