import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { pack, unpack } from './backup'
import { emoji } from './emoji'
import { addGrow, dropGrow, fitting, growAsk, growKey, growth, patchGrow, put7, restNow } from './grow'
import { picks, startPick } from './quick'
import { blocks, day, EXAMPLE, patchDay, reset, setDay, setPrefs, setUI } from './store'
import { type Block } from './time'

const k = '2027-01-04', at = (h: number, m = 0) => vi.setSystemTime(new Date(2027, 0, 4, h, m)), b = (t: string, a: number, z: number, x: Partial<Block> = {}): Block => ({ id: t, t, a, z, ...x })
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(15); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }); setUI({ run: null, early: null }); setDay(k, [b('Work', 540, 840, { d: true }), b('Dinner', 1140, 1170)]) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('free time brings three ideas and says until when', () => { const g = growAsk()!; expect(g).toMatchObject({ room: 240, until: 1140, next: 'Dinner' }); expect(g.list.map(x => x.t)).toEqual(['Refine resume', 'Improve portfolio', 'Build project']) })
test('it leaves you alone when something is on, on a hard day, late, or in a short gap', () => {
  setDay(k, [b('Study', 890, 940), b('Dinner', 1140, 1170)]); expect(growAsk()).toBeNull(); setDay(k, [b('Dinner', 915, 940)]); expect(growAsk()).toBeNull()
  setDay(k, [b('Dinner', 1140, 1170)]); expect(growAsk()).not.toBeNull(); patchDay(k, { energy: 0 }); expect(growAsk()).toBeNull(); patchDay(k, { energy: 3, low: [] }); expect(growAsk()).toBeNull(); patchDay(k, { low: undefined }); at(21, 45); expect(growAsk()).toBeNull()
  at(15); setPrefs({ grow: false }); expect(growAsk()).toBeNull()
})
test('rest now stays quiet for two hours', () => { restNow(); expect(growAsk()).toBeNull(); at(17, 1); expect(growAsk()).not.toBeNull() })
test('starting one puts it on the day, and the time counts once it is done', () => {
  const p = growAsk()!.list[0], o = startPick({ from: 'grow', id: p.id, t: p.t, m: p.now, why: '' })!; expect(o).toMatchObject({ a: 900, z: 930, taskId: growKey('resume') }); expect(growAsk()).toBeNull(); expect(put7()).toEqual({})
  setDay(k, blocks(k).map(x => x.id === o.id ? { ...x, d: true, t: 'Fix my resume' } : x)); expect(put7()).toEqual({ resume: 30 }); at(15, 30); expect(growAsk()!.list.map(x => x.id)).toEqual(['portfolio', 'project', 'ai'])
  setDay(k, [...blocks(k), b('x', 600, 700, { d: true, taskId: growKey('ai') })]); expect(growAsk()).toBeNull() // two hours is enough for one day
})
test('a shorter gap gets a shorter session, and 20 minutes finds them too', () => { expect(fitting(32).map(x => x.now)).toEqual([30, 30, 30, 30]); expect(fitting(10)).toEqual([]); expect(picks(20).list.find(p => p.from === 'grow')).toMatchObject({ t: 'Refine resume', m: 20 }) })
test('not at the desk during work', () => { setDay(k, [b('Work', 540, 1080)]); expect(picks(30).list.some(p => p.from === 'grow')).toBe(false) })
test('the list is yours and is part of a backup', () => {
  addGrow('Practise English', 20); dropGrow('resume'); patchGrow('ai', { next: 'Watch lesson 4' }); expect(growth().map(x => x.t)).toEqual(['Improve portfolio', 'Build project', 'Study applied AI', 'Practise English']); expect(unpack(pack())!.grow).toEqual({ items: growth() })
  patchGrow('ai', { next: ' ' }); expect('next' in growth()[2]).toBe(false); expect(day(k).b).toHaveLength(2)
})
test('each has its own icon', () => { expect(['Refine resume', 'Improve portfolio', 'Build project', 'Study applied AI'].map(emoji)).toEqual(['📄', '🌐', '🚀', '🤖']) })
