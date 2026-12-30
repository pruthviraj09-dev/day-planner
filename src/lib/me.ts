import size from './me.json'
import looks from './looks.json'
import { cat } from './engine'
import { known } from './known'

/* The character: every picture has the same face, cap and tee (made by tools/me.mjs). */
export type Pose = keyof typeof size
/** What he wears at higher levels, see levels.ts. '' is just him. */
export type Look = keyof typeof looks | ''
export const sizeOf = (p: Pose, l: Look = '') => (l ? looks[l] : size)[p] as [number, number]
export const srcOf = (p: Pose, l: Look = '') => `/me/${l ? l + '/' : ''}${p}.webp`
const DO: [RegExp, Pose][] = [[/^buy\b/i, 'shop'], [/^pay\b|\b(rent|bills?|bank|budget)\b/i, 'money'], [/\bsleep\b/i, 'bed'], [/\bnap\b|meditat|yoga|relax|\brest\b/i, 'calm'], [/\b(wake|ready|shower|morning)\b/i, 'wake'], [/cook/i, 'cook'], [/breakfast|brunch|lunch|dinner|supper|snack|\beat\b/i, 'eat'],
  [/coffee|\btea\b|\bbreak\b/i, 'coffee'], [/water/i, 'water'], [/grocer|shop|\bbuy\b/i, 'shop'], [/walk|\bdog\b|\brun\b|running|hike/i, 'walk'], [/\btv\b|movie|watch|series|netflix/i, 'tv'], [/gam(e|ing)/i, 'game'], [/guitar|music|sing|piano|practi[sc]e/i, 'music'],
  [/\bread|\bbook/i, 'read'], [/\b(call|phone)\b/i, 'call'], [/party|birthday/i, 'party'], [/family|friend|kids|date night/i, 'love'], [/plant|garden/i, 'plant'], [/study|learn|exam|course|writ|report|\bplan\b/i, 'study']]
const KIND = { work: 'work', travel: 'ride', food: 'eat', health: 'gym', chill: 'tv', home: 'clean', other: 'ok' } as const
/** What the character does during an activity. */
export const poseFor = (t: string): Pose => known(t)?.pose ?? DO.find(([r]) => r.test(t))?.[1] ?? KIND[cat(t)]
/** The four answers to "how was today", as faces. */
export const FACES: [Pose, string][] = [['sad', 'Rough'], ['calmface', 'Okay'], ['happy', 'Good'], ['adore', 'Great']]
/** What happens when you tap the character again and again. */
export const POKES: [Pose, string][] = [['wink', 'Hey, that tickles!'], ['laughing', 'Haha, stop it!'], ['shocked', 'Whoa, I was concentrating!'], ['adore', 'Okay, I like you too.'], ['angry', 'Back to your list. Now!']]
/** Little things that float up next to some pictures. */
export const BITS: Partial<Record<Pose, string>> = { bed: 'z', calm: '♪', sleepy: 'z', love: '♥', adore: '♥', music: '♫', party: '★', trophy: '★', plant: '♥' }
