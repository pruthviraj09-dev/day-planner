'use client'
import Link from 'next/link'
import { useState } from 'react'
import { clock, span, type Block } from '@/lib/time'
import { change, cheer, prefs, say, setPrefs, setUI } from '@/lib/store'
import { addGrow, dropGrow, growAsk, growth, MORE, patchGrow, put7, restNow, type Fit } from '@/lib/grow'
import { startPick } from '@/lib/quick'
import { begin } from './hooks'
import { emoji } from './Icon'
import { Sym } from './Sym'

/** On Today while nothing is planned: a few things that move you forward. */
export function GrowAsk() {
  const g = growAsk(); if (!g) return null
  const go = (x: Fit) => { let o: Block | null = null; change(() => { o = startPick({ from: 'grow', id: x.id, t: x.t, m: x.now, why: '' }) }, `${x.t} added from now.`); if (!o) return say('That time is no longer free.'); begin(o); cheer(x.next ? `First step: ${x.next}. 🚀` : 'Small sessions add up. Let’s go. 🚀', 'study') }
  return <div className="growth"><p><b>{span(g.room)} free{g.next ? ` until ${g.next}` : ` until ${clock(g.until)}`}.</b> Want to use some of it well?</p>
    <ul className="plain">{g.list.map(x => <li key={x.id}><button className="quiet" onClick={() => go(x)}><span aria-hidden="true">{emoji(x.t)}</span><span><b>{x.t}</b>{(x.next || x.week > 0) && <span className="soft">{x.next ?? `${span(x.week)} in the last 7 days`}</span>}</span><span className="soft">{span(x.now)}</span><Sym n="play" size={16} /></button></li>)}</ul>
    <div className="row"><button className="tell" onClick={() => { restNow(); cheer('Rest counts too. Enjoy it. 😌', 'coffee') }}>I’d rather rest</button><Link className="tell" href="/tasks" onClick={() => setUI({ searchAnchor: { page: '/tasks', id: 'growlist' } })}>Change the list</Link></div></div>
}
/** On Tasks: the list itself. */
export function GrowList() {
  const l = growth(), week = put7(), [t, setT] = useState(''), [m, setM] = useState(30), [open, setOpen] = useState<string | null>(null), on = prefs().grow !== false, sum = l.reduce((s, x) => s + (week[x.id] ?? 0), 0), ideas = MORE.filter(x => !l.some(y => y.t === x.t)).slice(0, 4)
  const add = (n: string, k: number) => change(() => addGrow(n, k), `${n} is on your list.`)
  return <section className="panel growlist" id="growlist"><div className="head"><h2 className="with"><Sym n="habits" size={24} />When I have free time</h2>{sum > 0 && <span className="soft">{span(sum)} in the last 7 days</span>}</div>
    <p className="soft">When nothing is planned for 20 minutes or more, Today suggests what you did least lately. Never on a low energy day or in the last hour before bed.</p>
    {l.length > 0 && <ul className="plain">{l.map(x => <li key={x.id}><button className="name" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)}><span aria-hidden="true">{emoji(x.t)}</span><span><b>{x.t}</b><span className="soft">{span(x.m)} at a time{week[x.id] ? `, ${span(week[x.id])} in the last 7 days` : ''}</span></span><Sym n="edit" size={16} /></button>
      {open === x.id && <Edit key={x.id} x={x} close={() => setOpen(null)} />}</li>)}</ul>}
    <form className="row growadd" onSubmit={e => { e.preventDefault(); if (!t.trim()) return; add(t.trim(), m); setT('') }}><input aria-label="Something that moves you forward" value={t} maxLength={60} placeholder="Practise system design" onChange={e => setT(e.target.value)} /><Length m={m} set={setM} /><button className="main"><Sym n="add" />Add</button></form>
    {ideas.length > 0 && <div className="row ideas">{ideas.map(x => <button key={x.t} className="quiet" onClick={() => add(x.t, x.m)}>{emoji(x.t)} {x.t}</button>)}</div>}
    <label className="check"><input type="checkbox" checked={on} onChange={e => setPrefs({ grow: e.target.checked })} /><span>Suggest these on Today</span></label></section>
}
const Length = ({ m, set }: { m: number; set: (m: number) => void }) => <select aria-label="How long at a time" value={m} onChange={e => set(+e.target.value)}>{[...new Set([15, 20, 30, 45, 60, 90, m])].sort((a, b) => a - b).map(v => <option key={v} value={v}>{span(v)}</option>)}</select>
function Edit({ x, close }: { x: { id: string; t: string; m: number; next?: string }; close: () => void }) {
  const [t, setT] = useState(x.t), [m, setM] = useState(x.m), [next, setNext] = useState(x.next ?? '')
  return <form className="stack" onSubmit={e => { e.preventDefault(); if (!t.trim()) return; change(() => patchGrow(x.id, { t: t.trim(), m, next: next.trim() }), `${t.trim()} is changed.`); close() }}>
    <label>Name<input value={t} maxLength={60} onChange={e => setT(e.target.value)} /></label><label>Next small step<input value={next} maxLength={80} placeholder="Rewrite the first project" onChange={e => setNext(e.target.value)} /></label><label>How long at a time<Length m={m} set={setM} /></label>
    <div className="row"><button className="main" disabled={!t.trim()}><Sym n="save" />Save</button><button type="button" className="quiet" onClick={() => { close(); change(() => dropGrow(x.id), `${x.t} removed.`) }}>Remove</button></div></form>
}
