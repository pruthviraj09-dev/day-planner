'use client'
import { EmptyScene, PushSwitch } from './PlannerScenes'
import { useEffect, useRef, useState } from 'react'
import { Art } from './Art'
import { showEdit } from './Editor'
import { Hero, Me } from './Me'
import { add, date, fmt, span, today, uid } from '@/lib/time'
import { blocks, change, cheer, editHabit, habitDone, habitDue, habits, setHabits, tickHabit, type Habit } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { streak } from '@/lib/streak'
import { Quits } from './Quit'
import { Sym } from './Sym'

const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], ORDER = [1, 2, 3, 4, 5, 6, 0]
const IDEAS: Omit<Habit, 'id'>[] = [
  { t: 'Evening walk', m: 20, days: [1, 2, 3, 4, 5], when: 'evening' }, { t: 'Read 10 pages', m: 15, days: [0, 1, 2, 3, 4, 5, 6], when: 'evening' },
  { t: 'Stretch', m: 10, days: [1, 3, 5], when: 'morning' }, { t: 'Call family', m: 20, days: [0], when: 'any' }, { t: 'Plan the week', m: 15, days: [0], when: 'evening' }]
type F = Pick<Habit, 't' | 'm' | 'days' | 'when'>
function Fields({ f, set }: { f: F; set: (p: Partial<F>) => void }) {
  return <>
      <label>What<input required maxLength={60} value={f.t} onChange={e => set({ t: e.target.value })} placeholder="Practise guitar" /></label>
      <div><p>How long</p><div className="row lens" role="group" aria-label="How long">{[...new Set([5, 10, 15, 20, 30, 45, 60, f.m])].sort((a, b) => a - b).map(v => <button key={v} type="button" aria-pressed={f.m === v} onClick={() => set({ m: v })}>{span(v)}</button>)}</div></div>
      <div><p>When</p><div className="row lens" role="group" aria-label="When">{([['any', 'Any time'], ['morning', 'Morning'], ['evening', 'Evening']] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={f.when === v} onClick={() => set({ when: v })}>{l}</button>)}</div></div>
      <div><p>Days</p><div className="dots big" role="group" aria-label="Days">{ORDER.map(d => <button key={d} type="button" aria-pressed={f.days.includes(d)} aria-label={D[d]} onClick={() => set({ days: f.days.includes(d) ? f.days.filter(x => x !== d) : [...f.days, d] })}>{D[d].slice(0, 2)}</button>)}</div></div>
  </>
}
/** New days, length or name. What was done stays done. */
function Change({ h, close }: { h: Habit; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [f, setF] = useState<F>({ t: h.t, m: h.m, days: h.days, when: h.when }), ok = !!f.t.trim() && f.days.length > 0
  useEffect(() => showEdit(ref.current), [])
  const go = (e: React.FormEvent) => { e.preventDefault(); if (!ok) return; close(); change(() => editHabit(h.id, { ...f, t: f.t.trim() }), `${f.t.trim()} is changed. Your streak stays.`) }
  return <dialog ref={ref} className="edit habsheet" aria-label={`Change ${h.t}`} onClose={close} onClick={e => { if (e.target === ref.current) close() }}><form onSubmit={go}>
    <header><Me p="plant" className="face tall" /><div><h2 tabIndex={-1}>Change {h.t}</h2><p className="soft">Your streak and the days you did it stay.</p></div><button type="button" className="x" aria-label="Close" onClick={close}><Sym n="x" size={18} /></button></header>
    <div className="ebody"><Fields f={f} set={p => setF(o => ({ ...o, ...p }))} /></div>
    <footer><button className="main" disabled={!ok}><Sym n="save" />Save</button><button type="button" className="quiet" onClick={close}>Cancel</button></footer></form></dialog>
}
export function Habits() {
  useStore()
  const [t, setT] = useState(''), [m, setM] = useState(15), [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]), [when, setWhen] = useState<Habit['when']>('any'), [edit, setEdit] = useState<Habit | null>(null)
  const list = habits(), t0 = today(), mon = add(t0, -((date(t0).getDay() + 6) % 7)), ideas = IDEAS.filter(i => !list.some(h => h.t === i.t))
  const due = list.filter(h => habitDue(h, t0)), did = due.filter(h => habitDone(h.id, t0)).length
  const create = (h: Omit<Habit, 'id'>) => { change(() => setHabits([...list, { ...h, id: uid() }]), `${h.t} is now a habit. I found time for it on its days.`); cheer('A new habit. Small and steady wins. 🌱', 'plant') }
  const flip = (h: Habit, k: string) => { if (!habitDone(h.id, k)) cheer(`${h.t}, done. Keep the streak going. 🔥`, 'plant'); tickHabit(h.id, k) }
  const when0 = (h: Omit<Habit, 'id'>) => `${span(h.m)}, ${h.days.length === 7 ? 'every day' : ORDER.filter(d => h.days.includes(d)).map(d => D[d]).join(', ')}`
  const all = due.length > 0 && did === due.length
  return <div className="w page"><Hero p={all ? 'party' : did ? 'love' : 'plant'} say={all ? 'All of them! Look at you go.' : !list.length ? 'Plant one small habit. I will help you water it.' : did ? `${due.length - did} to go. They grow a little every day.` : 'Small habits grow like plants. A little every day.'}><h1>{due.length ? <>{did} of {due.length} <em>done today.</em></> : <>Small things, <em>often.</em></>}</h1><p className="soft">I place each habit in free time on its days, never over work or sleep.</p></Hero>
    {list.length ? <ul className="habs">{list.map(h => { const n = streak(h), isDue = due.includes(h), ok = habitDone(h.id, t0), placed = !isDue || blocks(t0).some(b => b.id === 'h' + h.id)
      return <li key={h.id} id={'habit-'+h.id} className="panel"><div className="htop"><Art t={h.t} /><div><h2>{h.t}</h2><p className="soft">{when0(h)}{placed ? '' : '. No free time for it today'}</p><p className="streak">{n > 1 && <Sym n="fire" size={22} />}<b>{n}</b> {n === 1 ? 'time' : 'times'} in a row</p></div>
        <button className="x" aria-label={`Change ${h.t}`} title="Change" onClick={() => setEdit(h)}><Sym n="edit" size={18} /></button><button className="x" aria-label={`Remove ${h.t}`} onClick={() => change(() => setHabits(list.filter(x => x.id !== h.id)), `${h.t} removed.`)}><Sym n="x" size={18} /></button></div>
        <div className="weeks">{ORDER.map(d => <small key={d} className="soft" aria-hidden="true">{D[d][0]}</small>)}{Array.from({ length: 28 }, (_, i) => add(mon, i - 21)).map(k => { const on = habitDue(h, k), past = k <= t0, edit = on && past && k > add(t0, -7), c = habitDone(h.id, k)
          return edit ? <button key={k} aria-pressed={c} className={k === t0 ? 'now' : ''} aria-label={`${h.t}, ${fmt(k, { weekday: 'long', day: 'numeric', month: 'long' })}`} onClick={() => flip(h, k)}>{date(k).getDate()}</button> : <i key={k} className={c ? 'c' : on ? past ? 'o' : 'f' : ''} /> })}</div>
        {isDue ? <button className={ok ? 'quiet' : 'main'} aria-pressed={ok} onClick={() => flip(h, t0)}><PushSwitch />{ok ? 'Done today' : 'Did it today'}</button> : <p className="soft rest">Not due today.</p>}</li> })}</ul>
      : <div className="panel gapt"><EmptyScene pose="gardener">No habits yet. Pick one small thing below and start there.</EmptyScene></div>}
    {ideas.length > 0 && <section className="sheet flat"><div className="lede"><h2>Easy ones to start with</h2></div><ul className="prints">{ideas.map(i => <li key={i.t}><button className="print" onClick={() => create(i)}><Art t={i.t} /><b>{i.t}</b><span>{when0(i)}</span></button></li>)}</ul></section>}
    <section className="panel maker"><div className="print" aria-hidden="true"><Art t={t || 'Habit'} /><b>{t || 'Your habit'}</b><span>{days.length ? when0({ t, m, days, when }) : 'Pick a day'}</span></div><div><h2>Add your own</h2><form className="stack" onSubmit={e => { e.preventDefault(); if (t.trim() && days.length) { create({ t: t.trim(), m, days, when }); setT('') } }}>
      <Fields f={{ t, m, days, when }} set={p => { if (p.t != null) setT(p.t); if (p.m) setM(p.m); if (p.days) setDays(p.days); if (p.when) setWhen(p.when) }} />
      <div><button className="main"><Sym n="add" />Add habit</button></div></form></div></section>
    {edit && <Change key={edit.id} h={edit} close={() => setEdit(null)} />}
    <Quits />
  </div>
}
