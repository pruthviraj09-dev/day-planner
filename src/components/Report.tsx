'use client'
import { useEffect, useRef, useState } from 'react'
import { add, clock, fmt, span } from '@/lib/time'
import { prefs, setPrefs } from '@/lib/store'
import { CATS } from '@/lib/engine'
import { hasWeek, latest, report, waiting } from '@/lib/report'
import { drift } from '@/lib/track'
import { FACES } from '@/lib/me'
import { Me } from './Me'
import { emoji } from './Icon'
import { QuitReport } from './Quit'
import { Slipped } from './Sleep'
import { LateLine } from './WorkLife'
import { hasMoneyWeek } from '@/lib/review'
import { MoneyWeek } from './MoneyWeek'
import { Sym } from './Sym'

const range = (m: string) => `${fmt(m, { day: 'numeric', month: 'short' })} to ${fmt(add(m, 6), { day: 'numeric', month: 'short' })}`
export function Report({ m }: { m: string }) {
  const r = report(m), was = hasWeek(add(m, -7)) ? report(add(m, -7)) : null, most = Math.max(1, ...r.days.map(d => d.done + d.missed)), top = r.hours[0]?.[1] ?? 1
  const diff = was ? r.done - was.done : 0
  const away = drift(m)
  return <div className="report">
    <p className="lead"><b>{r.done}</b> done, <b className="hot">{r.missed}</b> missed{r.open ? `, ${r.open} not marked` : ''}.{was && diff ? ` That is ${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} done than the week before.` : ''}{r.best ? ` Your best day was ${fmt(r.best.k, { weekday: 'long' })}.` : ''}</p>
    <div className="wk" role="img" aria-label={r.days.map(d => `${fmt(d.k, { weekday: 'long' })}: ${d.done} done, ${d.missed} missed`).join('. ')}>{r.days.map(d => <div key={d.k}><span className="stack2"><i className="miss" style={{ height: `${d.missed / most * 100}%` }} /><i style={{ height: `${d.done / most * 100}%` }} /></span><small className="soft">{fmt(d.k, { weekday: 'short' })}</small></div>)}</div>
    <p className="tip"><b className="with"><Sym n="tip" size={22} />For next week</b>{r.tip}</p>
    {away && <div className="away"><Me p="shocked" /><p><b>You drifted off {away.n} {away.n === 1 ? 'time' : 'times'}</b>Mostly {away.w.toLowerCase()}, usually around {clock(away.hour)}. I will keep an eye on that hour.</p></div>}
    <LateLine m={m} />
    <Slipped m={m} />
    <QuitReport from={m} n={7} />
    <div className="two">
      {r.hours.length > 0 && <div><h3 className="with"><Sym n="clock" size={20} />Where your time went</h3><ul className="hours">{r.hours.map(([c, n]) => <li key={c}><span>{CATS[c][0]}</span><span><i style={{ width: `${n / top * 100}%`, background: CATS[c][1] }} /></span><b>{span(n)}</b></li>)}</ul></div>}
      <div>{r.instead.length > 0 && <><h3 className="with"><Sym n="clock" size={20} />What you did instead</h3><ul className="plain">{r.instead.slice(0, 5).map(s => <li key={s.t}><span>{emoji(s.t)} {s.t}</span><b>{span(s.m)}</b></li>)}</ul></>}
        {r.habits.length > 0 && <><h3 className="with"><Sym n="habits" size={20} />Habits</h3><ul className="plain">{r.habits.map(h => <li key={h.t}><span>{emoji(h.t)} {h.t}</span><b>{h.done} of {h.due}</b></li>)}</ul></>}</div></div>
    {(r.moods.length > 0 || r.big > 0) && <div>{r.moods.length > 0 && <span className="facerow">How the days felt: {r.moods.map((x, i) => <Me key={i} p={FACES[x - 1][0]} className="face" />)}</span>}{r.big > 0 && `Most important task done on ${r.big} ${r.big === 1 ? 'day' : 'days'}.`}</div>}
    {r.notes.length > 0 && <div><h3 className="with"><Sym n="mood" size={20} />Good things you noted</h3><ul className="plain">{r.notes.map((n, i) => <li key={i}><span>{n}</span></li>)}</ul></div>}
  </div>
}

/** Appears by itself once a week is over, until it has been read. */
export function WeekReady() {
  const m = waiting(), [open, setOpen] = useState<string | null>(null), ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (open) { ref.current?.showModal(); ref.current?.scrollTo(0, 0) } }, [open])
  if (open) return <dialog ref={ref} className="wide" onClose={() => { setPrefs({ report: open }); setOpen(null) }} onClick={e => { if (e.target === ref.current) ref.current?.close() }}>
    <h2 className="with"><Sym n="stats" size={24} />Your week, {range(open)}</h2><Report m={open} />{hasMoneyWeek(open) && <><h2 className="with gapt"><Sym n="money" size={24} />And your money</h2><MoneyWeek m={open} /></>}<div className="row gapt"><button className="main" onClick={() => ref.current?.close()}>Close</button><span className="soft small">It stays in Stats.</span></div></dialog>
  if (!m) return null
  return <section className="strip"><Me p="trophy" className="face tall" /><p><b>Your weekly report is ready</b><span className="soft">{range(m)}</span></p><div className="row"><button className="main" onClick={() => setOpen(m)}><Sym n="stats" />See report</button><button className="quiet" onClick={() => setPrefs({ report: m })}>Not now</button></div></section>
}

export function Reports() {
  const last = latest(), [m, setM] = useState(last)
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="stats" size={24} />Weekly report, {range(m)}</h2><div className="row"><button className="quiet" aria-label="Week before" disabled={!hasWeek(add(m, -7))} onClick={() => setM(add(m, -7))}><Sym n="prev" /></button><button className="quiet" aria-label="Week after" disabled={m >= last} onClick={() => setM(add(m, 7))}><Sym n="next" /></button></div></div>
    {hasWeek(m) ? <Report m={m} /> : <p className="soft gapt">Your first report will appear on Sunday at 5 pm. Mark activities as done or missed to fill it in.</p>}</section>
}
