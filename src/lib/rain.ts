import { add, nowMin, today, type Block } from './time'
import { bed, blocks, day, wake } from './store'
import type { Sky } from './sky'

const WET = /\b(walk\w*|run|running|jog\w*|cycl\w*|bike|hik(e|ing)|dog|garden\w*|park|picnic|football|cricket|tennis|outside)\b/i
const LIKELY = 60, DRY = 30
/** The highest chance of rain in these minutes. `wet` holds one value for each hour from today's midnight on. Null when it is not known. */
export function chance(wet: number[] | undefined, a: number, z: number): number | null {
  const l = wet?.slice(Math.floor(a / 60), Math.ceil(z / 60)) ?? []; return l.length ? Math.max(...l) : null
}
export type Rain = { o: Block; p: number; /** a dry, free time for it */ to: { k: string; a: number } | null }
/** The next thing you do outside today that will probably get wet, and where it could go. Only added things can go to tomorrow. */
export function rain(s: Sky | null): Rain | null {
  const k = today(); if (s?.k !== k) return null
  const o = blocks(k).find(b => b.a > nowMin() && !b.d && !b.x && WET.test(b.t) && !day(k).dry?.includes(b.id) && (chance(s.wet, b.a, b.z) ?? 0) >= LIKELY); if (!o) return null
  const m = o.z - o.a, find = (d: string, off: number) => {
    const rest = blocks(d).filter(b => b.id !== o.id), lo = d === k ? Math.max(wake(d), nowMin() + 10) : wake(d), hi = Math.min(1440, bed(d)) - m, ok: number[] = []
    for (let a = Math.ceil(lo / 15) * 15; a <= hi; a += 15) if (!rest.some(b => b.a < a + m && b.z > a) && (chance(s.wet, off + a, off + a + m) ?? 100) <= DRY) ok.push(a)
    return ok.length ? { k: d, a: ok.reduce((x, a) => Math.abs(a - o.a) < Math.abs(x - o.a) ? a : x) } : null
  }
  return { o, p: chance(s.wet, o.a, o.z)!, to: find(k, 0) ?? (o.n ? find(add(k, 1), 1440) : null) }
}
