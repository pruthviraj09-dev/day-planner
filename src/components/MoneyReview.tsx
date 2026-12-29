'use client'
import { useEffect, useRef, useState } from 'react'
import { fmt, today } from '@/lib/time'
import { prefs, setPrefs } from '@/lib/store'
import { monthOf, nextMonth } from '@/lib/buy'
import { bag, brief, money, pic } from '@/lib/money'
import { hasMonth, monthBefore, moneyWaiting, nextReview, review } from '@/lib/review'
import { Me } from './Me'
import { MonthReport } from './Month'
import { Sym } from './Sym'

const COLOR = { Bills: '#2f8fd6', Subscriptions: '#b39af0', 'Buying list': '#ffc22e', 'Daily expenses': '#ff9d6e' }
const name = (m: string) => fmt(m + '-01', { month: 'long', year: 'numeric' }), short = (m: string) => fmt(m + '-01', { month: 'short' })
function Review({ m }: { m: string }) {
  const r = review(m), most = Math.max(1, ...r.kinds.map(x => Math.max(x.p, x.was ?? 0))), high = Math.max(1, ...r.past.map(x => Math.max(x.p, x.budget))), diff = r.before != null ? r.spent - r.before : 0, bad = r.budget > 0 && r.left < 0
  return <div className="report mreview">
    <div className={`verdict ${bad ? 'bad' : ''}`}><Me p={bad ? 'sad' : !r.budget ? 'wink' : r.over ? 'trophy' : 'money'} /><p><b>{!r.budget ? `${money(r.spent)} spent` : bad ? `${money(-r.left)} over budget` : r.over ? `You kept ${money(r.left)}!` : `${money(r.left)} left so far`}</b>
      {r.budget > 0 && `${money(r.spent)} spent of ${money(r.budget)}, that is ${Math.round(r.spent / r.budget * 100)}%. `}{diff ? `${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than in ${fmt(monthBefore(m) + '-01', { month: 'long' })}. ` : ''}{bad ? 'It happens. We look at it once and do better.' : r.budget && r.over ? 'So cool, well done.' : ''}</p></div>
    <p className="tip"><b className="with"><Sym n="tip" size={22} />{r.over ? 'For next month' : 'For the rest of the month'}</b>{r.tip}</p>
    <div className="halves"><div><h3 className="with"><Sym n="money" size={20} />Where it went</h3><ul className="versus">{r.kinds.map(x => <li key={x.k}><span><b>{x.k}</b><b>{money(x.p)}</b></span><i style={{ width: `${x.p / most * 100}%`, background: COLOR[x.k] }} />{x.was != null && <><i className="was" style={{ width: `${x.was / most * 100}%` }} /><small className="soft">{money(x.was)} the month before</small></>}</li>)}</ul></div>
      <div><h3 className="with"><Sym n="coins" size={20} />Biggest ones</h3><ul className="plain">{r.top.map(x => <li key={x.t}><span>{x.bill || x.sub ? pic(x.t, x.sub) : bag(x.t)} {x.t}{x.n > 1 ? `, ${x.n} times` : ''}</span><b>{money(x.p)}</b></li>)}</ul>
        <h3 className="with"><Sym n="list" size={20} />Also in this month</h3><ul className="plain"><li><span>Bills paid late</span><b>{r.late.length ? r.late.join(', ') : 'None'}</b></li><li><span>Bought from your list</span><b>{r.got}</b></li>{r.cut.length > 0 && <li><span>Cancelled: {r.cut.join(', ')}</span><b>{money(r.saved)} a year saved</b></li>}</ul></div></div>
    {r.past.length > 1 && <div><h3 className="with"><Sym n="stats" size={20} />Month by month</h3><div className="mbars" role="img" aria-label={r.past.map(x => `${short(x.m)} ${money(x.p)}`).join(', ')}>{r.past.map(x => <div key={x.m}><small>{brief(x.p)}</small><span><i className={x.budget && x.p > x.budget ? 'miss' : ''} style={{ height: `${x.p / high * 100}%` }} />{x.budget > 0 && <u style={{ bottom: `${x.budget / high * 100}%` }} />}</span><small className="soft">{short(x.m)}</small></div>)}</div><p className="soft small2">The dashed line is your budget.</p></div>}
  </div>
}
/** On Today from the 1st, until it has been read. */
export function MonthReady() {
  const m = moneyWaiting(), [open, setOpen] = useState<string | null>(null), ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (open) { ref.current?.showModal(); ref.current?.scrollTo(0, 0) } }, [open])
  if (open) return <dialog ref={ref} className="wide" onClose={() => { setPrefs({ review: open }); setOpen(null) }} onClick={e => { if (e.target === ref.current) ref.current?.close() }}><h2 className="with"><Sym n="money" size={24} />Your money in {name(open)}</h2><Review m={open} /><h2 className="with gapt"><Sym n="calendar" size={24} />And your days</h2><MonthReport m={open} /><div className="row gapt"><button className="main" onClick={() => ref.current?.close()}>Close</button><span className="soft">It stays in Money and Stats.</span></div></dialog>
  if (!m) return null
  return <section className="strip remind"><Me p="money" className="face tall" /><p><b>Your money review for {fmt(m + '-01', { month: 'long' })} is ready</b><span className="soft">What you spent, what you kept and one thing to try next.</span></p><div className="row"><button className="main" onClick={() => setOpen(m)}><Sym n="money" />See review</button><button className="quiet" onClick={() => setPrefs({ review: m })}>Not now</button></div></section>
}
export function MoneyReviews() {
  const cur = monthOf(today()), last = monthBefore(cur), [m, setM] = useState(hasMonth(last) ? last : cur)
  useEffect(() => { if (m === last && prefs().review !== m && hasMonth(m)) setPrefs({ review: m }) }, [m, last])
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="money" size={24} />{name(m)}{m === cur ? ' so far' : ''}</h2><div className="row"><button className="quiet" aria-label="Month before" disabled={!hasMonth(monthBefore(m))} onClick={() => setM(monthBefore(m))}><Sym n="prev" /></button><button className="quiet" aria-label="Month after" disabled={m >= cur} onClick={() => setM(nextMonth(m))}><Sym n="next" /></button></div></div>
    {hasMonth(m) ? <Review m={m} /> : <p className="soft gapt">Nothing here yet. Pay a bill or note what you spend, and the full review comes on {fmt(nextReview(), { day: 'numeric', month: 'long' })}.</p>}</section>
}
