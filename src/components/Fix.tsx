'use client'
import { useEffect, useRef, useState } from 'react'
import { fmt, today } from '@/lib/time'
import { change, cheer, setUI } from '@/lib/store'
import { allSpends, bills, currency, dueDay, money, pay, repay } from '@/lib/money'
import { buys, monthOf, nextMonth, patchBuy, renameBuy } from '@/lib/buy'
import { fixSpend, trips } from '@/lib/trips'
import { showEdit } from './Editor'
import { Me } from './Me'
import { tripFace } from './Trips'
import { Sym } from './Sym'

type What = { kind: 'spend' | 'buy' | 'cost' | 'bill'; id: string; m?: string }
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 9), month = (m: string) => fmt(m + '-01', { month: 'long' }), close = () => setUI({ fix: null })

/** A small window to put one thing about money right: an expense, something on the buying list, what it cost, or what a bill came to. */
export function FixSheet({ kind, id, m = '' }: What) {
  const spend = kind === 'spend' ? allSpends().find(x => x.id === id) : undefined, buy = kind === 'buy' || kind === 'cost' ? buys().find(x => x.id === id) : undefined, bill = kind === 'bill' ? bills().find(x => x.id === id) : undefined, was = bill?.paid?.[m]
  const it = spend ?? buy ?? bill, ref = useRef<HTMLDialogElement>(null), cur = monthOf(today())
  const [t, setT] = useState(it?.t ?? ''), [p, setP] = useState(String((was ?? it)?.p ?? '')), [k, setK] = useState(spend?.k ?? today()), [trip, setTrip] = useState<string | null>(spend?.trip ?? null), [bm, setBm] = useState(!buy || buy.m < cur ? cur : buy.m)
  useEffect(() => { showEdit(ref.current); if (kind === 'cost' || kind === 'bill') ref.current?.querySelector<HTMLInputElement>('input')?.select() }, [kind])
  if (!it) return null
  const cost = kind === 'cost', paid = kind === 'bill', name = t.trim() || it.t, ok = !!t.trim() && (kind === 'buy' || +p > 0) && (kind !== 'spend' || !!k && k <= today())
  const go = (e: React.FormEvent) => {
    e.preventDefault(); if (!ok) return; close()
    if (spend) change(() => fixSpend(id, { t: name, p: +p, k, trip }), `${name} is changed.`)
    else if (cost) { change(() => patchBuy(id, { p: +p }), `${it.t}, ${money(+p)}, counts in your budget now.`); cheer('Noted. Your numbers are right again. 🧾', 'money') }
    else if (buy) change(() => { if (name !== buy.t) renameBuy(id, name); patchBuy(id, { p: +p || undefined, ...(buy.d ? {} : { m: bm }) }) }, `${name} is changed.`)
    else if (bill) { change(() => was || bill.auto ? repay(id, m, +p) : pay({ b: bill, m, k: dueDay(bill, m), p: bill.p }, +p), `${bill.t} for ${month(m)}: ${money(+p)} paid.`); if (!was) cheer(`${bill.t}, paid. One less thing to think about. 💸`, 'money') }
  }
  const at = trips().filter(x => !x.done || x.id === spend?.trip), months = [...new Set([cur, nextMonth(cur), bm])].sort()
  return <dialog ref={ref} className="edit fixsheet" aria-label={`Change ${it.t}`} onClose={close} onClick={e => { if (e.target === ref.current) close() }}><form onSubmit={go}>
    <header><Me p={cost ? 'shop' : 'money'} className="face tall" /><div><h2 tabIndex={-1}>{cost ? `What did ${it.t} cost?` : paid ? `How much was ${it.t}?` : `Change ${it.t}`}</h2><p className="soft">{cost ? 'Without a price it is missing from your budget.' : paid ? `For ${month(m)}. Usually ${money(it.p ?? 0)}.` : kind === 'spend' ? 'Put it right and your numbers follow.' : 'The new price counts right away.'}</p></div><button type="button" className="x" aria-label="Close" onClick={close}><Sym n="x" size={18} /></button></header>
    <div className="ebody">{!cost && !paid && <label>Name<input value={t} maxLength={60} onChange={e => setT(e.target.value)} /></label>}
      <label>{`${kind === 'buy' && !buy?.d ? 'Price, if you know it' : 'Amount'}${currency() ? ` (${currency()})` : ''}`}<input inputMode="numeric" value={p} onChange={e => setP(digits(e.target.value))} /></label>
      {spend && <label>Day<input type="date" value={k} max={today()} onChange={e => setK(e.target.value)} /></label>}
      {spend && at.length > 0 && <label>Where it belongs<select value={trip ?? ''} onChange={e => setTrip(e.target.value || null)}><option value="">Normal month</option>{at.map(x => <option key={x.id} value={x.id}>{tripFace(x.t)} {x.t}</option>)}</select></label>}
      {kind === 'buy' && !buy?.d && <label>Month<select value={bm} onChange={e => setBm(e.target.value)}>{months.map(x => <option key={x} value={x}>{month(x)}</option>)}</select></label>}</div>
    <footer><button className="main" disabled={!ok}><Sym n="save" />{paid && !was ? 'Mark paid' : 'Save'}</button><button type="button" className="quiet" onClick={close}>{cost ? 'Not now' : 'Cancel'}</button></footer></form></dialog>
}
