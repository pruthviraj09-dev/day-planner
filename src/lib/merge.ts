import { sort, type Block } from './time'
import { APPT, carve, FIXED, JOB } from './engine'

const isMap = (v: any): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)
const isList = (v: any): v is { id: string }[] => Array.isArray(v) && v.every(x => isMap(x) && typeof x.id === 'string')
/** Same content, whatever order the keys are in: the database does not keep it. */
export function same(a: any, b: any): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]))
  if (!isMap(a) || !isMap(b)) return false
  const k = [...new Set([...Object.keys(a), ...Object.keys(b)])]
  return k.every(x => same(a[x], b[x]))
}
/** Combines two versions that both grew out of `base`. What only one side changed is kept; if both changed the same thing, `mine` wins. */
export function merge(base: any, mine: any, other: any): any {
  if (same(mine, other) || same(base, other)) return mine
  if (same(base, mine)) return other
  if (isMap(mine) && isMap(other)) {
    const b = isMap(base) ? base : {}, out: Record<string, any> = {}
    for (const k of new Set([...Object.keys(other), ...Object.keys(mine)])) { const v = merge(b[k], mine[k], other[k]); if (v !== undefined) out[k] = v }
    return out
  }
  if (isList(mine) && isList(other) && mine.length + other.length) {
    const b = isList(base) ? base : [], at = (l: { id: string }[], id: string) => l.find(x => x.id === id)
    return [...new Set([...mine, ...other].map(x => x.id))].map(id => merge(at(b, id), at(mine, id), at(other, id))).filter(x => x !== undefined)
  }
  return mine
}
/** Reverses only the fields still equal to the result of an action. Later edits win. */
export function reverseChange(before: any, after: any, current: any): any {
  if (same(before, after)) return current
  if (same(current, after)) return before
  if (isMap(current) && isMap(after) && (before === undefined || isMap(before))) {
    const old = before ?? {}, out = { ...current }
    for (const k of new Set([...Object.keys(old), ...Object.keys(after)])) {
      const v = reverseChange(old[k], after[k], current[k]); if (v === undefined) delete out[k]; else out[k] = v
    }
    return out
  }
  if (isList(current) && isList(after) && (before === undefined || isList(before))) {
    const old = before ?? [], at = (l: { id: string }[], id: string) => l.find(x => x.id === id)
    return [...new Set([...current, ...old, ...after].map(x => x.id))].map(id => reverseChange(at(old, id), at(after, id), at(current, id))).filter(x => x !== undefined)
  }
  if (Array.isArray(before) && Array.isArray(after) && Array.isArray(current) && [...before, ...after, ...current].every(x => typeof x === 'string')) {
    return [...new Set([...current.filter(x => !after.includes(x) || before.includes(x)), ...before.filter(x => !after.includes(x))])]
  }
  return current
}
/** The same for a saved document. A day must also stay free of overlaps, so what you added or marked keeps its place and the rest makes room. */
export function mergeDoc(id: string, base: any, mine: any, other: any): any {
  const v = merge(base, mine, other)
  if (!id.startsWith('d-') || !Array.isArray(v?.b)) return v
  // Treat start/end as a single edit if the same activity was moved on both devices.
  const get = (doc: any, id: string): Block | undefined => Array.isArray(doc?.b) ? doc.b.find((b: Block) => b.id === id) : undefined
  const range = (b?: Block) => b && [b.a, b.z]
  const l: Block[] = sort(v.b.map((x: Block) => {
    const a = get(mine, x.id), b = get(other, x.id), old = get(base, x.id)
    if (a && b && !same(range(a), range(b)) && !same(range(old), range(a)) && !same(range(old), range(b))) return { ...x, a: a.a, z: a.z }
    return x
  })), clash = l.some((x, i) => i > 0 && x.a < l[i - 1].z)
  if (!clash) return { ...v, b: l }
  // A marked activity or appointment cannot be shortened. Keep the losing block intact for review.
  const rank = (x: Block) => x.d || x.x ? 4 : APPT.test(x.t) || FIXED.test(x.t) && !JOB.test(x.t) ? 3 : x.n || /^[ph]/.test(x.id) ? 2 : 0
  const protectedBlocks = l.filter(x => rank(x) > 0).sort((a, b) => rank(b) - rank(a) || a.a - b.a || a.id.localeCompare(b.id))
  const keep: Block[] = [], conflicts: Block[] = [...(v.conflicts ?? [])]
  for (const x of protectedBlocks) {
    if (keep.some(o => o.a < x.z && o.z > x.a)) { if (!conflicts.some(o => o.id === x.id)) conflicts.push(x) }
    else keep.push(x)
  }
  let rest: Block[] = []
  for (const x of l.filter(x => !rank(x))) {
    // Routine blocks can be carved as before, but not silently lost if two routines collide.
    const pieces = keep.reduce((b, o) => carve(b, o.a, o.z), [x])
    for (const p of pieces) { if (rest.some(o => o.a < p.z && o.z > p.a)) { if (!conflicts.some(o => o.id === x.id)) conflicts.push(x) } else rest.push(p) }
  }
  return { ...v, b: sort([...keep, ...rest]), ...(conflicts.length || v.conflicts ? { conflicts } : {}) }
}
