import type { Day } from './store'

/** Water is counted in litres, one 1 L bottle at a time. Days saved before that counted 250 ml glasses. */
export const litres = (d: Day) => d.litres ?? (d.water ?? 0) / 4
/** How full bottle number i is, from 0 to 1. */
export const level = (l: number, i: number) => Math.min(1, Math.max(0, l - i))
/** Tapping a bottle fills it halfway, then fully, then empties it. */
export const sip = (l: number, i: number) => { const f = level(l, i); return i + (f < .5 ? .5 : f < 1 ? 1 : 0) }
