'use client'
import { useState } from 'react'
import { add, date, fmt, key, today } from '@/lib/time'
import { change } from '@/lib/store'
import { bag, dropSpend, money, pic } from '@/lib/money'
import { yearOf } from '@/lib/review'
import { SpendForm } from './Money'
import { Sym } from './Sym'

const SHADE = ['Nothing', 'A little', 'Some', 'A lot', 'The most']
/** A calendar of the whole year. The darker a day, the more was spent on it; coming bills are outlined. */
export function MoneyYear() {
  const t = today(), [y, setY] = useState(+t.slice(0, 4)), [sel, setSel] = useState(t), r = yearOf(y), inYear = +sel.slice(0, 4) === y, stop = inYear ? sel : `${y}-01-01`
  const go = (k: string) => { if (+k.slice(0, 4) !== y) return; setSel(k); requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-spend="${k}"]`)?.focus()) }
  const keys = (e: React.KeyboardEvent) => { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (n) { e.preventDefault(); go(add(stop, n)) } }
  const got = r.days.get(sel) ?? [], due = r.ahead.get(sel) ?? [], sum = got.reduce((s, x) => s + x.p, 0)
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="calendar" size={24} />{y} in money</h2><div className="row"><button className="quiet" aria-label="Year before" disabled={y <= r.first} onClick={() => setY(y - 1)}><Sym n="prev" /></button><button className="quiet" aria-label="Year after" disabled={y > +t.slice(0, 4)} onClick={() => setY(y + 1)}><Sym n="next" /></button></div></div>
    <p className="yearsum"><span><b>{money(r.total)}</b>spent</span>{r.coming > 0 && <span><b>{money(r.coming)}</b>in bills still to come</span>}{r.top && <span><b>{fmt(r.top + '-01', { month: 'long' })}</b>cost the most</span>}{r.free > 0 && <span><b>{r.free}</b>{r.free === 1 ? 'day' : 'days'} without spending</span>}</p>
    <div className="ycal" onKeyDown={keys}>{Array.from({ length: 12 }, (_, i) => { const m = `${y}-${String(i + 1).padStart(2, '0')}`, n = new Date(y, i + 1, 0).getDate(), lead = (new Date(y, i, 1).getDay() + 6) % 7, p = r.months[i]
      return <div key={m} role="group" aria-label={`${fmt(m + '-01', { month: 'long' })}, ${money(p)} spent`}><h3>{fmt(m + '-01', { month: 'long' })}<span className="soft">{p ? money(p) : ''}</span></h3><div>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, j) => <small key={j} aria-hidden="true">{w}</small>)}
        {Array.from({ length: n }, (_, d) => { const k = key(new Date(y, i, d + 1)), a = r.ahead.get(k), s = (r.days.get(k) ?? []).reduce((q, x) => q + x.p, 0), l = r.level(s)
          return <button key={k} data-spend={k} className={`s${l} ${a ? 'ahead' : ''} ${k === t ? 'now' : ''}`} style={d ? undefined : { gridColumnStart: lead + 1 }} tabIndex={k === stop ? 0 : -1} aria-pressed={k === sel} aria-label={`${fmt(k, { day: 'numeric', month: 'long' })}: ${s ? money(s) : 'nothing spent'}${a ? `, ${a.map(c => c.b.t).join(', ')} due` : ''}`} onClick={() => setSel(k)}>{d + 1}</button> })}</div></div> })}</div>
    <div className="legend soft ykey" aria-hidden="true">{SHADE.map((s, i) => <span key={s}><i className={`s${i}`} />{s}</span>)}<span><i className="ahead" />Bill coming</span></div>
    {inYear && <div className="yday buy"><h3>{fmt(sel, { weekday: 'long', day: 'numeric', month: 'long' })}{sum > 0 && <b>{money(sum)}</b>}</h3>
      {got.length + due.length > 0 ? <ul>{got.map((x, i) => <li key={i}><p className="out"><b>{x.kind === 'Bills' || x.sub ? pic(x.t, x.sub) : bag(x.t)} {x.t}</b><span className="soft">{x.kind}</span></p><strong>{money(x.p)}</strong>{x.id && <button className="x" aria-label={`Remove ${x.t}`} title="Remove" onClick={() => change(() => dropSpend(x.id!), 'Removed.')}><Sym n="x" size={18} /></button>}</li>)}
        {due.map(c => <li key={c.b.id}><p className="out"><b>{pic(c.b.t, c.b.sub)} {c.b.t}</b><span className="soft">{c.b.sub ? 'Renews' : 'Due'} on this day</span></p><strong>{money(c.p)}</strong></li>)}</ul> : <p className="soft">{sel > t ? 'Nothing is due on this day.' : 'Nothing spent on this day.'}</p>}
      {sel <= t && <SpendForm key={sel} k={sel} />}</div>}
  </section>
}
