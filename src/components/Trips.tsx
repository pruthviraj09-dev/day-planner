'use client'
import { useEffect, useRef, useState } from 'react'
import { add, fmt, today } from '@/lib/time'
import { change, cheer, setUI } from '@/lib/store'
import { bag, currency, dropSpend, inDays, money } from '@/lib/money'
import { addTrip, back, dropTrip, isOn, open, patchTrip, trips, tripView, wrapTrip, type Trip } from '@/lib/trips'
import { showEdit } from './Editor'
import { Me } from './Me'
import { Sym } from './Sym'

const short = (k: string) => fmt(k, { day: 'numeric', month: 'short' }), digits = (v: string) => v.replace(/\D/g, '').slice(0, 9)
const span = (x: Trip) => x.from === x.to ? short(x.from) : `${short(x.from)} to ${short(x.to)}`
const IDEAS = ['Diwali', 'Goa', 'Wedding', 'Birthday']
const FACE: [RegExp, string][] = [[/diwali|deepavali/i, '🪔'], [/holi\b/i, '🎨'], [/christmas|xmas/i, '🎄'], [/eid/i, '🌙'], [/wedding|marriage/i, '💍'], [/birthday/i, '🎂'], [/new year|party/i, '🎉'], [/goa|beach|island/i, '🏖️'], [/mountain|manali|trek|hill/i, '🏔️']]
export const tripFace = (t: string) => FACE.find(([r]) => r.test(t))?.[1] ?? '🧳'

