import { expect, test } from 'vitest'
import { pack, restore, unpack } from './backup'
import { change, docs, link, put, reset, setLink, undo } from './store'
import { fresh } from './sync'

test('a backup brings everything back, and can be undone', () => {
  reset({}); put('spent', { items: [{ id: 'a' }] }); const file = pack()
  put('spent', { items: [] }); put('d-2027-01-04', { mood: 2 }); setLink(fresh('u'))
  globalThis.window ??= globalThis as any
  change(() => restore(unpack(file)!), 'x'); expect(docs()).toEqual({ spent: { items: [{ id: 'a' }] }, 'd-2027-01-04': {} }); expect(Object.keys(link()!.base).sort()).toEqual(['d-2027-01-04', 'spent'])
  undo(); expect(docs().spent.items).toEqual([]); expect(docs()['d-2027-01-04'].mood).toBe(2)
})
test('other files are refused', () => { for (const x of ['', '{}', '[]', '{"app":"day-planner","docs":{}}', '{"app":"day-planner","docs":{"<b>":{}}}', '{"app":"day-planner","docs":{"spent":[1]}}']) expect(unpack(x)).toBe(null) })
