import { cat, type Cat } from './engine'
import { known } from './known'

/* First match wins, so the specific activities come before the general ones. */
const FACES: [RegExp, string][] = [
  [/\b(slept|sleep|nap)/i, '😴'], [/\brest(ed)?\b/i, '😌'], [/scroll/i, '📱'], [/worked/i, '💻'], [/\b(wake|ready|morning)\b/i, '🌅'], [/breakfast/i, '🍳'], [/lunch/i, '🍱'], [/cook/i, '🥘'], [/dinner|supper/i, '🍽️'], [/coffee/i, '☕'], [/\btea\b/i, '🍵'], [/snack/i, '🍎'], [/water/i, '💧'],
  [/^focus$/i, '🎧'], [/break$/i, '☕'], [/dentist/i, '🦷'], [/doctor|clinic|hospital/i, '🩺'], [/meditat|yoga/i, '🧘'], [/stretch/i, '🤸'], [/\bwalk/i, '🚶'], [/\brun\b|running/i, '🏃'], [/swim/i, '🏊'], [/gym|workout|exercise/i, '🏋️'],
  [/\b(tv|movie|show|netflix)\b/i, '🍿'], [/gam(e|ing)/i, '🎮'], [/music|guitar|piano|\bsing/i, '🎸'], [/\b(read|book)/i, '📖'], [/\b(call|phone)\b/i, '📞'], [/family|kids|parents/i, '👨‍👩‍👧'], [/friend|party|birthday/i, '🎉'], [/nap|rest\b|relax/i, '🛋️'],
  [/grocer|\bshop|\bbuy/i, '🛒'], [/\b(pay|rent|bills?|bank)/i, '💳'], [/laundry/i, '🧺'], [/clean|dishes|chore/i, '🧹'], [/study|learn|exam|course/i, '📚'], [/cod(e|ing)/i, '⌨️'], [/report|writ/i, '✍️'], [/plan\b/i, '🗓️'], [/meeting/i, '🤝'], [/hobb|draw|paint/i, '🎨'],
]
const KIND: Record<Cat, string> = { work: '💻', travel: '🚌', food: '🍽️', health: '💪', chill: '🎧', home: '🏠', other: '📌' }
export const emoji = (t: string) => known(t)?.e ?? FACES.find(([r]) => r.test(t))?.[1] ?? KIND[cat(t)]
