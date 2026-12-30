import { expect, test } from 'vitest'
import { emoji } from './emoji'
import { cat } from './engine'
import { poseFor, sizeOf } from './me'

const is = (l: Record<string, string>) => { for (const [t, e] of Object.entries(l)) expect([t, emoji(t)]).toEqual([t, e]) }
test('driving class, however it is written', () => { for (const t of ['Car driving class', 'driving class', 'Driving lesson', 'Driving test', 'Learn driving', 'learn to drive', 'Car class', 'Driving school', 'Bike driving classes']) { expect([t, emoji(t)]).toEqual([t, '🚗']); expect(cat(t)).not.toBe('travel') } })
test('many other things have their own icon', () => is({ 'Cricket match': '🏏', 'Badminton with Sam': '🏸', 'Table tennis': '🏓', Haircut: '💇', 'Dance class': '💃', 'Piano lesson': '🎹', 'French class': '🗣️', 'Maths tuition': '🧮', 'Pottery class': '🏺', 'Car service': '🔧', 'Fill petrol': '⛽', 'Fix the shelf': '🪚', 'Water the plants': '🪴', 'Walk the dog': '🐕', 'Go to the bank': '🏦', 'File ITR': '🧾', Temple: '🛕', 'Job interview': '💼', 'Baking cake': '🧁', 'Pack bags': '🧳', 'Some class': '🎓', 'Eye test': '👓' }))
test('what worked before still does', () => is({ Work: '💻', Commute: '🚌', Lunch: '🍱', 'Cook dinner': '🥘', Workout: '🏋️', 'Evening walk': '🚶', Meeting: '🤝', 'Buy cricket bat': '🛒', 'Pay car insurance': '💳', 'Call plumber': '📞', 'Read 10 pages': '📖', 'Watch football': '📌', Laundry: '🧺', 'Wake up and get ready': '🌅', 'Free time': '🎧', Zzyzx: '📌' }))
test('words inside other words are not mixed up', () => { expect(cat('Team training')).toBe('other'); expect(cat('Call parents')).toBe('other'); expect(emoji('Processing papers')).toBe('📌'); expect(cat('Cricket')).toBe('health'); expect(cat('Train to Pune')).toBe('travel') })
test('his picture exists for each', () => { for (const t of ['Car driving class', 'Cricket', 'Haircut', 'Temple', 'Fix the tap']) expect(sizeOf(poseFor(t))).toHaveLength(2) })
