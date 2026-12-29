import { expect, test } from 'vitest'
import { angleAt, hands, turnHour, turnMinute } from './dial'

test('angles run clockwise from 12', () => { expect([angleAt(0, -1), angleAt(1, 0), angleAt(0, 1), angleAt(-1, 0)]).toEqual([0, 90, 180, 270]) })
test('putting a hand where it already is changes nothing', () => {
  for (let v = 0; v < 1440; v += 5) { expect(turnMinute(v, hands(v).minute)).toBe(v); expect(turnHour(v, hands(v).hour)).toBe(v) }
})
test('the minute hand carries the hour past 12, both ways and over midnight', () => {
  expect(turnMinute(9 * 60 + 55, 0)).toBe(600); expect(turnMinute(600, 330)).toBe(595)
  expect(turnMinute(1435, 0)).toBe(0); expect(turnMinute(0, 330)).toBe(1435)
  let v = 390; for (let a = 180; a <= 180 + 720; a += 30) v = turnMinute(v, a % 360); expect(v).toBe(390 + 120)
})
test('the hour hand keeps minutes and am or pm', () => { expect(turnHour(390, 285)).toBe(9 * 60 + 30); expect(turnHour(18 * 60, 210)).toBe(19 * 60); expect(turnHour(1440, 30)).toBe(60) })