function Sheet({ x, close }: { x?: Trip; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [t, setT] = useState(x?.t ?? ''), [from, setFrom] = useState(x?.from ?? today()), [to, setTo] = useState(x?.to ?? add(today(), 4)), [p, setP] = useState(x ? String(x.p) : '')
  useEffect(() => showEdit(ref.current), [])
  const ok = !!t.trim() && !!from && to >= from && +p > 0
  const go = (e: React.FormEvent) => { e.preventDefault(); if (!ok) return; const f = { t: t.trim(), from, to, p: +p }; close(); change(() => { if (x) patchTrip(x.id, f); else addTrip(f) }, x ? `${f.t} is changed.` : `${f.t} has its own ${money(f.p)} now.`); if (!x) cheer(`${f.t}! I am packing already. ${tripFace(f.t)}`, 'holiday') }
  return <dialog ref={ref} className="edit" aria-label={x ? `Change ${x.t}` : 'New trip or festival'} onClose={close} onClick={e => { if (e.target === ref.current) close() }}><form onSubmit={go}>
    <header><Me p="holiday" className="face tall" /><div><h2 tabIndex={-1}>{x ? x.t : 'Trip or festival'}</h2><p className="soft">Its own budget. Your normal month stays as it is.</p></div><button type="button" className="x" aria-label="Close" onClick={close}><Sym n="x" size={18} /></button></header>
    <div className="ebody"><label>What is it?<input value={t} maxLength={30} placeholder="Goa with friends" onChange={e => setT(e.target.value)} /></label>
      {!x && !t && <div className="row ideas">{IDEAS.map(n => <button key={n} type="button" className="quiet" onClick={() => setT(n)}>{tripFace(n)} {n}</button>)}</div>}
      <div className="pair"><label>First day<input type="date" value={from} onChange={e => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value) }} /></label><label>Last day<input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label></div>
      <label>{`Budget for all of it${currency() ? ` (${currency()})` : ''}`}<input inputMode="numeric" value={p} placeholder="15000" onChange={e => setP(digits(e.target.value))} /></label></div>
    <footer><button className="main" disabled={!ok}><Sym n="save" />{x ? 'Save' : 'Start it'}</button>{x && <button type="button" className="quiet drop" onClick={() => { close(); change(() => dropTrip(x.id), `${x.t} is gone. What you spent on it counts in the normal month now.`) }}>Remove</button>}</footer></form></dialog>
}
/** One trip: what is left, and what each day can take. */
function One({ x, edit }: { x: Trip; edit: () => void }) {
  const v = tripView(x), [all, setAll] = useState(false), over = v.left < 0
  return <li className="tripone" id={'trip-'+x.id}><div className="head"><h3>{tripFace(x.t)} {x.t}</h3><button className="quiet" aria-label={`Change ${x.t}`} onClick={edit}>Change</button></div>
    <p className="soft">{span(x)}, {v.on ? `day ${v.n} of ${v.days}` : v.wait > 0 ? `starts ${inDays(x.from)}` : 'just over'}</p>
    <p><strong className={`big ${over ? 'hot' : ''}`}>{money(Math.abs(v.left))}</strong> {over ? 'over' : 'left'} of {money(x.p)}</p>
    <div className={`meter ${over ? 'over' : ''}`} role="img" aria-label={`${money(v.spent)} of ${money(x.p)} spent`}><i style={{ width: `${v.part * 100}%` }} /></div>
    {!over && (v.on || v.wait > 0) && <p className="soft">{v.on ? v.day ? `${money(v.day)} left for today.` : 'Today’s part is used up. Tomorrow is a new day.' : `About ${money(v.day)} for each day.`}</p>}
    {v.items.length > 0 && <ul className="plain skips">{v.items.slice(0, all ? 200 : 3).map(s => <li key={s.id}><button className="asname" aria-label={`Change ${s.t}, ${money(s.p)}`} onClick={() => setUI({ fix: { kind: 'spend', id: s.id } })}>{bag(s.t)} {s.t} <span className="soft">{short(s.k)}</span></button><b>{money(s.p)}</b><button className="x" aria-label={`Remove ${s.t}`} title="Remove" onClick={() => change(() => dropSpend(s.id), 'Removed.')}><Sym n="x" size={18} /></button></li>)}</ul>}
    {v.items.length > 3 && <button className="quiet gapt" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${v.items.length}`}</button>}</li>
}
export function TripCard() {
  const [form, setForm] = useState<{ x?: Trip } | null>(null), l = open(), old = trips().filter(x => !l.includes(x)).sort((a, b) => b.from.localeCompare(a.from))
  return <section id="trips" className="panel tripcard"><div className="head"><h2 className="with"><Sym n="trip" size={24} />Trips and festivals</h2></div>
    {l.length ? <ul>{l.map(x => <One key={x.id} x={x} edit={() => setForm({ x })} />)}</ul> : <p className="soft">Diwali, a holiday, a wedding. Give it its own budget, so it does not spoil your normal month.</p>}
    <button className={`${l.length ? 'quiet' : 'main'} gapt`} onClick={() => setForm({})}><Sym n="add" />{l.length ? 'Plan another' : 'Plan one'}</button>
    {old.length > 0 && <details><summary>Earlier ones ({old.length})</summary><ul className="plain">{old.map(x => { const v = tripView(x); return <li key={x.id} id={'trip-'+x.id}><span>{tripFace(x.t)} {x.t} <span className="soft">{fmt(x.from, { month: 'short', year: 'numeric' })}</span></span><b className={v.left < 0 ? 'hot' : ''}>{money(v.spent)} of {money(x.p)}</b></li> })}</ul></details>}
    {form && <Sheet {...form} close={() => setForm(null)} />}</section>
}
/** On Overview while one is going on, and once when it is over. */
export function TripStrip({ see }: { see: () => void }) {
  const over = back(), x = trips().find(y => isOn(y))
  if (over) { const v = tripView(over), good = v.left > 0, end = (pig: boolean) => { change(() => wrapTrip(over.id, pig), pig ? `${money(v.left)} goes in the piggy bank.` : `${over.t} is wrapped up.`); if (pig) cheer('Clink! The best souvenir. 🐷', 'adore') }
    return <section className="strip"><Me p={good ? 'trophy' : 'ok'} className="face tall" /><p><b>{over.t} is over</b><span className="soft">{v.left > 0 ? `${money(v.left)} of its budget is left.` : v.left ? `It went ${money(-v.left)} over. Your normal month did not notice.` : 'Spent to the last bit.'}</span></p><div className="row">{good && <button className="main" onClick={() => end(true)}>Put it in the piggy bank</button>}<button className={good ? 'quiet' : 'main'} onClick={() => end(false)}>{good ? 'Just close it' : 'Close it'}</button></div></section> }
  if (!x) return null; const v = tripView(x)
  return <section className="strip tripstrip"><Me p={v.left < 0 ? 'shocked' : 'holiday'} className="face tall" /><p><b>{tripFace(x.t)} {x.t}, day {v.n} of {v.days}</b><span className="soft">{v.left < 0 ? `${money(-v.left)} over its budget.` : `${money(v.left)} left, ${money(v.day)} of it for today.`}</span></p><div className="row"><button className="quiet" onClick={see}>See it</button></div></section>
}
/** In the expense form: does this belong to the trip or to the normal month? Your last choice stays. */
export function TripPick({ at, set }: { at: string | null; set: (id: string | null) => void }) {
  const l = open(); if (!l.length) return null
  return <div className="row lens trippick" role="group" aria-label="Where it belongs">{l.map(x => <button key={x.id} type="button" aria-pressed={at === x.id} onClick={() => { set(x.id); if (x.off) patchTrip(x.id, { off: false }) }}>{tripFace(x.t)} {x.t}</button>)}<button type="button" aria-pressed={!at} onClick={() => { set(null); for (const x of l) if (isOn(x) && !x.off) patchTrip(x.id, { off: true }) }}>Normal month</button></div>
}
