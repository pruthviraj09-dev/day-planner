import { add, date, key, today, uid, type Block, type Task } from './time'
import { blocks, holidays, isOff, later, setDay, setLater } from './store'
import { onDay, suggest, type Option } from './engine'


/** What a month is made of, and the longest run of days off that touches it. */
export function monthFacts(k: string) {
  const d = date(k), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), days = Array.from({ length: n }, (_, i) => key(new Date(d.getFullYear(), d.getMonth(), i + 1)))
  let best = { n: 0, from: '' }
  for (const x of days) if (isOff(x)) { let a = x, len = 1; while (isOff(add(a, -1)) && len < 31) { a = add(a, -1); len++ } let z = x; while (isOff(add(z, 1)) && len < 31) { z = add(z, 1); len++ } if (len > best.n) best = { n: len, from: a } }
  return { work: days.filter(x => !isOff(x)).length, off: days.filter(isOff).length, holidays: days.filter(x => x in holidays()).length, best }
}
/** Holidays and things you added in the coming weeks, soonest first. */
export function comingUp(span = 60) {
  const out: { k: string; t: string; o?: Block }[] = []
  for (let i = 0; i <= span; i++) { const k = add(today(), i); if (holidays()[k]) out.push({ k, t: holidays()[k] }); blocks(k).filter(o => o.n && !o.d && !o.x).forEach(o => out.push({ k, t: o.t, o })) }
  return out
}
/** Adds something to a day: at its own time when it has one, otherwise in the first good free gap. Null means it went to the waiting list. */
export function addTo(k: string, task: Task, text: string): Option | null {
  const day = task.k ?? k, o = task.start != null ? onDay({ ...task, k: day }, day).find(x => x.kind === 'at' && !x.off && !x.replaces) : suggest({ ...task, k: day }).find(x => x.kind === 'free' || x.kind === 'ease' || x.kind === 'shift')
  if (o) setDay(o.k, o.b); else setLater([...later(), { id: uid(), text, t: task.t, m: task.m, timing: task }])
  return o ?? null
}
/** Moves an added thing to another day, at the same time if that is free there, then in a free gap, then by making room as adding does. */
export function moveDay(o: Block, from: string, to: string): Option | null {
  if (from === to || to < today()) return null
  const all = onDay({ t: o.t, m: o.z - o.a, taskId: o.taskId ?? (o.n ? o.id : `${from}:${o.id}`), k: to, start: o.a, lo: 0, hi: 1440 }, to), spot = all.find(x => x.kind === 'at' && x.score === 1000) ?? all.find(x => x.kind === 'free') ?? all.find(x => x.kind === 'at' && !x.off && !x.replaces) ?? all.find(x => x.kind === 'ease' || x.kind === 'shift')
  if (!spot) return null
  setDay(from, blocks(from).filter(b => b.id !== o.id)); setDay(to, spot.b)
  return spot
}
