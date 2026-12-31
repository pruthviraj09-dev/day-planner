'use client'
import { useRef, useState } from 'react'
import { add as plus, fmt, today } from '@/lib/time'
import { change, cheer } from '@/lib/store'
import { money } from '@/lib/money'
import { alerts, dropHolding, dropMove, gain, holdings, invest, invested, KINDS, later, move, nth, passed, putIn, setEnd, setHabit, snooze, takenOut, thirsty, tree, value, worth, type Alert, type Holding, type Kind } from '@/lib/invest'
import { Me } from './Me'
import { Standing } from './Walker'
import { TreePic } from './Tree'
import { Sym } from './Sym'

const digits = (v: string) => v.replace(/\D/g, '').slice(0, 10), long = (k: string) => fmt(k, { day: 'numeric', month: 'short', year: 'numeric' })
const pct = (g: number, p: number) => p ? ` (${Math.abs(g / p * 100).toFixed(1).replace('.0', '')}%)` : ''
const updown = (g: number) => g > 0 ? `up ${money(g)}` : g < 0 ? `down ${money(-g)}` : 'no change'

/** The Investments tab on the Money page: how much, where and since when. */
export function Investments() {
  const s = invested(), l = [...holdings()].sort((a, b) => worth(b) - worth(a))
  return <>
    <Garden />
    {alerts().slice(0, 3).map(a => <Nudge key={a.id} a={a} />)}
    {l.length > 0 && <div className="tiles gapt"><div><b>{money(s.put)}</b>put in so far</div><div><b>{money(s.now)}</b>worth now</div><div><b>{s.gain == null ? '?' : money(Math.abs(s.gain))}</b>{s.gain == null ? 'up or down' : s.gain < 0 ? 'down' : 'up'}{s.gain != null && s.open > 0 ? `, ${s.open} not valued yet` : ''}</div><div><b>{money(s.month)}</b>put in this month</div></div>}
    <Add />
    {s.by.length > 0 && <section className="panel"><h2 className="with"><Sym n="stats" size={24} />Where it is</h2><ul className="split">{s.by.map(x => <li key={x.kind}><span><i aria-hidden="true">{KINDS[x.kind][0]}</i>{KINDS[x.kind][1]}</span><b>{money(x.p)}</b><em>{Math.round(x.p / s.now * 100)}%</em><u style={{ width: `${x.p / s.by[0].p * 100}%` }} /></li>)}</ul></section>}
    {l.length > 0 && <section className="panel"><h2 className="with"><Sym n="list" size={24} />Your investments</h2><p className="soft">Open one to note what it is worth now, or to add or take out money.</p><div className="holdings">{l.map(h => <One key={h.id} h={h} />)}</div></section>}
    <TimeMachine now={s.now} />
    <p className="soft gapt">This keeps count of what you type. It does not look up prices, it does not count for your monthly budget, and it is not investment advice.</p>
  </>
}
/** After money went in. A round number gets a party. */
function praise(before: number, p: number) { const x = passed(before, p); cheer(x ? `${money(x)} planted! A new branch. 🎉` : 'Future you says thanks. 🌱', x ? 'laughing' : 'gardener') }
const water = (h: Holding) => { const before = tree().total, p = h.monthly!.p; change(() => move(h.id, p), `${money(p)} added to ${h.t}.`); praise(before, p) }
function Garden() {
  const t = tree()
  return <section className="panel garden"><div className="treeplot"><Standing p={t.dry ? 'sad' : t.stage > 3 ? 'adore' : 'gardener'} /><TreePic /></div><div className="pigside"><h2>Your money tree</h2><p><strong className="big">{t.name}</strong></p>
    <p className="soft">{t.stage === 0 ? 'Note your first investment and it starts to grow.' : `${t.months} ${t.months === 1 ? 'month' : 'months'} watered${t.streak > 1 ? `, ${t.streak} in a row` : ''}.${t.grow ? ` It grows again after ${t.grow - t.months} more.` : ' It cannot get any bigger. Look at it shine.'}`} Small amounts count just as well.</p>
    {t.total > 0 && t.to && <><div className="branch" role="img" aria-label={`${Math.round(t.part * 100)}% of the way to ${money(t.to)}`}><i style={{ width: `${Math.max(3, t.part * 100)}%` }} /></div><p className="soft">{money(t.to - t.total)} more until {money(t.to)} planted.</p></>}</div></section>
}
/** Something he noticed. */
function Nudge({ a }: { a: Alert }) {
  const h = a.h, show = () => { const d = document.getElementById('hold-' + h.id) as HTMLDetailsElement | null; if (d) { d.open = true; d.scrollIntoView({ block: 'center' }) } }
  return <section className="strip"><Me p={a.face} className="face tall" /><p><b>{a.t}</b><span className="soft">{a.line}</span></p><div className="row">{a.act === 'water' ? <WaterButtons h={h} /> : <button className="quiet" onClick={show}>{a.act === 'value' ? 'Note its value' : a.act === 'end' ? 'Open it' : 'Have a look'}</button>}</div></section>
}
const WaterButtons = ({ h }: { h: Holding }) => <><button className="main" onClick={() => water(h)}>Yes, {money(h.monthly!.p)}</button><button className="quiet" onClick={() => { change(() => snooze(h.id, plus(today(), 3)), 'I will ask again in 3 days.'); cheer('No rush. The tree can wait a little. 🌿', 'calm') }}>Not yet</button></>
/** On Today, on the monthly day. */
export function WaterAsk() {
  const h = thirsty()[0]; if (!h) return null
  return <section className="strip"><Me p="gardener" className="face tall" /><p><b>{h.t} is thirsty 🌱</b><span className="soft">Did you put in your {money(h.monthly!.p)} this month?</span></p><div className="row"><WaterButtons h={h} /></div></section>
}
function TimeMachine({ now }: { now: number }) {
  const plan = holdings().reduce((s, h) => s + (h.monthly?.p ?? 0), 0), [p, setP] = useState<string | null>(null), [years, setYears] = useState(10), [rate, setRate] = useState(6), each = p == null ? plan || 1000 : +p, x = later(now, each, years, rate)
  return <section className="panel machine"><h2 className="with"><Sym n="timer" size={24} />Time machine</h2><p className="soft">Turn the dials and meet yourself in {new Date().getFullYear() + years}.</p>
    <div className="dials"><label>Every month<input inputMode="numeric" value={p ?? String(each)} onChange={e => setP(digits(e.target.value).slice(0, 8))} /></label>
      <label>For {years} {years === 1 ? 'year' : 'years'}<input type="range" min={1} max={40} value={years} onChange={e => setYears(+e.target.value)} /></label>
      <label>If it grew {rate}% a year<input type="range" min={0} max={15} value={rate} onChange={e => setRate(+e.target.value)} /></label></div>
    <div className="future"><Me p={x.v > x.put * 1.5 ? 'shocked' : 'happy'} /><p><strong>{money(x.v)}</strong><span>{money(x.put)} from you, {money(x.v - x.put)} from growth.</span><small className="soft">A sum, not a promise. You chose the percentage; real life goes up and down, and prices rise too.</small></p></div></section>
}
function Add() {
  const [t, setT] = useState(''), [kind, setKind] = useState<Kind>('fund'), [p, setP] = useState(''), [k, setK] = useState(today()), name = useRef<HTMLInputElement>(null), amount = useRef<HTMLInputElement>(null)
  const add = (e: React.FormEvent) => {
    e.preventDefault(); if (!t.trim()) return name.current?.focus(); if (!+p) return amount.current?.focus(); if (!k || k > today()) return
    const before = tree().total; change(() => invest(t, kind, +p, k), `${money(+p)} in ${t.trim()}, noted.`); praise(before, +p); setT(''); setP(''); setK(today())
  }
  return <section className="panel"><h2 className="with"><Sym n="add" size={24} />I invested</h2>
    <form className="investform" onSubmit={add}><label>Where<input ref={name} list="places-invested" value={t} maxLength={40} placeholder="Index fund, SBI, Zerodha…" onChange={e => setT(e.target.value)} /></label><datalist id="places-invested">{[...new Set(holdings().map(h => h.t))].map(x => <option key={x} value={x} />)}</datalist>
      <label>Kind<select value={kind} onChange={e => setKind(e.target.value as Kind)}>{Object.entries(KINDS).map(([id, [e, n]]) => <option key={id} value={id}>{e} {n}</option>)}</select></label>
      <label>How much<input ref={amount} inputMode="numeric" value={p} placeholder="5000" onChange={e => setP(digits(e.target.value))} /></label><label>When<input type="date" required max={today()} value={k} onChange={e => setK(e.target.value)} /></label>
      <button className="main"><Sym n="add" />Add</button></form></section>
}
function One({ h }: { h: Holding }) {
  const g = gain(h), out = takenOut(h), now = worth(h), [v, setV] = useState(''), [p, setP] = useState(''), more = useRef<HTMLInputElement>(null), first = h.moves.reduce((a, m) => m.k < a ? m.k : a, h.moves[0].k)
  const go = (sign: 1 | -1) => { if (!+p) return more.current?.focus(); const before = tree().total; change(() => move(h.id, sign * +p), `${money(+p)} ${sign > 0 ? 'added to' : 'taken out of'} ${h.t}.`); if (sign > 0) praise(before, +p); setP('') }
  return <details className="holding" id={'hold-' + h.id}><summary><i aria-hidden="true">{KINDS[h.kind][0]}</i><span><b>{h.t}</b><small>{KINDS[h.kind][1]}, since {long(first)}{h.monthly ? `, ${money(h.monthly.p)} each month` : ''}{h.end ? `, ends ${long(h.end)}` : ''}</small></span><span><b>{money(now)}</b><small>{g == null ? `${money(putIn(h))} put in` : updown(g) + pct(g, putIn(h))}</small></span></summary>
    <div><p className="soft">{money(putIn(h))} put in{out > 0 ? `, ${money(out)} taken out` : ''}.{h.v ? ` You noted its value on ${long(h.v.k)}.` : ' No value noted yet.'}</p>
      <form className="spendform" onSubmit={e => { e.preventDefault(); if (v === '') return; change(() => value(h.id, +v), `${h.t} is worth ${money(+v)} now.`); setV('') }}><input inputMode="numeric" aria-label={`What ${h.t} is worth now`} placeholder="Worth now" value={v} onChange={e => setV(digits(e.target.value))} /><button className="main" disabled={v === ''}><Sym n="save" />Save value</button></form>
      <form className="spendform" onSubmit={e => { e.preventDefault(); go(1) }}><input ref={more} inputMode="numeric" aria-label={`Amount for ${h.t}`} placeholder="Amount" value={p} onChange={e => setP(digits(e.target.value))} /><button className="quiet">Put in</button><button type="button" className="quiet" disabled={+p > now} onClick={() => go(-1)}>Take out</button></form>
      <Plan h={h} />
      <ul className="plain">{[...h.moves].sort((a, b) => b.k.localeCompare(a.k)).map(m => <li key={m.id}><span>{long(m.k)}</span><b>{m.p < 0 ? 'Out ' : ''}{money(Math.abs(m.p))}</b><button className="x" aria-label={`Remove ${money(Math.abs(m.p))} of ${long(m.k)}`} title="Remove" onClick={() => change(() => dropMove(h.id, m.id), 'Removed.')}><Sym n="x" size={18} /></button></li>)}</ul>
      <button className="linky" onClick={() => change(() => dropHolding(h.id), `${h.t} is removed.`)}>Remove {h.t}</button></div></details>
}
/** The monthly amount he reminds you of, and the day a deposit ends. */
function Plan({ h }: { h: Holding }) {
  const [p, setP] = useState(h.monthly ? String(h.monthly.p) : ''), [d, setD] = useState(h.monthly ? String(h.monthly.day) : ''), ok = +p > 0 && +d >= 1 && +d <= 31
  return <><form className="planform" onSubmit={e => { e.preventDefault(); if (!ok) return; change(() => setHabit(h.id, { day: +d, p: +p }), `I will remind you on the ${nth(+d)} of each month.`) }}><label>Every month<input inputMode="numeric" placeholder="Amount" value={p} onChange={e => setP(digits(e.target.value))} /></label><label>On day<input inputMode="numeric" placeholder="5" value={d} onChange={e => setD(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label><button className="quiet" disabled={!ok}><Sym n="bell" />Remind me</button>{h.monthly && <button type="button" className="quiet" onClick={() => { change(() => setHabit(h.id), 'No more monthly reminder.'); setP(''); setD('') }}>Stop</button>}</form>
    <label className="ends">It ends on (for a fixed deposit)<input type="date" value={h.end ?? ''} onChange={e => { const v = e.target.value; if (!v || v > '2000') change(() => setEnd(h.id, v || undefined), v ? 'I will tell you a week before.' : 'No end date.') }} /></label></>
}
