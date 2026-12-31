'use client'
import { EmptyScene } from './PlannerScenes'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { add, fmt, today } from '@/lib/time'
import { change, cheer, day, patchDay, prefs, setPrefs, setUI, ui } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { lastDay, monthOf, nextMonth } from '@/lib/buy'
import { cooled, shelf } from '@/lib/shelf'
import { landed, splitOf } from '@/lib/payday'
import { openCase } from '@/lib/detective'
import { alerts, holdings } from '@/lib/invest'
import { piggy } from '@/lib/piggy'
import { addBill, allSpends, bag, billReminder, bills, canUnpay, currency, dueDay, dropSpend, earliest, editBill, EVERY, inDays, lastPaid, money, next, perMonth, pic, running, setBudget, settled, spends, stopBill, unpay, unpaid, usualSpends, type Bill, type Charge } from '@/lib/money'
import type { Pose } from '@/lib/me'
import { categories, forecast, safe } from '@/lib/budget'
import { CatHint, CatPick, Forecast, limitNote, Limits, SafeCard } from './Budget'
import { spendBig } from './Splurge'
import { BuyList } from './Buy'
import { PigCard } from './Piggy'
import { ShelfAsk, ShelfCard } from './Shelf'
import { PayAsk, PayCard } from './Payday'
import { FreeCard } from './Free'
import { FundCard } from './Fund'
import { TripCard, TripPick, TripStrip } from './Trips'
import { streak } from '@/lib/free'
import { tripNow, trips } from '@/lib/trips'
import { Fold, useSmall } from './Fold'
import { showEdit } from './Editor'
import { Investments } from './Invest'
import { Detective } from './Detective'
import { Garden, MoneyStory, putAway, River, Road, type Plant } from './MoneyFlow'
import { Hero, Me } from './Me'
import { MoneyYear } from './MoneyYear'
import { MoneyReviews } from './MoneyReview'
import { MoneyWeeks } from './MoneyWeek'
import { useTabSwipe, useTabs } from './hooks'
import { moneyInsights } from '@/lib/money-insights'
import { MoneyInsights } from './MoneyInsights'
import { Sym } from './Sym'

const short = (k: string) => fmt(k, { day: 'numeric', month: 'short' }), digits = (v: string) => v.replace(/\D/g, '').slice(0, 9)
/** Confirm the exact instalment before recording any payment, including early payments. */
const payNow = (c: Charge) => setUI({ fix: { kind: 'bill-pay', id: c.b.id, m: c.m, due: c.k } })
const IDEAS = { bill: ['Rent', 'Electricity', 'Internet', 'Phone', 'Credit card'], sub: ['Netflix', 'Spotify', 'YouTube', 'Cloud storage', 'Gym'] }

