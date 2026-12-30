'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { fmt, today } from '@/lib/time'
import { change, cheer, patchDay, prefs, setPrefs, setUI } from '@/lib/store'
import { addBuy, buyReminder, dropBuy, inMonth, lastDay, monthOf, nextMonth, patchBuy, total, type Buy } from '@/lib/buy'
import { money } from '@/lib/money'
import { fit } from '@/lib/budget'
import { emoji } from './Icon'
import { Me } from './Me'
import { Sym } from './Sym'

const name = (m: string) => fmt(m + '-01', { month: 'long' })
const bought = (b: Buy) => { patchBuy(b.id, { d: today() }); cheer(inMonth(monthOf(today())).some(x => !x.d) ? `${b.t}, bought. 🛍️` : 'Everything on your buying list is done. 🛍️', 'shop'); if (!b.p) setUI({ fix: { kind: 'cost', id: b.id } }) }
/** Buying needs time too: this offers free times for it. */
const useFind = () => { const r = useRouter(); return (b: Buy) => { setUI({ sel: today(), open: null, ask: { task: { t: `Buy ${b.t}`, m: 45, k: null, start: null, lo: 0, hi: 1440 } } }); r.push('/') } }

/** What to buy in a month. Past months only show what was bought. */
export function BuyList({ m }: { m: string }) {
  const [t, setT] = useState(''), [p, setP] = useState(''), find = useFind(), cur = monthOf(today()), l = inMonth(m), open = l.filter(b => !b.d), sum = total(open), old = m < cur
  if (old && !l.length) return null
  if (prefs().privateMoney) return <section className="panel"><h2>Shopping list hidden</h2><button className="quiet gapt" onClick={() => setPrefs({ privateMoney: false })}>Reveal financial information</button></section>
  const top = open.length && !old ? open.reduce((a, b) => (b.p ?? 0) > (a.p ?? 0) ? b : a) : null, big = top?.p && fit(top.p, m, true).level > 1 ? top.id : null
  const add = (e: React.FormEvent) => { e.preventDefault(); if (!t.trim()) return; const n = Math.round(+p); setT(''); setP('')
    if (fit(n, m).level) return setUI({ splurge: { t: t.trim(), p: n, m } })
    change(() => addBuy(t, m, n), `${t.trim()} is on your list for ${name(m)}.`)
  }
  return <section className="panel buy"><div className="head"><h2 className="with"><Sym n="buy" size={24} />{old ? `Bought in ${name(m)}` : m === cur ? 'Buy this month' : `Buy in ${name(m)}`}</h2>{l.length > 0 && !old && <span className="soft">{l.length - open.length} of {l.length}</span>}</div>
    {!l.length && <p className="soft">Things you want to get by {fmt(lastDay(m), { day: 'numeric', month: 'long' })}. I will remind you before the month ends.</p>}
    {l.length > 0 && <ul>{l.map(b => <li key={b.id}><label className="check"><input type="checkbox" checked={!!b.d} onChange={() => b.d ? patchBuy(b.id, { d: undefined }) : bought(b)} />
      <span><b className={b.d ? 'got' : ''}>{emoji('buy ' + b.t)} {b.t}</b>{(b.p || b.d || b.m < cur) && <span className="soft">{[b.p && money(b.p), b.d ? `bought ${fmt(b.d, { day: 'numeric', month: 'short' })}` : b.m < cur && `left from ${name(b.m)}`].filter(Boolean).join(', ')}</span>}</span></label>
      {b.d && !b.p && <button className="tell" onClick={() => setUI({ fix: { kind: 'cost', id: b.id } })}>What did it cost?</button>}
      <button className="x" aria-label={`Change ${b.t}`} title="Change" onClick={() => setUI({ fix: { kind: 'buy', id: b.id } })}><Sym n="edit" size={18} /></button>
      {b.id === big && <button className="toobig" aria-label={`${b.t} is over budget. See what you can do`} onClick={() => setUI({ splurge: { t: b.t, p: b.p!, m, id: b.id } })}><Me p="shocked" /><span>Over budget</span></button>}
      {!b.d && <button className="x" aria-label={`Find a time to buy ${b.t}`} title="Find a time" onClick={() => find(b)}><Sym n="find" size={18} /></button>}
      <button className="x" aria-label={`Remove ${b.t}`} title="Remove" onClick={() => change(() => dropBuy(b.id), 'Removed.')}><Sym n="x" size={18} /></button></li>)}</ul>}
    {sum > 0 && <p className="sum">Still to spend: <b>{money(sum)}</b></p>}
    {!old && <form onSubmit={add}><input aria-label={`Something to buy in ${name(m)}`} value={t} maxLength={60} placeholder="Running shoes" onChange={e => setT(e.target.value)} /><input aria-label="Price, if you know it" value={p} inputMode="numeric" maxLength={9} placeholder="Price" onChange={e => setP(e.target.value.replace(/\D/g, ''))} /><button className="main"><Sym n="add" />Add</button></form>}
  </section>
}
/** Shows up on Today in the last days of a month, for as long as something is not bought. */
export function BuyReminder() {
  const find = useFind(), r = buyReminder(); if (!r) return null
  const { left, items, month } = r, next = nextMonth(monthOf(today()))
  return <section className="strip remind"><Me p="shop" className="face tall" /><p><b>{left === 0 ? `Last day of ${month}` : left === 1 ? `One more day in ${month}` : `${left} days left in ${month}`}: {items.length === 1 ? `buy ${items[0].t}` : `${items.length} things to buy`}</b>{items.length > 1 && <span className="soft">{items.slice(0, 3).map(b => b.t).join(', ')}{items.length > 3 ? ` and ${items.length - 3} more` : ''}</span>}</p>
    <div className="row">{items.length === 1 && <button className="main" onClick={() => bought(items[0])}><Sym n="done" />Bought it</button>}<button className={items.length === 1 ? 'quiet' : 'main'} onClick={() => find(items[0])}><Sym n="find" />Find a time</button>
      <button className="quiet" onClick={() => change(() => items.forEach(b => patchBuy(b.id, { m: next })), `Moved to ${name(next)}.`)}>Move to {name(next)}</button>
      <button className="quiet" onClick={() => patchDay(today(), { buySeen: true })}>{left ? 'Ask tomorrow' : 'Hide'}</button></div></section>
}
