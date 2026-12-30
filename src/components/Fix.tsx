'use client'
import { useEffect, useRef, useState } from 'react'
import { fmt, today } from '@/lib/time'
import { change, cheer, say, setUI } from '@/lib/store'
import { allSpends, bills, currency, dueDay, lastPaid, money, next, pay, repay, settled } from '@/lib/money'
import { buys, monthOf, nextMonth, patchBuy, renameBuy } from '@/lib/buy'
import { fixSpend, trips } from '@/lib/trips'
import { showEdit } from './Editor'
import { Me } from './Me'
import { tripFace } from './Trips'
import { Sym } from './Sym'

type What = { kind: 'spend' | 'buy' | 'cost' | 'bill' | 'bill-pay'; id: string; m?: string; due?: string }
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 9), month = (m: string) => fmt(m + '-01', { month: 'long' }), close = () => setUI({ fix: null })

/** A small window to put one thing about money right: an expense, something on the buying list, what it cost, or what a bill came to. */
export function FixSheet({ kind, id, m = '', due }: What) {
  const spend = kind === 'spend' ? allSpends().find(x => x.id === id) : undefined, buy = kind === 'buy' || kind === 'cost' ? buys().find(x => x.id === id) : undefined, bill = kind === 'bill' || kind === 'bill-pay' ? bills().find(x => x.id === id) : undefined, was = bill && settled(bill).find(payment => payment.m === m)
  const it = spend ?? buy ?? bill, ref = useRef<HTMLDialogElement>(null), cur = monthOf(today())
  const [t, setT] = useState(it?.t ?? ''), [p, setP] = useState(String((was ?? it)?.p ?? '')), [k, setK] = useState(spend?.k ?? today()), [trip, setTrip] = useState<string | null>(spend?.trip ?? null), [bm, setBm] = useState(!buy || buy.m < cur ? cur : buy.m), [error, setError] = useState('')
  useEffect(() => { showEdit(ref.current); if (kind === 'cost' || kind === 'bill') ref.current?.querySelector<HTMLInputElement>('input')?.select() }, [kind])
  useEffect(() => { if (!it && kind === 'bill-pay') { close(); say('This bill is no longer available.') } }, [it, kind])
  if (!it) return null
  const cost = kind === 'cost', recording = kind === 'bill-pay', paid = kind === 'bill' || recording, name = t.trim() || it.t
  const charge = recording && bill ? next(bill) : null
  const valid = !paid || (recording ? !!charge && charge.m === m && charge.k === due && !bill?.auto : !!was)
  const dateLabel = (key: string) => fmt(key, { day: 'numeric', month: 'long', year: 'numeric' })
  const paymentDue = bill ? (recording ? due : was?.k ?? dueDay(bill, m)) : undefined
  const previous = recording && bill ? lastPaid(bill) : null
  const ok = valid && !error && !!t.trim() && (kind === 'buy' || Number.isFinite(+p) && +p > 0) && (kind !== 'spend' || !!k && k <= today())
  const go = (e: React.FormEvent) => {
    e.preventDefault(); if (!ok) return
    if (recording && bill && charge) {
      // Read the live schedule before saving, so a sync or repeated click cannot advance it again.
      const current = bills().find(b => b.id === id)
      const pending = current && next(current)
      if (!current || current.auto || !pending || pending.m !== m || pending.k !== due) {
        setError('This instalment is no longer available to pay. Close and check the bill.')
        return
      }
      let saved = false
      change(() => { saved = pay(pending, +p) }, `${bill.t} due ${dateLabel(pending.k)}: ${money(+p)} paid.`)
      if (saved) { close(); cheer(`${bill.t}, paid. One less thing to think about. 💸`, 'money') }
      else { const message = 'The payment could not be recorded. Close and check the bill.'; say(message); setError(message) }
      return
    }
    close()
    if (spend) change(() => fixSpend(id, { t: name, p: +p, k, trip }), `${name} is changed.`)
    else if (cost) { change(() => patchBuy(id, { p: +p }), `${it.t}, ${money(+p)}, counts in your budget now.`); cheer('Noted. Your numbers are right again. 🧾', 'money') }
    else if (buy) change(() => { if (name !== buy.t) renameBuy(id, name); patchBuy(id, { p: +p || undefined, ...(buy.d ? {} : { m: bm }) }) }, `${name} is changed.`)
    else if (bill && was) change(() => repay(id, m, +p), `${bill.t} for ${month(m)}: ${money(+p)} paid.`)
  }
  const at = trips().filter(x => !x.done || x.id === spend?.trip), months = [...new Set([cur, nextMonth(cur), bm])].sort()
  return <dialog ref={ref} className="edit fixsheet" aria-label={`${recording ? 'Record payment for' : 'Change'} ${it.t}`} onClose={close} onClick={e => { if (e.target === ref.current) close() }}><form onSubmit={go}>
    <header><Me p={cost ? 'shop' : 'money'} className="face tall" /><div><h2 tabIndex={-1}>{cost ? `What did ${it.t} cost?` : recording ? `Record payment for ${it.t}` : paid ? `How much was ${it.t}?` : `Change ${it.t}`}</h2><p className="soft">{cost ? 'Without a price it is missing from your budget.' : paid ? `${paymentDue ? 'Due ' + dateLabel(paymentDue) : 'Payment unavailable'}. Usually ${money(it.p ?? 0)}.` : kind === 'spend' ? 'Put it right and your numbers follow.' : 'The new price counts right away.'}</p></div><button type="button" className="x" aria-label="Close" onClick={close}><Sym n="x" size={18} /></button></header>
    <div className="ebody">{!cost && !paid && <label>Name<input value={t} maxLength={60} onChange={e => setT(e.target.value)} /></label>}
      {recording && paymentDue && <p className={paymentDue > today() ? 'hot' : 'soft'}>{paymentDue > today() ? 'This is an early payment for a future due date. ' : ''}Confirm only if you have actually paid this instalment. The amount will count as spending this month.</p>}
      {bill && previous?.d === today() && <p className="hot">You already recorded {money(previous.p)} today for the instalment due {dateLabel(previous.k ?? dueDay(bill, previous.m))}. Only confirm if this is a separate payment.</p>}
      {(!valid || error) && <p className="hot" role="alert">{error || 'This payment has changed or is no longer available. Close and check the bill.'}</p>}
      <label>{`${kind === 'buy' && !buy?.d ? 'Price, if you know it' : 'Amount'}${currency() ? ` (${currency()})` : ''}`}<input inputMode="numeric" value={p} onChange={e => setP(digits(e.target.value))} /></label>
      {spend && <label>Day<input type="date" value={k} max={today()} onChange={e => setK(e.target.value)} /></label>}
      {spend && at.length > 0 && <label>Where it belongs<select value={trip ?? ''} onChange={e => setTrip(e.target.value || null)}><option value="">Normal month</option>{at.map(x => <option key={x.id} value={x.id}>{tripFace(x.t)} {x.t}</option>)}</select></label>}
      {kind === 'buy' && !buy?.d && <label>Month<select value={bm} onChange={e => setBm(e.target.value)}>{months.map(x => <option key={x} value={x}>{month(x)}</option>)}</select></label>}</div>
    <footer><button className="main" disabled={!ok}><Sym n="save" />{recording ? 'Confirm payment' : 'Save'}</button><button type="button" className="quiet" onClick={close}>{cost ? 'Not now' : 'Cancel'}</button></footer></form></dialog>
}