type Tab = 'now' | 'spend' | 'bills' | 'invest' | 'learn' | 'reports'
const TABS = [['now', 'Today', 'money'], ['spend', 'Spent', 'coins'], ['bills', 'Coming up', 'calendar'], ['invest', 'Growing', 'habits'], ['learn', 'Insights', 'tip'], ['reports', 'Reports', 'stats']] as const
export function Money() {
  useStore()
  const [tab, setTab] = useState<Tab>('now'), [rep, setRep] = useState<'week' | 'review' | 'year'>('week'), [adding, setAdding] = useState(false), [plant, setPlant] = useState<Plant>(() => holdings().length || !piggy().on ? 'tree' : 'pig')
  useTabs(tab)
  const requestedTab = ui.moneyTab, target = ui.moneyTarget
  useEffect(() => { if (requestedTab && requestedTab !== tab) setTab(requestedTab) }, [requestedTab, tab])
  useEffect(() => {
    if (requestedTab && requestedTab !== tab) return
    if (!requestedTab && !target) return
    const bed = target?.startsWith('trip') ? 'trips' : target?.startsWith('hold-') || target === 'tree' ? 'tree' : null
    if (bed && bed !== plant) return setPlant(bed)
    if (target) {
      const el = document.getElementById(target)
      if (el) { for (let parent = el.parentElement; parent; parent = parent.parentElement) if (parent instanceof HTMLDetailsElement) parent.open = true; if (el instanceof HTMLDetailsElement) el.open = true; if (!el.matches('input,button,a,select')) el.tabIndex = -1; el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }) }
    }
    setUI({ moneyTarget: null, moneyTab: null })
  }, [requestedTab, target, tab, plant])
  const [form, setForm] = useState<{ b?: Bill; sub?: boolean; t?: string } | null>(null), s = safe(), name = fmt(today(), { month: 'long' }), small = useSmall()
  const late = running(false).some(b => next(b)!.k < today()), away = putAway(), plan = splitOf(nextMonth(monthOf(today()))) ?? splitOf(monthOf(today())), ends = tab === 'bills' ? forecast() : null, due = running(false).filter(b => next(b)!.k <= lastDay(monthOf(today()))).length
  const month = !s.budget ? s.spent ? `${money(s.spent)} spent in ${name}.` : 'Set a budget and I will tell you what you can spend each day.' : s.left >= 0 ? `${money(s.left)} left for ${name}.` : `${money(-s.left)} over the budget for ${name}.`
  const [big, soft, line]: [string, string, string] = tab === 'now' ? !s.budget ? ['Your money,', 'sorted.', month] : s.now < 0 ? [money(-s.now), 'over for today.', month] : [money(s.now), 'safe to spend today.', month]
    : tab === 'spend' ? [money(s.other), 'on daily things.', s.budget ? month : 'Everything you noted, and what you still want to buy.']
    : tab === 'bills' ? s.due ? [money(s.due), 'still to pay this month.', `${due} ${due === 1 ? 'bill' : 'bills'} to go.`] : ['All bills', 'taken care of.', `Subscriptions cost you ${money(perMonth(running(true)))} a month.`]
    : tab === 'invest' ? away ? [money(away), 'put away.', 'Your piggy bank, emergency fund and investments together.'] : ['Plant your', 'first seed.', 'A little for later, in whichever bed you like.'] : tab === 'learn' ? ['Your money,', 'in short.', 'The story so far, and what stands out.'] : ['Every number,', 'by date.', 'By week, by month and for the whole year.']
  const [p, say]: [Pose, string] = ui.cheer ? [ui.face, ui.cheer] : tab === 'invest' ? ['plant', 'Small amounts, planted often. This is your garden.'] : tab === 'learn' ? ['detective', 'I went looking for clues. Tap a card to hear more.'] : tab === 'reports' ? rep === 'week' ? ['coffee', 'One week, one coffee, one look at the money.'] : rep === 'review' ? ['study', 'I went through every receipt. Here is the short version.'] : ['plan', 'The whole year at a glance. Tap any day.']
    : late ? ['shocked', 'Something is late. Let us pay it first.'] : tab === 'bills' ? ['happy', 'I will remind you before each one is due.'] : !s.budget ? ['money', 'Set a budget and I will watch it for you.'] : s.left < 0 ? ['sad', 'A bit too much this month. Can something wait?'] : s.left > s.budget * .3 ? ['laughing', `Looking good. You planned well.`] : ['money', `Careful now: ${money(s.share)} a day from here.`]
  const cooling = shelf().length, limits = categories().filter(r => r.limit).length
  const go = (t: Tab) => { setTab(t); scrollTo({ top: 0 }) }, swipe = useTabSwipe(TABS.map(x => x[0]), tab, go)
  if (prefs().privateMoney) return <div className="w page"><section className="panel"><h1>Money is hidden</h1><p>Privacy mode hides your financial dashboard and amounts.</p><button className="main gapt" onClick={() => setPrefs({ privateMoney: false })}>Reveal financial information</button></section></div>
  const briefing = tab === 'now' || tab === 'learn' ? moneyInsights(s) : null
  const companion = ui.cheer || (!late && tab === 'now' && briefing?.guidance[0]?.summary) || say
  return <div className="w page cash" {...swipe}><Hero p={p} say={companion}><h1>{big} <em>{soft}</em></h1><p className="soft">{line}</p>
    <div className="tabs" role="group" aria-label="Choose what to see">{TABS.map(([id, n, sym]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}><Sym n={sym} />{n}</button>)}</div></Hero>
    {tab === 'now' && <div className="moneycols"><div><TripStrip see={() => setUI({ moneyTab: 'invest', moneyTarget: 'trips' })} /><SafeCard /><Attention go={go} /></div>
      {!small && <div><section className="panel buy"><h2 className="with"><Sym n="add" size={24} />Quick add</h2><SpendForm k={today()} /></section></div>}</div>}
    {tab === 'spend' && <div className="moneycols"><div><Budget s={s} name={name} /></div><div><Spent form={!small} /><Fold always n="list" t="Category limits" line={limits ? `${limits} set` : 'Set up'}><Limits /></Fold><Fold always n="habits" t="Days without spending" line={`${streak()} in a row`}><FreeCard /></Fold></div></div>}
    {tab === 'bills' && <><Road pay={payNow} edit={b => setForm({ b, sub: b.sub })} /><div className="moneycols"><div><Bills open={setForm} /><Fold always id="subs" n="repeat" t="Subscriptions" line={running(true).length ? `${money(perMonth(running(true)))} a month` : 'Set up'}><Subs open={setForm} /></Fold></div>
      <div><BuyList m={monthOf(today())} />{cooling > 0 && <Fold always n="timer" t="Cooling off" line={`${cooling} waiting`}><ShelfCard /></Fold>}<Fold always n="coins" t="Payday plan" line={plan ? money(plan.salary) : 'Set up'}><PayCard /></Fold><Fold always n="race" t="Where this month ends" line={ends ? money(ends.total) : 'Not enough notes yet'}><Forecast /></Fold></div></div></>}
    {tab === 'invest' && <><Garden at={plant} set={setPlant} /><div className="plantcard" key={plant}>{plant === 'pig' ? <PigCard /> : plant === 'fund' ? <FundCard /> : plant === 'trips' ? <TripCard /> : <Investments />}</div></>}
    {tab === 'learn' && briefing && <><MoneyStory /><MoneyInsights {...briefing} /></>}
    {tab === 'reports' && <><div className="row lens which" role="group" aria-label="Which report">{([['week', 'Weekly'], ['review', 'Monthly'], ['year', 'Whole year']] as const).map(([id, n]) => <button key={id} aria-pressed={rep === id} onClick={() => setRep(id)}>{n}</button>)}</div>{rep === 'week' ? <MoneyWeeks /> : rep === 'review' ? <MoneyReviews /> : <MoneyYear />}</>}
    {small && (tab === 'now' || tab === 'spend') && <button className="main addfix" onClick={() => setAdding(true)}><Sym n="add" />Add expense</button>}
    {adding && <AddSheet close={() => setAdding(false)} />}
    {form && <BillForm {...form} close={() => setForm(null)} />}
  </div>
}
function AddSheet({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null); useEffect(() => showEdit(ref.current), [])
  return <dialog ref={ref} className="edit addsheet" aria-label="Add an expense" onClose={close} onClick={e => { if (e.target === ref.current) close() }}><header><div><h2 tabIndex={-1}>What did you spend?</h2></div><button className="x" aria-label="Close" onClick={close}><Sym n="x" size={18} /></button></header><div className="ebody buy"><SpendForm k={today()} done={close} /></div></dialog>
}
/** The one thing that needs you most, or the good news that nothing does. */
function Attention({ go }: { go: (t: Tab) => void }) {
  const k = today(), late = running(false).filter(b => next(b)!.k <= add(k, 2) && !b.auto)[0], c = late && next(late)!, a = alerts()[0], b = openCase()
  const strip = (face: Pose, t: string, l: string, to: React.ReactNode) => <section className="strip"><Me p={face} className="face tall" /><p><b>{t}</b><span className="soft">{l}</span></p><div className="row">{to}</div></section>
  if (c && (c.k < k || !cooled().length)) return strip(c.k < k ? 'umbrella' : 'money', c.k < k ? `${late.t} is late` : `${late.t} is due ${inDays(c.k)}`, money(c.p), <><button className="main" onClick={() => payNow(c)}>{c.k > k ? 'Pay early' : 'Mark paid'}</button><button className="quiet" onClick={() => go('bills')}>See bills</button></>)
  if (landed() && !day(k).payLater) return <PayAsk />
  if (cooled().length) return <ShelfAsk />
  if (a) return strip(a.face, a.t, a.line, <button className="quiet" onClick={() => setUI({ moneyTab: 'invest', moneyTarget: 'hold-' + a.h.id })}>Open investments</button>)
  if (b) return strip('detective', `Did you use ${b.t} lately?`, `It costs ${money(b.p)} and renews soon.`, <button className="quiet" onClick={() => setUI({ moneyTab: 'bills', moneyTarget: 'subs' })}>Open the case</button>)
  return strip('calm', 'All quiet', 'Nothing about your money needs you today.', null)
}
function Budget({ s, name }: { s: ReturnType<typeof safe>; name: string }) {
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="money" size={24} />Budget for {name}</h2></div>
      <div className="budget"><label>For the whole month<input id="month-budget" inputMode="numeric" value={s.budget || ''} placeholder="40000" onChange={e => setBudget(+digits(e.target.value))} /></label>
        <label>Currency<select value={currency()} onChange={e => setPrefs({ cur: e.target.value })}>{['', '₹', '$', '€', '£', '¥'].map(c => <option key={c} value={c}>{c || 'None'}</option>)}</select></label></div>
      <River /></section>
}
type Open = { open: (f: { b?: Bill; sub?: boolean; t?: string }) => void }
const Ideas = ({ sub, open }: Open & { sub?: boolean }) => <div className="row ideas">{IDEAS[sub ? 'sub' : 'bill'].map(t => <button key={t} className="quiet" onClick={() => open({ sub, t })}>{pic(t, sub)} {t}</button>)}</div>

