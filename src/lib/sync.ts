import { docs, link, setDocs, setLink } from './store'
import { mergeDoc, same } from './merge'

/** What this browser knows about the account it belongs to. `base` holds the last shared version of everything changed here since. */
export type Link = { user: string; seen: number; revs: Record<string, number>; base: Record<string, any> }
export type Row = { id: string; data: any; rev: number }
export type Remote = { /** rows changed after `seen`, oldest first */ pull(seen: number): Promise<Row[]>; /** returns the ones that were saved */ push(l: Row[]): Promise<{ id: string; rev: number }[]> }

export const unsaved = () => Object.keys(link()?.base ?? {}).length
/** Takes in rows from the account. */
function take(rows: Row[]) {
  const l = structuredClone(link()!), D = docs(), got: Record<string, any> = {}
  for (const r of rows) {
    l.seen = Math.max(l.seen, r.rev)
    if (l.revs[r.id] === r.rev) continue // our own save, coming back
    l.revs[r.id] = r.rev
    if (!(r.id in l.base)) { const v = mergeDoc(r.id, undefined, r.data, r.data); if (!same(D[r.id], v)) got[r.id] = v; if (!same(v, r.data)) l.base[r.id] = r.data; continue }
    const v = mergeDoc(r.id, l.base[r.id], D[r.id], r.data); if (!same(v, D[r.id])) got[r.id] = v
    if (same(v, r.data)) delete l.base[r.id]; else l.base[r.id] = r.data
  }
  setLink(l); if (Object.keys(got).length) setDocs(got)
}
/** One round: fetch what others changed, combine, then save what changed here. */
export async function round(remote: Remote) {
  const user = link()?.user, here = () => link()?.user === user // the account may be left while we wait
  for (let i = 0; i < 4; i++) {
    if (!user) return
    const rows = await remote.pull(link()!.seen); if (!here()) return
    if (rows.length) take(rows)
    const ids = Object.keys(link()!.base); if (!ids.length) return
    let turned = false
    for (let n = 0; n < ids.length; n += 50) {
      const sent = ids.slice(n, n + 50).map(id => ({ id, data: docs()[id] ?? {}, rev: link()!.revs[id] ?? 0 })), ok = await remote.push(sent); if (!here()) return
      const l = structuredClone(link()!)
      for (const s of sent) {
        const o = ok.find(x => x.id === s.id); if (!o) { turned = true; continue }
        l.revs[s.id] = o.rev
        if (same(docs()[s.id] ?? {}, s.data)) delete l.base[s.id]; else l.base[s.id] = s.data // changed again while it was being sent
      }
      setLink(l)
    }
    if (!turned) return
  }
}
export const fresh = (user: string): Link => ({ user, seen: 0, revs: {}, base: {} })
/** Joins this browser to an account. `keep` adds what is saved here; where both have something, the account wins. */
export async function join(user: string, remote: Remote, keep: boolean) {
  const mine = docs(), rows = await remote.pull(0), got: Record<string, any> = {}, l = fresh(user)
  for (const r of rows) { l.revs[r.id] = r.rev; l.seen = Math.max(l.seen, r.rev); got[r.id] = mergeDoc(r.id, undefined, r.data, r.data); if (!same(got[r.id], r.data)) l.base[r.id] = r.data }
  if (keep) for (const id in mine) { const v = got[id] ? mergeDoc(id, undefined, got[id], mine[id]) : mine[id]; if (!same(v, got[id])) { l.base[id] = got[id] ?? null; got[id] = v } }
  setLink(null); setDocs(got, true); setLink(l)
  if (Object.keys(l.base).length) await round(remote)
}
