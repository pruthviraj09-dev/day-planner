import { add, today } from './time'
import { day, habitDone, habitDue, type Habit } from './store'

/** Days in a row it was done, counting only the days it is due. Today, low energy and sick days never break it. */
export function streak(h: Habit): number {
  let n = habitDone(h.id, today()) ? 1 : 0, k = today()
  for (let i = 0; i < 400; i++) { k = add(k, -1); if (!habitDue(h, k)) continue; if (habitDone(h.id, k)) n++; else if (!day(k).low && !day(k).tpl?.rest) break }
  return n
}
