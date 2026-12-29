import { sort, type Block } from './time'
import { carve } from './engine'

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
/** The same for a saved document. A day must also stay free of overlaps, so what you added or marked keeps its place and the rest makes room. */
export function mergeDoc(id: string, base: any, mine: any, other: any): any {
  const v = merge(base, mine, other)
  if (!id.startsWith('d-') || !Array.isArray(v?.b)) return v
  const l: Block[] = sort([...v.b]), clash = l.some((x, i) => i > 0 && x.a < l[i - 1].z), fixed = l.filter(x => x.n || x.d || x.x)
  return { ...v, b: clash ? sort([...fixed.reduce((b, x) => carve(b, x.a, x.z), l.filter(x => !fixed.includes(x))), ...fixed]) : l }
}
