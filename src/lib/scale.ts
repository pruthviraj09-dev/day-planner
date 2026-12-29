import type { Block } from './time'

/** The least height a block can have and still fit its name and marks. */
export const ROOM = 33
/** Turns minutes into pixels and back. Time is drawn to scale, except that short blocks stretch their own minutes until they have room. */
export function scale(b: Block[], from: number, to: number, per: number, room = ROOM) {
  const cuts = [...new Set([from, to, ...b.flatMap(o => [o.a, o.z])])].filter(m => m >= from && m <= to).sort((x, y) => x - y)
  const at: [number, number][] = [[from, 0]]
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1], z = cuts[i], rate = Math.max(per, ...b.filter(o => o.a <= a && o.z >= z).map(o => room / (o.z - o.a)))
    at.push([z, at[i - 1][1] + (z - a) * rate])
  }
  const walk = (v: number, x: 0 | 1, y: 0 | 1) => {
    const end = at[at.length - 1]
    if (v <= at[0][x]) return at[0][y] + (v - at[0][x]) * (x ? 1 / per : per)
    if (v >= end[x]) return end[y] + (v - end[x]) * (x ? 1 / per : per)
    const i = at.findIndex(p => p[x] >= v), p = at[i - 1], q = at[i]
    return p[y] + (v - p[x]) / (q[x] - p[x]) * (q[y] - p[y])
  }
  return { y: (m: number) => walk(m, 0, 1), minute: (px: number) => walk(px, 1, 0) }
}
