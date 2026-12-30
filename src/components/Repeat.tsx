'use client'
import { useEffect, useRef, useState } from 'react'
import { clock, date, fmt, readTask, span, today, type Task } from '@/lib/time'
import { change, cheer, setUI, ui } from '@/lib/store'
import { addRep, dropRep, nextDue, patchRep, readRepeat, reps, rhythm, type Rep, type Rhythm } from '@/lib/repeat'
import { learned } from '@/lib/honest'
import { emoji } from './Icon'
import { Sym } from './Sym'

export type Draft = Omit<Rep, 'id'> & { sure?: boolean }
/** Reads "clean the fan every 3 weeks". Null when nothing in it repeats. */
export function readRep(text: string, k?: string): Draft | null {
  const r = readRepeat(text, k); if (!r) return null
  const { rest, sure, ...rh } = r, x = readTask(rest, learned), from = !rh.days && rh.unit !== 'month' && x.k ? x.k : rh.from
  return { ...rh, from, t: x.t, m: x.m, sure, ...(x.start != null ? { start: x.start } : {}), ...(x.lo ? { lo: x.lo } : {}), ...(x.hi < 1440 ? { hi: x.hi } : {}) }
}
const PLAIN: [number, Rep['unit']][] = [[1, 'day'], [1, 'work'], [1, 'week'], [2, 'week'], [3, 'week'], [1, 'month'], [2, 'month'], [3, 'month'], [6, 'month'], [12, 'month']]
const TIMES: [string, string, number | undefined, number | undefined][] = [['any', 'Any time', undefined, undefined], ['morning', 'Morning', undefined, 720], ['afternoon', 'Afternoon', 720, 1080], ['evening', 'Evening', 1020, undefined]]

