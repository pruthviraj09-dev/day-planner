import { add, SLEEP, span, today } from './time'
import { day } from './store'

export type Mood = 'new' | 'purr' | 'okay' | 'grumpy' | 'cross'
/** The cat lives on your sleep: every short night of the last week adds up, and longer ones pay it back. */
export function cat(k = today()): { mood: Mood; debt: number; nights: number; line: string } {
  let debt = 0, nights = 0
  for (let i = 6; i >= 0; i--) { const s = day(add(k, -i)).slept; if (s) { nights++; debt = Math.max(0, debt + SLEEP - (s[1] - s[0])) } }
  const mood: Mood = !nights ? 'new' : debt < 45 ? 'purr' : debt < 150 ? 'okay' : debt < 300 ? 'grumpy' : 'cross'
  const line = { new: 'Tell me how you slept, and I will tell you how I feel.', purr: 'Purrr. You sleep well, I sleep well.', okay: `You owe me ${span(debt)} of sleep. An early night would do.`, grumpy: `${span(debt)} short this week. I am not in the mood.`, cross: `${span(debt)} short! Bed. Tonight. No discussion.` }[mood]
  return { mood, debt, nights, line }
}
