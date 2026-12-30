import { blocks, change, day, patchDay, plan, setDay, setMissed } from './store'
import { buyDone } from './buy'
import { allSpends } from './money'
import { isRep } from './repeat'
import { freshSteps } from './tasks'

export type Act = { id: string; act: string }
/** Puts in what was tapped on the lock screen. An answer you already gave in the planner stays as it is. Returns what was done, in words. */
export function applyActs(list: Act[]): string[] {
  const out: string[] = []; if (!plan() || !list.length) return out
  const todo = list.flatMap(({ id, act }) => {
    const [k, kind = ''] = id.replace(/^z:/, '').split(':'); if (!/^\d{4}-\d\d-\d\d$/.test(k)) return []
    if (kind === 'spent') return act === 'none' && !day(k).noSpend && !allSpends().some(x => x.k === k) ? [{ t: 'nothing spent', f: () => patchDay(k, { noSpend: true }) }] : []
    const o = /^[te]/.test(kind) ? blocks(k).find(b => b.id.slice(0, 40) === kind.slice(1)) : undefined; if (!o || o.d || o.x) return []
    return act === 'done' ? [{ t: `${o.t} is done`, f: () => { setDay(k, blocks(k).map(b => b.id === o.id ? { ...b, d: true, x: false } : b)); buyDone(o.t, k, true); if (isRep(o.id)) freshSteps(o.t) } }]
      : act === 'skip' ? [{ t: `${o.t} is skipped`, f: () => setMissed(k, o.id, true) }] : []
  })
  if (todo.length) change(() => todo.forEach(x => { x.f(); out.push(x.t) }), `From your phone: ${todo.map(x => x.t).join(', ')}.`)
  return out
}
