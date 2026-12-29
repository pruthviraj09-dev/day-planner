'use client'
import { useState } from 'react'
import { add, fmt, today } from '@/lib/time'
import { monday } from '@/lib/report'
import { bag, brief, inDays, money, pic } from '@/lib/money'
import { hasMoneyWeek, moneyWeek } from '@/lib/review'
import { Me } from './Me'
import { Sym } from './Sym'

const range = (m: string) => `${fmt(m, { day: 'numeric', month: 'short' })} to ${fmt(add(m, 6), { day: 'numeric', month: 'short' })}`
export function MoneyWeek({ m }: { m: string }) {
  const r = moneyWeek(m), most = Math.max(1, ...r.days.map(d => d.p)), diff = r.before == null ? 0 : r.spent - r.before
  return <div className="report mreview">
    <div className="verdict"><Me p={!r.spent ? 'trophy' : diff > 0 ? 'shocked' : 'money'} /><p><b>{money(r.spent)} {r.over ? 'spent' : 'so far'}</b>{diff ? `${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${r.over ? 'the week before' : 'at this point last week'}. ` : ''}{r.high ? `${fmt(r.high.k, { weekday: 'long' })} was the most expensive day. ` : ''}{r.free ? `Nothing spent on ${r.free} ${r.free === 1 ? 'day' : 'days'}.` : ''}</p></div>
    <div className="mbars" role="img" aria-label={r.days.map(d => `${fmt(d.k, { weekday: 'long' })} ${money(d.p)}`).join(', ')}>{r.days.map(d => <div key={d.k}><small>{d.p ? brief(d.p) : ''}</small><span><i style={{ height: `${d.p / most * 100}%` }} /></span><small className="soft">{fmt(d.k, { weekday: 'short' })}</small></div>)}</div>
    <p className="tip"><b className="with"><Sym n="tip" size={22} />{r.over ? 'For next week' : 'For the rest of the week'}</b>{r.tip}</p>
    <div className="halves"><div><h3 className="with"><Sym n="coins" size={20} />Biggest ones</h3>{r.top.length ? <ul className="plain">{r.top.map(x => <li key={x.t}><span>{x.bill || x.sub ? pic(x.t, x.sub) : bag(x.t)} {x.t}{x.n > 1 ? `, ${x.n} times` : ''}</span><b>{money(x.p)}</b></li>)}</ul> : <p className="soft">Nothing was spent.</p>}</div>
      {r.coming.length > 0 && <div><h3 className="with"><Sym n="bill" size={20} />Coming next</h3><ul className="plain">{r.coming.map(c => <li key={c.b.id + c.m}><span>{pic(c.b.t, c.b.sub)} {c.b.t}, {inDays(c.k)}</span><b>{money(c.p)}</b></li>)}</ul></div>}</div>
  </div>
}
export function MoneyWeeks() {
  const cur = monday(today()), last = add(cur, -7), [m, setM] = useState(hasMoneyWeek(cur) || !hasMoneyWeek(last) ? cur : last)
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="money" size={24} />{m === cur ? 'This week' : range(m)}</h2><div className="row"><button className="quiet" aria-label="Week before" disabled={!hasMoneyWeek(add(m, -7)) && !hasMoneyWeek(add(m, -14))} onClick={() => setM(add(m, -7))}><Sym n="prev" /></button><button className="quiet" aria-label="Week after" disabled={m >= cur} onClick={() => setM(add(m, 7))}><Sym n="next" /></button></div></div>
    <MoneyWeek m={m} /></section>
}
