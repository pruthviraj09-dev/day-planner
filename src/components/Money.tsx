'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { fmt, today } from '@/lib/time'
import { change, cheer, day, patchDay, setPrefs, useStore } from '@/lib/store'
import { monthOf } from '@/lib/buy'
import { addBill, bag, billReminder, currency, dropSpend, earliest, editBill, EVERY, inDays, lastPaid, money, next, pay, perMonth, pic, running, setBudget, spends, stopBill, unpaid, usualSpends, type Bill, type Charge } from '@/lib/money'
import type { Pose } from '@/lib/me'
import { safe } from '@/lib/budget'
import { CatHint, CatPick, Forecast, limitNote, Limits, SafeCard } from './Budget'
import { spendBig } from './Splurge'
import { BuyList } from './Buy'
import { PigCard } from './Piggy'
import { Hero, Me } from './Me'
import { MoneyYear } from './MoneyYear'
import { MoneyReviews } from './MoneyReview'
import { MoneyWeeks } from './MoneyWeek'
import { useTabs } from './hooks'
import { Sym } from './Sym'

const short = (k: string) => fmt(k, { day: 'numeric', month: 'short' }), digits = (v: string) => v.replace(/\D/g, '').slice(0, 9)
const payNow = (c: Charge) => { change(() => pay(c), `${c.b.t} for ${fmt(c.k, { month: 'long' })} is paid.`); cheer(`${c.b.t}, paid. One less thing to think about. 💸`, 'money') }
const IDEAS = { bill: ['Rent', 'Electricity', 'Internet', 'Phone', 'Credit card'], sub: ['Netflix', 'Spotify', 'YouTube', 'Cloud storage', 'Gym'] }

export function Money() {
  useStore()
  const [tab, setTab] = useState<'now' | 'week' | 'review' | 'year'>('now')
  useTabs(tab)
  const [form, setForm] = useState<{ b?: Bill; sub?: boolean; t?: string } | null>(null), s = safe(), name = fmt(today(), { month: 'long' }), late = running(false).some(b => next(b)!.k < today())
  const [big, small] = !s.budget ? s.spent ? [money(s.spent), `spent in ${name}.`] : ['Your money,', 'sorted.'] : s.left >= 0 ? [money(s.left), `left for ${name}.`] : [money(-s.left), 'over budget.']
  const [p, say]: [Pose, string] = tab === 'week' ? ['coffee', 'One week, one coffee, one look at the money.'] : tab === 'review' ? ['study', 'I went through every receipt. Here is the short version.'] : tab === 'year' ? ['plan', 'The whole year at a glance. Tap any day.'] : late ? ['shocked', 'Something is late. Let us pay it first.'] : !s.budget ? ['money', 'Set a budget and I will watch it for you.'] : s.left < 0 ? ['sad', 'A bit too much this month. Can something wait?'] : s.left > s.budget * .3 ? ['laughing', `Looking good. You planned well.`] : ['money', `Careful now: ${money(s.share)} a day from here.`]
  const parts = ([['Bills', s.bill, '#2f8fd6'], ['Subscriptions', s.subs, '#b39af0'], ['Buying list', s.shop, '#ffc22e'], ['Daily expenses', s.other, '#ff9d6e'], ['Still to come', s.due + s.wish, '']] as const).filter(x => x[1] > 0), all = Math.max(s.budget, s.spent + s.due + s.wish) || 1
  return <div className="w page cash"><Hero p={p} say={say}><h1>{big} <em>{small}</em></h1><p className="soft">Bills, subscriptions and your buying list, counted together.</p>
    <div className="tabs" role="group" aria-label="Choose what to see">{([['now', 'This month', 'money'], ['week', 'Weekly report', 'coins'], ['review', 'Monthly review', 'list'], ['year', 'Whole year', 'calendar']] as const).map(([id, n, sym]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}><Sym n={sym} />{n}</button>)}</div></Hero>
    {tab === 'week' ? <MoneyWeeks /> : tab === 'review' ? <MoneyReviews /> : tab === 'year' ? <MoneyYear /> : <>
    <div className="tiles"><div><b>{money(s.spent)}</b>spent so far</div><div><b>{money(s.due)}</b>bills still to come</div><div><b>{money(s.wish)}</b>on your buying list</div><div><b>{money(perMonth(running(true)))}</b>subscriptions a month</div></div>
    <section className="panel"><div className="head"><h2 className="with"><Sym n="money" size={24} />Budget for {name}</h2></div>
      <div className="budget"><label>For the whole month<input id="month-budget" inputMode="numeric" value={s.budget || ''} placeholder="40000" onChange={e => setBudget(+digits(e.target.value))} /></label>
        <label>Currency<select value={currency()} onChange={e => setPrefs({ cur: e.target.value })}>{['', '₹', '$', '€', '£', '¥'].map(c => <option key={c} value={c}>{c || 'None'}</option>)}</select></label></div>
      <div className="stackbar" role="img" aria-label={parts.map(([n, v]) => `${n} ${money(v)}`).join(', ') || 'Nothing spent yet'}>{parts.map(([n, v, c]) => <i key={n} className={c ? '' : 'come'} style={{ width: `${v / all * 100}%`, background: c || undefined }} />)}</div>
      {parts.length ? <ul className="keys">{parts.map(([n, v, c]) => <li key={n}><i className={c ? '' : 'come'} style={{ background: c || undefined }} />{n}<b>{money(v)}</b></li>)}</ul> : <p className="soft">Pay a bill or note something you spent and it shows up here.</p>}</section>
    <div className="cols even"><SafeCard /><Forecast /></div>
    <PigCard />
    <Limits />
    <Spent />
    <div className="cols even"><Bills open={setForm} /><Subs open={setForm} /></div>
    <BuyList m={monthOf(today())} /></>}
    {form && <BillForm {...form} close={() => setForm(null)} />}
  </div>
}
type Open = { open: (f: { b?: Bill; sub?: boolean; t?: string }) => void }
const Ideas = ({ sub, open }: Open & { sub?: boolean }) => <div className="row ideas">{IDEAS[sub ? 'sub' : 'bill'].map(t => <button key={t} className="quiet" onClick={() => open({ sub, t })}>{pic(t, sub)} {t}</button>)}</div>