function Bills({ open }: Open) {
  const l = running(false)
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="bill" size={24} />Bills</h2><button className="quiet" onClick={() => open({})}><Sym n="add" />Add a bill</button></div>
    {l.length ? <ul className="bills">{l.map(b => { const c = next(b)!, old = c.k < today(), last = lastPaid(b), n = unpaid(b, today()).length
      return <li key={b.id} id={'bill-'+b.id}><button className="name" onClick={() => open({ b })} aria-label={`Change ${b.t}`}><i aria-hidden="true">{pic(b.t)}</i><span><b>{b.t}</b><span className={old ? 'hot' : 'soft'}>{old ? 'Was due' : b.auto ? 'Paid by itself' : 'Due'} {short(c.k)}, {inDays(c.k)}{n > 1 ? `, ${n} not paid` : ''}</span></span></button><strong>{money(b.p)}</strong>{!b.auto && <button className={c.m <= monthOf(today()) ? 'main' : 'quiet'} onClick={() => payNow(c)}>{c.k > today() ? 'Pay early' : 'Mark paid'}</button>}{last && monthOf(last.d) === monthOf(today()) && <button className="tell paidnote" aria-label={`Paid ${money(last.p)} for ${b.t} on ${short(last.d)}. Change the amount`} onClick={() => setUI({ fix: { kind: 'bill', id: b.id, m: last.m } })}>Paid {money(last.p)} on {short(last.d)} · due {fmt(last.k ?? dueDay(b, last.m), { day: 'numeric', month: 'short', year: 'numeric' })} <Sym n="edit" size={14} /></button>}</li> })}</ul>
      : <><p className="soft">Rent, electricity, internet. I will remind you before each one is due.</p><Ideas open={open} /></>}<PaymentHistory /></section>
}
/** Keep every instalment accessible even after the next due date advances or the bill stops. */
function PaymentHistory() {
  const groups = bills().map(bill => ({
    bill,
    payments: settled(bill).sort((a, b) => b.d.localeCompare(a.d) || b.m.localeCompare(a.m))
  })).filter(group => group.payments.length).sort((a, b) => b.payments[0].d.localeCompare(a.payments[0].d))
  if (!groups.length) return null
  const fullDate = (k: string) => fmt(k, { day: 'numeric', month: 'short', year: 'numeric' })
  return <details className="gapt paymenthistory">
    <summary>Payment history</summary>
    <p className="soft small">Review recorded payments and undo any that were added by mistake.</p>
    <div className="stack">{groups.map(({ bill, payments }) => <details key={bill.id}>
      <summary>{bill.t} · {payments.length} {payments.length === 1 ? 'payment' : 'payments'}</summary>
      <div className="stack">{payments.map(payment => {
        const due = payment.k ?? dueDay(bill, payment.m)
        return <div key={payment.m} className="paymententry">
          <b>{money(payment.p)} · Due {fullDate(due)}</b>
          <p className="soft">Paid {fullDate(payment.d)}</p>
          <div className="row">
            <button type="button" className="quiet" onClick={() => setUI({ fix: { kind: 'bill', id: bill.id, m: payment.m } })}>Edit amount</button>
            {canUnpay(bill, payment.m) && <button type="button" className="quiet" onClick={() => {
              if (confirm(`Undo the ${money(payment.p)} payment for ${bill.t} due ${fullDate(due)}? This removes the recorded payment from your budget.`)) {
                const current = bills().find(b => b.id === bill.id)
                if (current && canUnpay(current, payment.m)) change(() => unpay(bill.id, payment.m), 'Payment undone.')
              }
            }}>Undo payment</button>}
          </div>
        </div>
      })}</div>
    </details>)}</div>
  </details>
}
function Subs({ open }: Open) {
  const l = running(true), m = perMonth(l), top = [...l].sort((a, b) => perMonth([b]) - perMonth([a]))[0]
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="repeat" size={24} />Subscriptions</h2><button className="quiet" onClick={() => open({ sub: true })}><Sym n="add" />Add one</button></div>
    <Detective />
    {l.length ? <><ul className="subs">{l.map(b => { const c = next(b)!; return <li key={b.id} id={'bill-'+b.id}><button onClick={() => open({ b })} aria-label={`Change ${b.t}`}><i aria-hidden="true">{pic(b.t, true)}</i><b>{b.t}</b><strong>{money(b.p)}</strong><span className="soft">{b.every === 1 ? 'a month' : EVERY.find(e => e[0] === b.every)![1].toLowerCase()}</span><span className="soft">Renews {inDays(c.k).startsWith('in ') && +inDays(c.k).split(' ')[1] > 6 ? short(c.k) : inDays(c.k)}</span></button></li> })}</ul>
      <p className="peryear">That is <b>{money(m * 12)}</b> a year.{l.length > 1 ? ` ${top.t} costs the most.` : ''}</p></>
      : <><p className="soft">Small amounts add up. See what they cost you in a year, and hear from me before they renew.</p><Ideas sub open={open} /></>}</section>
}
function Spent({ form }: { form: boolean }) {
  const l = spends().filter(x => monthOf(x.k) === monthOf(today())).reverse(), [more, setMore] = useState(false)
  return <section className="panel buy"><div className="head"><h2 className="with"><Sym n="coins" size={24} />Daily expenses</h2>{l.length > 0 && <span className="soft">{money(l.reduce((s, x) => s + x.p, 0))}</span>}</div>
    {!l.length && <EmptyScene pose="money">Lunch out, a taxi, a coffee. Note it when it happens.</EmptyScene>}
    {form && <SpendForm k={today()} />}
    {l.length > 0 && <ul>{l.slice(0, more ? 200 : 5).map(x => <li key={x.id}><button className="out asname" aria-label={`Change ${x.t}, ${money(x.p)}`} onClick={() => setUI({ fix: { kind: 'spend', id: x.id } })}><b>{bag(x.t)} {x.t}</b><span className="soft">{short(x.k)}</span></button><CatPick t={x.t} /><strong>{money(x.p)}</strong><button className="x" aria-label={`Remove ${x.t}`} title="Remove" onClick={() => change(() => dropSpend(x.id), 'Removed.')}><Sym n="x" size={18} /></button></li>)}</ul>}
    {l.length > 5 && <button className="quiet gapt" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show all ${l.length}`}</button>}
    </section>
}
/** One line for one thing you paid for. Above it, the usual ones: one tap adds it when the price is known, or else fills in the name. */
export function SpendForm({ k: day0, done }: { k: string; done?: () => void }) {
  const [when, setWhen] = useState(day0), k = when || day0, yes = add(day0, -1), [t, setT] = useState(''), [p, setP] = useState(''), amount = useRef<HTMLInputElement>(null), usual = usualSpends(), /* until you choose, it follows the trip that is on, also one started while this form was open */ [trip, setTrip] = useState<string | null | undefined>(), on = trip === undefined ? tripNow(k) : trips().find(x => x.id === trip && !x.done)
  const note = (n: string, p: number) => { done?.(); change(() => spendBig(n, p, k, on?.id ?? null), `${n}, ${money(p)}, noted${k === day0 ? '' : ` for ${short(k)}`}${on ? ` in ${on.t}` : ''}.${on || monthOf(k) !== monthOf(today()) ? '' : limitNote(n, p)}`); setWhen(day0) }
  const save = (e: React.FormEvent) => { e.preventDefault(); if (!+p) return amount.current?.focus(); note(t.trim() || 'Something', +p); setT(''); setP('') }
  return <><TripPick at={on?.id ?? null} set={setTrip} /><div className="row lens whenday" role="group" aria-label="Which day"><button type="button" aria-pressed={k === day0} onClick={() => setWhen(day0)}>{day0 === today() ? 'Today' : short(day0)}</button><button type="button" aria-pressed={k === yes} onClick={() => setWhen(yes)}>{day0 === today() ? 'Yesterday' : short(yes)}</button><input type="date" aria-label="Another day" value={k} max={today()} onChange={e => { if (e.target.value && e.target.value <= today()) setWhen(e.target.value) }} /></div><div className="row ideas usual">{usual.map(({ t: x, p: c }) => c ? <button key={x} type="button" className="quiet" aria-label={`Add ${x}, ${money(c)}`} onClick={() => note(x, c)}><span>{bag(x)} {x}</span><b>{money(c)}</b></button>
    : <button key={x} type="button" className="quiet" aria-pressed={t === x} onClick={() => { setT(x); amount.current?.focus() }}><span>{bag(x)} {x}</span></button>)}</div>
    {usual.some(x => x.p) && <p className="soft usualtip">Tap one with a price to add it. Paid something else? Type it below.</p>}
    <form className="spendform" onSubmit={save}><input aria-label="What you spent money on" value={t} maxLength={40} placeholder="Lunch" onChange={e => setT(e.target.value)} /><input ref={amount} aria-label="How much" value={p} inputMode="numeric" placeholder="Amount" onChange={e => setP(digits(e.target.value))} /><button className="main"><Sym n="add" />Add</button></form>{!on && <CatHint t={t} p={+p} />}</>
}
/** In the evening on Today: a last look at the day's money. */
export function EveningSpend({ k }: { k: string }) {
  const l = allSpends().filter(x => x.k === k), none = !!day(k).noSpend && !l.length, s = safe(), sum = l.reduce((n, x) => n + x.p, 0)
  return <section className="card buy"><div className="head"><h2 className="with"><Sym n="coins" size={24} />What did you spend today?</h2>{l.length > 0 && <span className="soft">{money(sum)}</span>}</div>
    {none ? <div className="nospend"><Me p="holiday" /><p><b>A day without spending. So cool.</b><button className="tell" onClick={() => patchDay(k, { noSpend: false })}>I forgot something</button></p></div> : <>
      {l.length > 0 && <ul>{l.map(x => <li key={x.id}><button className="out asname" aria-label={`Change ${x.t}, ${money(x.p)}`} onClick={() => setUI({ fix: { kind: 'spend', id: x.id } })}><b>{bag(x.t)} {x.t}</b></button><strong>{money(x.p)}</strong><button className="x" aria-label={`Remove ${x.t}`} title="Remove" onClick={() => change(() => dropSpend(x.id), 'Removed.')}><Sym n="x" size={18} /></button></li>)}</ul>}
      {!l.length && <EmptyScene pose="money">No expenses logged today.</EmptyScene>}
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
  return <section className="strip remind"><Me p={old ? 'umbrella' : 'money'} className="face tall" /><p><b>{l.length ? old ? `${c.b.t} was due ${inDays(c.k)}` : `Pay ${c.b.t} ${inDays(c.k)}` : `${c.b.t} renews ${inDays(c.k)}`}: {money(c.p)}</b>
    <span className="soft">{rest.length ? `Also ${rest.slice(0, 3).join(', ')}${rest.length > 3 ? ` and ${rest.length - 3} more` : ''}. ${l.length > 1 ? `${money(sum)} to pay in total${late > 1 ? `, ${late} are late` : ''}.` : ''}` : l.length ? 'Better done now than remembered later.' : 'Still using it? You can cancel before then.'}</span></p>
    <div className="row">{l.length > 0 && <button className="main" onClick={() => payNow(c)}><Sym n="done" />Paid it</button>}<Link className="btn quiet" href="/money"><Sym n="money" />Open Money</Link><button className="quiet" onClick={() => patchDay(today(), { billSeen: true })}>Ask tomorrow</button></div></section>
}
