'use client'
import { useState } from 'react'
import { clock, nowMin, span, today, type Block } from '@/lib/time'
import { say, change, cheer, day, setUI, ui } from '@/lib/store'
import { activeNap } from '@/lib/energy'
import { canWait, lighten, picks, restore, startPick } from '@/lib/quick'
import { begin } from './hooks'
import { emoji, Icon } from './Icon'
import { Sym } from './Sym'

/** Three quick ways to change how today goes. */
export function Quick({ b }: { b: Block[] }) {
  const [open, setOpen] = useState<'low' | 'gap' | null>(null), low = day(today()).low?.filter(o => o.a > nowMin()).length, flip = (x: 'low' | 'gap') => setOpen(open === x ? null : x)
  return <div className="quick"><div className="acts">
    <button className="act" onClick={() => activeNap() ? say('End your nap before starting focus.') : setUI({ focus: true })}><i aria-hidden="true"><Sym n="focus" size={30} /></i><span><b>Focus</b>One task, no noise</span></button>
    <button className="act" aria-expanded={open === 'gap'} onClick={() => flip('gap')}><i aria-hidden="true"><Sym n="gap" size={30} /></i><span><b>I have 20 minutes</b>Find what fits now</span></button>
    {low ? <button className="act" onClick={() => { let n = 0; change(() => { n = restore().length }, 'Back to a normal day.'); cheer(n ? `${n} ${n === 1 ? 'thing is' : 'things are'} back on your day. ⚡` : 'No skipped activities fit the remaining time today.') }}><i aria-hidden="true"><Sym n="bolt" size={30} /></i><span><b>Back to a normal day</b>Put things back</span></button>
      : <button className="act" aria-expanded={open === 'low'} onClick={() => flip('low')}><i aria-hidden="true"><Sym n="low" size={30} /></i><span><b>Low energy day</b>Keep the essentials</span></button>}</div>
    {open === 'low' && !low && <Low b={b} close={() => setOpen(null)} />}{open === 'gap' && <Gap close={() => setOpen(null)} />}</div>
}
function Low({ b, close }: { b: Block[]; close: () => void }) {
  const list = canWait(b, nowMin()), [stay, setStay] = useState<string[]>([]), go = list.filter(o => !stay.includes(o.id))
  if (!list.length) return <section className="card"><h2 className="with"><Sym n="low" size={24} />Only the essentials are left</h2><p>Nothing else can wait today. Take the rest of it slowly.</p><button className="quiet gapt" onClick={close}>Close</button></section>
  return <section className="card"><h2 className="with"><Sym n="low" size={24} />These can wait</h2><p>Work, meals, appointments and rest stay. Tap anything you still want to do today.</p>
    <div className="row gapt">{list.map(o => { const on = stay.includes(o.id); return <button key={o.id} className="quiet" aria-pressed={on} onClick={() => setStay(on ? stay.filter(x => x !== o.id) : [...stay, o.id])}>{emoji(o.t)} {o.t}{on ? ', keeping' : ''}</button> })}</div>
    <div className="row gapt"><button className="main" disabled={!go.length} onClick={() => {
      let r = { moved: [] as Block[], skipped: [] as Block[] }; close()
      change(() => { r = lighten(go) }, `Today is lighter by ${span(go.reduce((s, o) => s + o.z - o.a, 0))}.`)
      cheer(`${r.moved.length ? `${r.moved.map(o => o.t).join(', ')} moved to another day. ` : ''}Only the essentials today. Be kind to yourself. 💛`)
    }}><Sym n="low" />Lighten my day</button><button className="quiet" onClick={close}>Cancel</button></div></section>
}
/** What fits in the time you have. Without `close` it is a card that stays, and starting something goes to Today. */
export function Gap({ close, started }: { close?: () => void; started?: () => void }) {
  const [mins, setMins] = useState(20), [i, setI] = useState(0), r = picks(mins), p = r.list[i % (r.list.length || 1)]
  return <section className="card"><div className="row" role="group" aria-label="How long do you have?">{[10, 20, 30, 45, 60].map(m => <button key={m} className="quiet" aria-pressed={m === mins} onClick={() => { setMins(m); setI(0) }}>{span(m)}</button>)}</div>
    {p ? <div className="pick" aria-live="polite"><Icon t={p.t} size={34} /><div><h2>{p.t}, {span(p.m)}</h2><p>{p.why}{r.room < mins && r.next ? ` You have ${span(r.room)} before ${r.next.t}.` : ''}</p></div></div>
      : <p className="gapt">{r.next && r.next.a - nowMin() < 5 ? `${r.next.t} starts at ${clock(r.next.a)}. Take a breath until then.` : 'It is time for bed. Everything else can wait until tomorrow.'}</p>}
    <div className="row gapt">{p && <button className="main" onClick={() => { let o: Block | null = null; close?.(); change(() => { o = startPick(p) }, `${p.t} added from now.`); if (o) { begin(o); started?.() } else say('That time is no longer free.') }}><Sym n="play" />Start now</button>}
      {r.list.length > 1 && <button className="quiet" onClick={() => setI(i + 1)}><Sym n="magic" />Something else</button>}{close && <button className="quiet" onClick={close}>Close</button>}</div></section>
}