function Bills({ open }: Open) {
  const l = running(false)
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="bill" size={24} />Bills</h2><button className="quiet" onClick={() => open({})}><Sym n="add" />Add a bill</button></div>
    {l.length ? <ul className="bills">{l.map(b => { const c = next(b)!, old = c.k < today(), last = lastPaid(b), n = unpaid(b, today()).length
      return <li key={b.id}><button className="name" onClick={() => open({ b })} aria-label={`Change ${b.t}`}><i aria-hidden="true">{pic(b.t)}</i><span><b>{b.t}</b><span className={old ? 'hot' : 'soft'}>{old ? 'Was due' : b.auto ? 'Paid by itself' : 'Due'} {short(c.k)}, {inDays(c.k)}{n > 1 ? `, ${n} not paid` : ''}</span>{last && monthOf(last.d) === monthOf(today()) && <span className="soft paid">Paid on {short(last.d)}</span>}</span></button><strong>{money(b.p)}</strong>{!b.auto && <button className={c.m <= monthOf(today()) ? 'main' : 'quiet'} onClick={() => payNow(c)}>Mark paid</button>}</li> })}</ul>
      : <><p className="soft">Rent, electricity, internet. I will remind you before each one is due.</p><Ideas open={open} /></>}</section>
}
function Subs({ open }: Open) {
  const l = running(true), m = perMonth(l), top = [...l].sort((a, b) => perMonth([b]) - perMonth([a]))[0]
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="repeat" size={24} />Subscriptions</h2><button className="quiet" onClick={() => open({ sub: true })}><Sym n="add" />Add one</button></div>
    {l.length ? <><ul className="subs">{l.map(b => { const c = next(b)!; return <li key={b.id}><button onClick={() => open({ b })} aria-label={`Change ${b.t}`}><i aria-hidden="true">{pic(b.t, true)}</i><b>{b.t}</b><strong>{money(b.p)}</strong><span className="soft">{b.every === 1 ? 'a month' : EVERY.find(e => e[0] === b.every)![1].toLowerCase()}</span><span className="soft">Renews {inDays(c.k).startsWith('in ') && +inDays(c.k).split(' ')[1] > 6 ? short(c.k) : inDays(c.k)}</span></button></li> })}</ul>
      <p className="peryear">That is <b>{money(m * 12)}</b> a year.{l.length > 1 ? ` ${top.t} costs the most.` : ''}</p></>
      : <><p className="soft">Small amounts add up. See what they cost you in a year, and hear from me before they renew.</p><Ideas sub open={open} /></>}</section>
}
function Spent() {
  const l = spends().filter(x => monthOf(x.k) === monthOf(today())).reverse(), [more, setMore] = useState(false)
  return <section className="panel buy"><div className="head"><h2 className="with"><Sym n="coins" size={24} />Daily expenses</h2>{l.length > 0 && <span className="soft">{money(l.reduce((s, x) => s + x.p, 0))}</span>}</div>
    {!l.length && <p className="soft">Lunch out, a taxi, a coffee. Note it when it happens.</p>}
    {l.length > 0 && <ul>{l.slice(0, more ? 200 : 5).map(x => <li key={x.id}><p className="out"><b>{bag(x.t)} {x.t}</b><span className="soft">{short(x.k)}</span></p><CatPick t={x.t} /><strong>{money(x.p)}</strong><button className="x" aria-label={`Remove ${x.t}`} title="Remove" onClick={() => change(() => dropSpend(x.id), 'Removed.')}><Sym n="x" size={18} /></button></li>)}</ul>}
    {l.length > 5 && <button className="quiet gapt" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show all ${l.length}`}</button>}
    <SpendForm k={today()} /></section>
}
/** One line for one thing you paid for. Above it, the usual ones: one tap adds it when the price is known, or else fills in the name. */
export function SpendForm({ k }: { k: string }) {
  const [t, setT] = useState(''), [p, setP] = useState(''), amount = useRef<HTMLInputElement>(null), usual = usualSpends()
  const note = (n: string, p: number) => change(() => spendBig(n, p, k), `${n}, ${money(p)}, noted.${limitNote(n, p)}`)
  const add = (e: React.FormEvent) => { e.preventDefault(); if (!+p) return amount.current?.focus(); note(t.trim() || 'Something', +p); setT(''); setP('') }
  return <><div className="row ideas usual">{usual.map(({ t: x, p: c }) => c ? <button key={x} type="button" className="quiet" aria-label={`Add ${x}, ${money(c)}`} onClick={() => note(x, c)}><span>{bag(x)} {x}</span><b>{money(c)}</b></button>
    : <button key={x} type="button" className="quiet" aria-pressed={t === x} onClick={() => { setT(x); amount.current?.focus() }}><span>{bag(x)} {x}</span></button>)}</div>
    {usual.some(x => x.p) && <p className="soft usualtip">Tap one with a price to add it. Paid something else? Type it below.</p>}
    <form className="spendform" onSubmit={add}><input aria-label="What you spent money on" value={t} maxLength={40} placeholder="Lunch" onChange={e => setT(e.target.value)} /><input ref={amount} aria-label="How much" value={p} inputMode="numeric" placeholder="Amount" onChange={e => setP(digits(e.target.value))} /><button className="main"><Sym n="add" />Add</button></form><CatHint t={t} p={+p} /></>
}
/** In the evening on Today: a last look at the day's money. */
export function EveningSpend({ k }: { k: string }) {
  const l = spends().filter(x => x.k === k), none = !!day(k).noSpend && !l.length, s = safe(), sum = l.reduce((n, x) => n + x.p, 0)
  return <section className="card buy"><div className="head"><h2 className="with"><Sym n="coins" size={24} />What did you spend today?</h2>{l.length > 0 && <span className="soft">{money(sum)}</span>}</div>
    {none ? <div className="nospend"><Me p="holiday" /><p><b>A day without spending. So cool.</b><button className="tell" onClick={() => patchDay(k, { noSpend: false })}>I forgot something</button></p></div> : <>
      {l.length > 0 && <ul>{l.map(x => <li key={x.id}><p className="out"><b>{bag(x.t)} {x.t}</b></p><strong>{money(x.p)}</strong><button className="x" aria-label={`Remove ${x.t}`} title="Remove" onClick={() => change(() => dropSpend(x.id), 'Removed.')}><Sym n="x" size={18} /></button></li>)}</ul>}
      <SpendForm k={k} />{!l.length && <button className="quiet gapt" onClick={() => { patchDay(k, { noSpend: true }); cheer('Nothing spent today. Your piggy bank is smiling. 🐷', 'money') }}>Nothing today</button>}</>}
    {s.budget > 0 && <p className="soft">{s.left >= 0 ? `${money(s.left)} left this month${s.later != null ? `, about ${money(s.later)} a day from tomorrow` : ''}.` : `${money(-s.left)} over this month’s budget.`}</p>}</section>
}
function BillForm({ b, sub = b?.sub, t: first = '', close }: { b?: Bill; sub?: boolean; t?: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [t, setT] = useState(b?.t ?? first), [p, setP] = useState(b ? String(b.p) : ''), [k, setK] = useState(b ? next(b)?.k ?? today() : today()), [every, setEvery] = useState(b?.every ?? 1), [auto, setAuto] = useState(b ? !!b.auto : !!sub), [err, setErr] = useState('')
  useEffect(() => { ref.current?.showModal() }, [])
  const low = b && k < earliest() ? k : earliest()
  const save = (e: React.FormEvent) => {
    e.preventDefault(); if (!t.trim()) return setErr('Give it a name.'); if (!+p) return setErr('How much is it?'); if (!k || k < low) return setErr('Choose a date from this month on.')
    const f = { t, p: +p, k, every, auto, sub }; change(() => b ? editBill(b.id, f) : addBill(f), b ? `${t.trim()} updated.` : `${t.trim()} added. I will remind you.`); close()
  }
  return <dialog ref={ref} onClose={close} onClick={e => { if (e.target === ref.current) close() }}><form onSubmit={save}>
    <h2>{pic(t, sub)} {b ? b.t : sub ? 'New subscription' : 'New bill'}</h2>
    <label>Name<input value={t} maxLength={40} autoFocus={!first && !b} placeholder={sub ? 'Netflix' : 'Rent'} onChange={e => setT(e.target.value)} /></label>
    <div className="pair"><label>{`Amount${currency() ? ` (${currency()})` : ''}`}<input value={p} inputMode="numeric" autoFocus={!!first} onChange={e => setP(digits(e.target.value))} /></label><label>{sub ? 'Next renewal' : 'Next due'}<input type="date" value={k} min={low} onChange={e => setK(e.target.value)} /></label></div>
    <label>How often<select value={every} onChange={e => setEvery(+e.target.value)}>{EVERY.filter(e => !sub || e[0]).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
    <label className="check"><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /><span>It is paid by itself<span className="soft">I count it on its day and you do not have to mark it.</span></span></label>
    {err && <p className="hot" role="alert">{err}</p>}
    <div className="row"><button className="main"><Sym n="save" />Save</button>{b && <button type="button" className="quiet" onClick={() => { change(() => stopBill(b.id), `${b.t} stopped. What you already paid stays counted.`); if (b.sub) cheer(`${money(perMonth([b]) * 12)} a year saved. 🎉`, 'money'); close() }}><Sym n="bin" />{sub ? 'I cancelled it' : 'Stop this bill'}</button>}<button type="button" className="quiet" onClick={close}>Close</button></div>
  </form></dialog>
}
/** On Today: what has to be paid soon, and which subscriptions are about to renew. */
export function BillReminder() {
  const r = billReminder(); if (!r) return null
  const { pay: l, renew } = r, c = l[0] ?? renew[0], old = c.k < today(), late = l.filter(x => x.k < today()).length, sum = l.reduce((s, x) => s + x.p, 0)
  const rest = [...l.slice(1).map(x => `${x.b.t} ${inDays(x.k)}`), ...renew.filter(x => x !== c).map(x => `${x.b.t} renews ${inDays(x.k)}`)]
  return <section className="strip remind"><Me p={old ? 'shocked' : 'money'} className="face tall" /><p><b>{l.length ? old ? `${c.b.t} was due ${inDays(c.k)}` : `Pay ${c.b.t} ${inDays(c.k)}` : `${c.b.t} renews ${inDays(c.k)}`}: {money(c.p)}</b>
    <span className="soft">{rest.length ? `Also ${rest.slice(0, 3).join(', ')}${rest.length > 3 ? ` and ${rest.length - 3} more` : ''}. ${l.length > 1 ? `${money(sum)} to pay in total${late > 1 ? `, ${late} are late` : ''}.` : ''}` : l.length ? 'Better done now than remembered later.' : 'Still using it? You can cancel before then.'}</span></p>
    <div className="row">{l.length > 0 && <button className="main" onClick={() => payNow(c)}><Sym n="done" />Paid it</button>}<Link className="btn quiet" href="/money"><Sym n="money" />Open Money</Link><button className="quiet" onClick={() => patchDay(today(), { billSeen: true })}>Ask tomorrow</button></div></section>
}
