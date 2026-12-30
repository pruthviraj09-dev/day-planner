import { add, today } from './time'
import { put, saved } from './store'
import { lastPaid, next, running, type Bill } from './money'

/** When he last asked about a subscription, and how often in a row the answer was no. */
type Clue = { k: string; n: number }
const clues = () => saved<Record<string, Clue>>('clues') ?? {}
const AGAIN = 30
/** The one to ask about: paid at least once, not asked for a month, and renewing soonest. One question a day is enough. */
export function openCase(): Bill | null {
  const c = clues(), t = today(); if (Object.values(c).some(x => x.k === t)) return null
  return running(true).filter(b => lastPaid(b) && (!c[b.id] || c[b.id].k <= add(t, -AGAIN))).sort((a, b) => next(a)!.k.localeCompare(next(b)!.k))[0] ?? null
}
export const nos = (id: string) => clues()[id]?.n ?? 0
export const answer = (id: string, used: boolean) => put('clues', { items: { ...clues(), [id]: { k: today(), n: used ? 0 : nos(id) + 1 } } })
