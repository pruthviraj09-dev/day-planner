'use client'
import { useState } from 'react'
import { fmt, today } from '@/lib/time'
import { change, cheer } from '@/lib/store'
import { monthOf, nextMonth } from '@/lib/buy'
import { BADGES, earned, progress } from '@/lib/badges'
import { freeMonth, markFree, since, streak, type Kind } from '@/lib/free'
import { monthBefore } from '@/lib/review'
import { Medal } from './Badges'
import { Sym } from './Sym'

const SAYS: Record<Kind, string> = { free: 'nothing spent', spent: 'spent something', away: 'on a trip', open: 'not marked' }, MINE = ['free3', 'nospend', 'free7', 'free10']
/** Days without spending, as a calendar you tap. */
export function FreeCard() {
  const t = today(), cur = monthOf(t), [m, setM] = useState(cur), r = freeMonth(m), n = streak(), got = earned(), p = progress(), now = m === cur ? r.days.find(d => d.k === t) : undefined
  const tap = (k: string, was: Kind) => {
    const on = was !== 'free'; change(() => markFree(k, on), on ? `${k === t ? 'Today' : fmt(k, { day: 'numeric', month: 'long' })} counts as a day without spending.` : 'Not marked any more.')
    const s = streak(); if (on && s > n) cheer(s >= 7 ? `${s} days in a row! Who even needs a wallet? 🏝️` : s > 1 ? `${s} days in a row without spending. Keep it going! 🍃` : 'A free day. The pig loves those. 🐷', s > 2 ? 'party' : 'money')
  }
  return <section className="panel freecard"><div className="head"><h2 className="with"><Sym n="habits" size={24} />Days without spending</h2></div>
    <p><strong className="big">{n}</strong> {n === 1 ? 'day' : 'days'} in a row{n > 0 && now?.x === 'open' ? '. Today is still open.' : now?.x === 'spent' && !n ? '. A new run can start tomorrow.' : ''}</p>
    {now && now.x === 'open' && <button className="main gapt" onClick={() => tap(t, 'open')}><Sym n="done" />Nothing spent today</button>}
    <div className="qhead"><button className="quiet" aria-label="Month before" disabled={m <= monthOf(since())} onClick={() => setM(monthBefore(m))}><Sym n="prev" /></button><h3>{fmt(m + '-01', { month: 'long', year: 'numeric' })}</h3><button className="quiet" aria-label="Month after" disabled={m >= cur} onClick={() => setM(nextMonth(m))}><Sym n="next" /></button></div>
    <div className="qcal">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, i) => <small key={i} aria-hidden="true">{w}</small>)}
      {r.days.map((d, i) => <button key={d.k} className={`q${d.x} ${d.k === t ? 'now' : ''}`} style={i ? undefined : { gridColumnStart: r.lead + 1 }} disabled={!d.can || d.x === 'spent' || d.x === 'away'} aria-pressed={d.x === 'free'} aria-label={`${fmt(d.k, { day: 'numeric', month: 'long' })}${d.can ? `: ${SAYS[d.x]}` : ''}`} onClick={() => tap(d.k, d.x)}>{d.x === 'free' && d.can ? <Sym n="done" size={18} /> : i + 1}</button>)}</div>
    <p className="soft small">{r.free} {r.free === 1 ? 'day' : 'days'} this month.{r.open ? ' Tap a day to say you spent nothing.' : ''} Bills do not count, and a trip only pauses the run.</p>
    <ul className="qmedals">{MINE.map(id => BADGES.find(b => b.id === id)!).map(b => <li key={b.id}><Medal b={b} off={!got[b.id]} /><b>{b.t}</b><small className="soft">{got[b.id] ? 'Earned' : `${p[b.id]} of ${b.need}`}</small></li>)}</ul></section>
}
