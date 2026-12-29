/* Turning clock hands. Times are minutes since midnight; angles are degrees clockwise from 12. */
const wrap = (n: number, by: number) => ((n % by) + by) % by
export const hands = (v: number) => ({ hour: (v % 720) / 2, minute: (v % 60) * 6 })
export const angleAt = (x: number, y: number) => wrap(Math.atan2(x, -y) * 180 / Math.PI, 360)
/** The minute hand moves in fives, and carries the hour along when it passes 12. */
export function turnMinute(v: number, angle: number): number {
  const m = v % 60, to = Math.round(angle / 30) * 5, by = wrap(to - m + 30, 60) - 30
  return wrap(v + by, 1440)
}
/** The hour hand keeps the minutes and stays in the same half of the day. */
export function turnHour(v: number, angle: number): number {
  v = wrap(v, 1440); const m = v % 60, h = wrap(Math.round((angle - m / 2) / 30), 12)
  return (v >= 720 ? 720 : 0) + h * 60 + m
}
/** Which hand a press belongs to: the one whose tip is nearer. */
export function nearest(v: number, x: number, y: number, hourLen: number, minuteLen: number): 'hour' | 'minute' {
  const h = hands(v), d = (a: number, l: number) => Math.hypot(x - Math.sin(a * Math.PI / 180) * l, y + Math.cos(a * Math.PI / 180) * l)
  return d(h.hour, hourLen) < d(h.minute, minuteLen) ? 'hour' : 'minute'
}