/** Says back what was understood, so it can be changed before it is saved. */
export function RepForm({ d, id, close, onOnce }: { d: Draft; id?: string; close: () => void; onOnce?: (task: Task) => void }) {
  const [t, setT] = useState(d.t), [m, setM] = useState(d.m), [from, setFrom] = useState(d.from), [w, setW] = useState(`${d.every}-${d.unit}`), [when, setWhen] = useState(d.start != null ? 'at' : TIMES.find(x => x[2] === d.lo && x[3] === d.hi)?.[0] ?? 'as')
  const make = (v: string): Rhythm => { const [n, unit] = v.split('-') as [string, Rep['unit']], wd = date(from).getDay(), dom = +from.slice(8), last = new Date(+from.slice(0, 4), +from.slice(5, 7), 0).getDate(); return { every: +n, unit, from, ...(unit === 'week' ? { days: d.unit === 'week' && d.days?.includes(wd) ? d.days : [wd] } : {}), ...(unit === 'month' ? { dom: dom === last && (d.dom ?? 0) > dom ? d.dom : dom } : {}) } }
  const all = [...new Set([`${d.every}-${d.unit}`, ...PLAIN.map(x => x.join('-'))])], once = w === 'once', r = once ? null : make(w), first = r && nextDue(r)
  const save = (e: React.FormEvent) => {
    e.preventDefault(); if (!t.trim() || !from) return
    const x = TIMES.find(q => q[0] === when), time = when === 'at' ? { start: d.start } : x ? { lo: x[2], hi: x[3] } : { lo: d.lo, hi: d.hi }
    if (!r) {
      const task = { t: t.trim(), m, k: from, start: time.start ?? null, lo: time.lo ?? 0, hi: time.hi ?? 1440 }
      if (onOnce) return onOnce(task)
      close()
      return setUI({ ask: { task } })
    }
    close()
    const n = { ...r, t: t.trim(), m, start: undefined, lo: undefined, hi: undefined, ...time }
    change(() => id ? patchRep(id, { ...n, days: r.days, dom: r.dom, seen: undefined }) : addRep(n), `${n.t}: ${rhythm(r).replace(/^E/, 'e')}.${first ? ` Next on ${fmt(first, { weekday: 'long', day: 'numeric', month: 'long' })}.` : ''}`); if (!id) cheer('One less thing to remember. I will bring it back in time. 🔁', 'ok')
  }
  return <form className="repform" onSubmit={save}><label className="wide">What<input value={t} maxLength={60} onChange={e => setT(e.target.value)} /></label>
    <label>How often<select value={w} onChange={e => setW(e.target.value)}>{all.map(v => <option key={v} value={v}>{rhythm(make(v))}</option>)}{!id && <option value="once">Just once</option>}</select></label>
    <label>{once ? 'Which day' : id ? 'Counted from' : 'First time'}<input type="date" required value={from} min={id ? undefined : today()} onChange={e => e.target.value && setFrom(e.target.value)} /></label>
    <label>Takes<select value={m} onChange={e => setM(+e.target.value)}>{[...new Set([5, 10, 15, 20, 30, 45, 60, 90, 120, 180, m])].sort((a, b) => a - b).map(v => <option key={v} value={v}>{span(v)}</option>)}</select></label>
    <label>When<select value={when} onChange={e => setWhen(e.target.value)}>{d.start != null && <option value="at">At {clock(d.start)}</option>}{when === 'as' && <option value="as">As written</option>}{TIMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    <div className="row wide"><button className="main" disabled={!t.trim()}><Sym n={once ? 'find' : 'repeat'} />{once ? 'Find a time' : 'Save'}</button><button type="button" className="quiet" onClick={close}>Cancel</button></div></form>
}
/** On Today, after typing something that repeats. */
export function RepeatAsk() {
  const ref = useRef<HTMLElement>(null), d = ui.rep; useEffect(() => { if (d) ref.current?.scrollIntoView({ block: 'nearest' }) }, [d])
  if (!d) return null
  return <section ref={ref} className="panel repask"><h2 className="with"><Sym n="repeat" size={24} />{emoji(d.t)} This comes back</h2><p className="soft">{d.sure === false ? 'Every month, or just this once? Choose under “How often”.' : 'I put it on the right days by myself, in free time.'}</p><RepForm key={d.t + d.from + d.every} d={d} close={() => setUI({ rep: null })} /></section>
}
/** On Habits: everything that comes back by itself. */
export function RepeatList() {
  const l = reps(), [edit, setEdit] = useState<string | null>(null), [text, setText] = useState(''), [d, setD] = useState<Draft | null>(null)
  const add = (e: React.FormEvent) => { e.preventDefault(); if (!text.trim()) return; const x = readTask(text, learned); setD(readRep(text) ?? { t: x.t, m: x.m, every: 1, unit: 'week', from: x.k ?? today(), ...(x.start != null ? { start: x.start } : {}) }); setText('') }
  return <section className="panel" id="repeats"><h2 className="with"><Sym n="repeat" size={24} />Comes back by itself</h2><p className="soft">For chores you do now and then. If one is not done on its day, it goes to your waiting list.</p>
    {l.length > 0 && <ul className="reps">{l.map(r => { const n = nextDue(r); return <li key={r.id} id={'repeat-'+r.id}><div className="repline"><span className="ic" aria-hidden="true">{emoji(r.t)}</span><p><b>{r.t}</b><span className="soft">{rhythm(r)}{r.start != null ? ` at ${clock(r.start)}` : ''}, {span(r.m)}</span></p><p className="nextup"><span className="soft">Next</span><b>{!n ? '–' : n === today() ? 'Today' : fmt(n, { weekday: 'short', day: 'numeric', month: 'short' })}</b></p>
      <button className="x" aria-label={`Change ${r.t}`} aria-expanded={edit === r.id} onClick={() => setEdit(edit === r.id ? null : r.id)}><Sym n="edit" size={18} /></button><button className="x" aria-label={`Remove ${r.t}`} onClick={() => change(() => dropRep(r.id), `${r.t} will not come back.`)}><Sym n="x" size={18} /></button></div>{edit === r.id && <RepForm d={r} id={r.id} close={() => setEdit(null)} />}</li> })}</ul>}
    {d ? <RepForm key={d.t} d={d} close={() => setD(null)} /> : <form className="own" onSubmit={add}><label htmlFor="radd">Add one</label><input id="radd" value={text} maxLength={80} placeholder="Clean the fan every 3 weeks" onChange={e => setText(e.target.value)} /><button className="main"><Sym n="add" />Add</button></form>}</section>
}
