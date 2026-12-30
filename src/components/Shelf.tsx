'use client'
import { fmt } from '@/lib/time'
import { change, cheer } from '@/lib/store'
import { addBuy, monthOf } from '@/lib/buy'
import { today } from '@/lib/time'
import { money } from '@/lib/money'
import { cooled, offShelf, shelf, until, WAIT, type Cool } from '@/lib/shelf'
import { emoji } from './Icon'
import { Me } from './Me'
import { skip } from './Piggy'
import { Sym } from './Sym'

const Answer = ({ x }: { x: Cool }) => <div className="row">
  <button className="main" onClick={() => skip(x.t, x.p, () => offShelf(x.id))}>No, save it</button>
  <button className="quiet" onClick={() => { change(() => { offShelf(x.id); addBuy(x.t, monthOf(today()), x.p) }, `${x.t} is on your buying list.`); cheer('You thought about it, and you still want it. That is a good reason. 🛍️', 'shop') }}>Yes, get it</button></div>
/** On the Money page: what is cooling off. */
export function ShelfCard() {
  const l = shelf(); if (!l.length) return null
  return <section className="panel shelfcard"><h2 className="with"><Sym n="timer" size={24} />Cooling off</h2><p className="soft">Big things wait here for {WAIT} days. They do not count for your budget yet.</p>
    <ul>{l.map(x => { const now = until(x) <= today(); return <li key={x.id}><i aria-hidden="true">{emoji('buy ' + x.t)}</i><p><b>{x.t}</b><span className="soft">{money(x.p)}, {now ? 'time to decide' : `decide on ${fmt(until(x), { weekday: 'long' })}`}</span></p>
      {now ? <Answer x={x} /> : <button className="quiet" onClick={() => skip(x.t, x.p, () => offShelf(x.id))}>Skip it already</button>}
      <button className="x" aria-label={`Remove ${x.t}`} title="Remove" onClick={() => change(() => offShelf(x.id), 'Removed.')}><Sym n="x" size={18} /></button></li> })}</ul></section>
}
/** On Today, once the days are over. */
export function ShelfAsk() {
  const x = cooled()[0]; if (!x) return null
  return <section className="strip"><Me p="smirk" className="face" /><p><b>Still want it? {x.t}</b><span className="soft">{money(x.p)}. It has been on the shelf since {fmt(x.k, { weekday: 'long' })}.</span></p><Answer x={x} /></section>
}
