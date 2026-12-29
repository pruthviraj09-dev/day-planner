'use client'
import { useState } from 'react'
import { add, date, fmt, span, today } from '@/lib/time'
import { blocks, day, habitDone, habits, plan } from '@/lib/store'
import { good } from '@/lib/engine'
import { lastDay, monthOf, nextMonth } from '@/lib/buy'
import { monthBefore } from '@/lib/review'
import { sleepFaults, sleepWeek, taskFaults } from '@/lib/slipped'
import { slips } from '@/lib/track'
import { emoji } from './Icon'
import { Me } from './Me'
import { ComicCard } from './Comic'
import { QuitReport } from './Quit'
import { Sym } from './Sym'

const size = (m: string) => date(lastDay(m)).getDate()
const facts = (m: string) => {
  const ks = Array.from({ length: size(m) }, (_, i) => add(m + '-01', i)).filter(k => k <= today() && k >= plan()!.from), b = ks.map(k => ({ k, b: blocks(k) }))
  return { ks, done: b.reduce((s, x) => s + x.b.filter(o => o.d).length, 0), missed: b.reduce((s, x) => s + x.b.filter(o => o.x).length, 0), good: b.filter(x => good(x.b)).length, focus: ks.reduce((s, k) => s + (day(k).focus ?? []).reduce((a, f) => a + f[1], 0), 0), off: ks.reduce((s, k) => s + slips(k).length, 0),
    kept: habits().map(h => ({ t: h.t, due: ks.filter(k => h.days.includes(date(k).getDay())).length, done: ks.filter(k => habitDone(h.id, k)).length })).filter(h => h.due) }
}
export const hasMonthReport = (m: string) => !!plan() && lastDay(m) >= plan()!.from
/** The whole month: plans, sleep, habits and what to stop. */
export function MonthReport({ m }: { m: string }) {
  const r = facts(m), was = hasMonthReport(monthBefore(m)) ? facts(monthBefore(m)) : null, n = size(m), from = m + '-01', s = sleepWeek(from, n), faults = [...sleepFaults(from, n), ...taskFaults(from, n)], share = r.done + r.missed ? Math.round(r.done / (r.done + r.missed) * 100) : 0, d = was?.done ? r.done - was.done : 0
  return <div className="report"><div className="verdict"><Me p={share >= 60 ? 'trophy' : r.done ? 'gym' : 'wink'} /><p><b>{r.good} good {r.good === 1 ? 'day' : 'days'} out of {r.ks.length}</b>{r.done} things done, {r.missed} missed.{d ? ` ${Math.abs(d)} ${d > 0 ? 'more' : 'fewer'} done than in ${fmt(monthBefore(m) + '-01', { month: 'long' })}.` : ''}</p></div>
    <div className="tiles"><div><b>{share}%</b>of what you marked</div><div><b>{s ? span(s.avg) : '–'}</b>average sleep</div><div><b>{r.focus ? span(r.focus) : '–'}</b>focus time</div><div><b>{r.off}</b>times drifted off</div></div>
    <QuitReport from={from} n={n} />
    {r.kept.length > 0 && <div><h3 className="with"><Sym n="habits" size={20} />Habits</h3><ul className="plain">{r.kept.map(h => <li key={h.t}><span>{emoji(h.t)} {h.t}</span><b>{h.done} of {h.due}</b></li>)}</ul></div>}
    {faults.length > 0 && <div><h3 className="with"><Sym n="miss" size={20} />What did not go so well</h3><ul className="faults">{faults.map(f => <li key={f.t}><span aria-hidden="true">{/sleep|slept/i.test(f.t) ? '😴' : /bed/.test(f.t) ? '🌙' : emoji(f.t)}</span><div><b>{f.t}</b><p>{f.line}</p><p className="soft">{f.tip}</p></div></li>)}</ul></div>}</div>
}
export function Months() {
  const cur = monthOf(today()), [m, setM] = useState(cur)
  return <><section className="panel"><div className="head"><h2 className="with"><Sym n="calendar" size={24} />{fmt(m + '-01', { month: 'long', year: 'numeric' })}{m === cur ? ' so far' : ''}</h2><div className="row"><button className="quiet" aria-label="Month before" disabled={!hasMonthReport(monthBefore(m))} onClick={() => setM(monthBefore(m))}><Sym n="prev" /></button><button className="quiet" aria-label="Month after" disabled={m >= cur} onClick={() => setM(nextMonth(m))}><Sym n="next" /></button></div></div><MonthReport m={m} /></section><ComicCard m={m} /></>
}
