import { beforeEach, expect, test } from 'vitest'
import { docs, link, put, reset, setDocs, setLink } from './store'
import { mergeDoc } from './merge'
import { fresh, join, round, unsaved, type Link, type Remote, type Row } from './sync'

let rows: Record<string, Row>, n: number, devices: Record<string, [Record<string, any>, Link | null]>
const server: Remote = {
  pull: async seen => structuredClone(Object.values(rows).filter(r => r.rev > seen).sort((a, b) => a.rev - b.rev)),
  push: async l => l.flatMap(({ id, data, rev }) => (rows[id]?.rev ?? 0) === rev || !rows[id] ? [{ id, rev: (rows[id] = { id, data: structuredClone(data), rev: ++n }).rev }] : []),
}
const on = (d: string) => { const [D, l] = devices[d]; reset(structuredClone(D)); setLink(l && structuredClone(l)) }
const off = (d: string) => { devices[d] = [structuredClone(docs()), structuredClone(link())] }
beforeEach(() => { rows = {}; n = 0; devices = { a: [{}, fresh('u')], b: [{}, fresh('u')] } })

test('what one device saves shows up on the other', async () => {
  on('a'); put('spent', { items: [{ id: '1', t: 'Tea', p: 20 }] }); expect(unsaved()).toBe(1); await round(server); expect(unsaved()).toBe(0); off('a')
  on('b'); await round(server); expect(docs().spent.items).toHaveLength(1); expect(unsaved()).toBe(0)
})
test('two devices that both changed a list offline keep both changes, and removals stay removed', async () => {
  on('a'); put('spent', { items: [{ id: '1', p: 1 }, { id: '2', p: 2 }] }); await round(server); off('a')
  on('b'); await round(server); put('spent', { items: [{ id: '2', p: 2 }, { id: 'b', p: 9 }] }); off('b')
  on('a'); put('spent', { items: [{ id: '1', p: 1 }, { id: '2', p: 5 }, { id: 'a', p: 7 }] }); await round(server); off('a')
  on('b'); await round(server); off('b'); on('a'); await round(server)
  const ids = (x: any) => x.spent.items.map((i: any) => i.id + i.p).sort()
  expect(ids(docs())).toEqual(['25', 'a7', 'b9']); expect(ids(devices.b[0])).toEqual(['25', 'a7', 'b9'])
})
test('a change made while the last one is being sent is not lost', async () => {
  on('a'); put('prefs', { peak: 'morning' })
  await round({ ...server, push: async l => { const r = await server.push(l); if (docs().prefs.peak === 'morning') put('prefs', { peak: 'evening' }); return r } })
  expect(unsaved()).toBe(1); await round(server); expect(rows.prefs.data.peak).toBe('evening')
})
test('leaving the account in the middle writes nothing back', async () => {
  on('a'); put('prefs', { peak: 'morning' })
  await round({ ...server, pull: async () => { setLink(null); setDocs({}, true); return [{ id: 'spent', data: { items: [] }, rev: 3 }] } })
  expect(docs()).toEqual({}); expect(link()).toBe(null)
})
test('joining an account that already has a planner: replace, or add to it', async () => {
  rows = { prefs: { id: 'prefs', data: { peak: 'evening' }, rev: 1 }, spent: { id: 'spent', data: { items: [{ id: 'x', p: 1 }] }, rev: 2 } }; n = 2
  const local = { prefs: { peak: 'morning', strict: 3 }, spent: { items: [{ id: 'y', p: 2 }] }, 'd-2027-01-04': { mood: 3 } }
  reset(structuredClone(local)); await join('u', server, false); expect(docs()['d-2027-01-04']).toBeUndefined(); expect(docs().spent.items).toHaveLength(1)
  reset(structuredClone(local)); await join('u', server, true)
  expect(rows.prefs.data).toEqual({ peak: 'evening', strict: 3 }); expect(rows.spent.data.items).toHaveLength(2); expect(rows['d-2027-01-04'].data.mood).toBe(3); expect(unsaved()).toBe(0)
})
test('a day changed on two devices keeps ticks and new things without overlaps', () => {
  const w = { id: 'w', t: 'Work', a: 540, z: 780 }, r = { id: 'r', t: 'Read', a: 1200, z: 1230 }
  const v = mergeDoc('d-2027-01-04', { b: [w, r] }, { b: [w, { ...r, d: true }], mood: 2 }, { b: [{ ...w, z: 600 }, { id: 'c', t: 'Call', a: 600, z: 630, n: 1 }, { ...w, id: 'wb', a: 630 }, r], litres: 2 })
  expect(v).toMatchObject({ mood: 2, litres: 2 }); expect(v.b.find((x: any) => x.id === 'r').d).toBe(true); expect(v.b.some((x: any) => x.id === 'c')).toBe(true)
  v.b.forEach((x: any, i: number) => { if (i) expect(x.a).toBeGreaterThanOrEqual(v.b[i - 1].z) })
})
