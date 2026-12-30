'use client'
import { useState } from 'react'
import { fmt, today } from '@/lib/time'
import { change, cheer, setUI } from '@/lib/store'
import { addBuy, monthOf, nextMonth } from '@/lib/buy'
import { money } from '@/lib/money'
import { fit, whatIf } from '@/lib/budget'
import { cool, WAIT } from '@/lib/shelf'
import { step } from '@/lib/payday'
import type { Pose } from '@/lib/me'
import { Me } from './Me'
import { skip } from './Piggy'
import { Sym } from './Sym'

const FACE: Pose[] = ['laughing', 'smirk', 'shocked', 'angry']
/** Slide a price, and see the month end differently before a thing is bought. Nothing is saved until you choose. */
export function WhatIf({ p, set }: { p: number; set: (n: number) => void }) {
  const [t, setT] = useState(''), m = monthOf(today()), w = whatIf(p), f = fit(p, m), top = Math.max(w.budget, w.was, 1000), st = step(top), next = nextMonth(m), nm = (x: string) => fmt(x + '-01', { month: 'long' })
  const says = !w.budget ? 'Set a budget to see if that is fine.' : w.level === 0 ? 'Fits fine. Your month stays calm.' : w.level === 1 ? 'It fits, but only just.' : w.passed === today() ? `That breaks the budget right away, by ${money(w.over)} at the end.` : `You would pass your budget on ${fmt(w.passed!, { day: 'numeric', month: 'long' })} and end ${money(w.over)} over.`
  const done = () => { set(0); setT('') }
  const buy = () => { const n = t.trim(); done(); if (f.level) return setUI({ splurge: { t: n, p, m } }); change(() => addBuy(n, m, p), `${n} is on your list for ${nm(m)}.`) }
  return <div className="whatif"><div className="wtop"><Me p={p ? FACE[w.level] : 'happy'} className="wface" /><div><h3>What if I buy this?</h3>
      <div className="wform"><input aria-label="What you want to buy" value={t} maxLength={40} placeholder="New headphones" onChange={e => setT(e.target.value)} /><input aria-label="Its price" inputMode="numeric" value={p || ''} placeholder="Price" onChange={e => set(+e.target.value.replace(/\D/g, '').slice(0, 9))} /></div></div></div>
    <input type="range" aria-label="Slide the price" aria-valuetext={money(p)} min={0} max={Math.ceil(top / st) * st} step={st} value={Math.min(p, Math.ceil(top / st) * st)} onChange={e => set(+e.target.value)} />
    {p > 0 ? <><div className="wout" aria-live="polite"><p><span className="soft">{w.guess ? 'Month ends at' : 'Known costs so far'}</span><s>{money(w.was)}</s><Sym n="go" size={16} /><b className={w.level > 1 ? 'hot' : ''}>{money(w.end)}</b></p>{f.budget > 0 && <p><span className="soft">For each day</span><s>{money(f.before)}</s><Sym n="go" size={16} /><b className={f.after ? '' : 'hot'}>{money(f.after)}</b></p>}</div>
      <p>{says}{w.level > 1 && f.budget > 0 && fit(p, next).level < 2 ? ` It would fit in ${nm(next)}.` : ''}</p>
      <div className="row">{t.trim() ? <><button className="main" onClick={() => { const n = t.trim(); done(); change(() => cool(n, p), `${n} is on the shelf for ${WAIT} days.`); cheer('Let it cool. If you still want it then, we talk. 🧊', 'smirk') }}><Sym n="timer" />Wait {WAIT} days</button><button className="quiet" onClick={buy}>Add to buying list</button><button className="quiet" onClick={() => { const n = t.trim(); done(); skip(n, p) }}>Skip it, save it</button></> : <p className="soft">Give it a name to put it on your list, or let it wait.</p>}</div></>
      : <p className="soft">Slide to a price and watch the end of your month move. Nothing is saved.</p>}</div>
}
