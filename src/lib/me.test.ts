import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import size from './me.json'
import { FACES, POKES, poseFor } from './me'

test('activities get a fitting picture', () => {
  const want = { 'Wake up and get ready': 'wake', Workout: 'gym', Breakfast: 'eat', Commute: 'ride', Work: 'work', 'Tea break': 'coffee', 'Cook dinner': 'cook', Dinner: 'eat', TV: 'tv', Gaming: 'game', Read: 'read', 'Evening walk': 'walk', Groceries: 'shop', Laundry: 'clean', 'Call family': 'call', 'Family time': 'love', Study: 'study', Meditate: 'calm', Sleep: 'bed' }
  expect(Object.fromEntries(Object.keys(want).map(t => [t, poseFor(t)]))).toEqual(want)
})
test('every picture the site can ask for is there', () => { for (const p of [...Object.keys(size), ...[...FACES, ...POKES].map(x => x[0])]) expect(existsSync(`public/me/${p}.webp`), p).toBe(true) })
