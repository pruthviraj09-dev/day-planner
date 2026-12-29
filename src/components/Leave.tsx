'use client'
import { useState } from 'react'
import { add, date, fmt, today } from '@/lib/time'
import { change, cheer, holidays, leaves } from '@/lib/store'
import { balance, ideas, leave, says, setLeave, takeLeave, type Idea } from '@/lib/leave'
import { Me } from './Me'
import { Sym } from './Sym'

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`, short = (k: string) => fmt(k, { weekday: 'short', day: 'numeric', month: 'short' }), num = (v: string) => Math.min(365, +v.replace(/\D/g, '') || 0)
const plan = (x: Idea) => { change(() => takeLeave(x.take), `Leave is planned for ${says(x.take)}. Work is cleared.`); cheer(`${x.n} days off in a row. Start dreaming! 🏖️`, 'holiday') }
/** On the calendar: the balance, and where a day of leave gives the most. */
export function LeaveCard({ show }: { show: (k: string) => void }) {
  const l = leave(), [edit, setEdit] = useState(false), [all, setAll] = useState(false)
  if (!l?.total || edit) return <Setup close={l?.total ? () => setEdit(false) : undefined} />
  const b = balance(), list = ideas(), t = today(), next = Object.keys(leaves()).filter(k => k >= t).sort(), end = Math.round((+date(b.to) - +date(t)) / 864e5), n = balance(add(b.to, 1)), any = Object.keys(holidays()).some(k => k > t), some = all ? list : list.slice(0, 4)
  return <section className="panel leave"><div className="head"><h2 className="with"><Sym n="holiday" size={24} />Your leave</h2><button className="quiet" onClick={() => setEdit(true)}><Sym n="edit" />Change</button></div>
    <div className="leavetop"><div className="left"><b className={b.left < 0 ? 'hot' : ''}>{b.left}</b><span>{b.left === 1 ? 'day' : 'days'} left</span></div><div><div className="lbar" role="img" aria-label={`${b.taken} taken, ${b.planned} planned, ${b.left} left of ${b.total}`}>{b.taken > 0 && <i className="a" style={{ flexGrow: b.taken }} />}{b.planned > 0 && <i className="b" style={{ flexGrow: b.planned }} />}{Math.max(0, b.left) > 0 && <i className="c" style={{ flexGrow: Math.max(0, b.left) }} />}</div>
      <p className="legend soft"><span><i className="a" />{b.taken} taken</span><span><i className="b" />{b.planned} planned</span><span><i className="c" />{Math.max(0, b.left)} left</span></p>
      <p className="soft">{b.left < 0 ? 'You planned more than you have.' : b.left > 0 && end <= 92 ? `Your leave year ends on ${fmt(b.to, { day: 'numeric', month: 'long' })}. ${days(b.left)} to use before then, unless your company lets you carry them over.` : `Until ${fmt(b.to, { day: 'numeric', month: 'long', year: 'numeric' })}.`}{(n.planned > 0 || end <= 92) && ` Next leave year: ${days(n.total)}${n.planned ? `, ${n.planned} already planned` : ''}.`}</p></div></div>
    <h3>Best days to take off</h3>
    {some.length ? <ul className="ideas2">{some.map(x => <li key={x.from}><button className="when2" onClick={() => show(x.take[0])}><b>{x.n}</b>days</button><div><p><b>Take {says(x.take)} off, get {x.n} days.</b></p><p className="soft">{short(x.from)} to {short(x.to)}, around {[...new Set(x.hol.map(h => holidays()[h]))].join(' and ')}</p>
        {x.more && <p className="soft">Or take {x.more.cost} days and get {x.more.n}: {says(x.more.take)}. <button className="linky" onClick={() => plan(x.more!)}>Plan that</button></p>}</div><button className="main" aria-label={`Plan leave: ${says(x.take)}`} onClick={() => plan(x)}><Sym n="holiday" />Plan it</button></li>)}</ul>
      : <div className="nopat"><Me p="holiday" /><p>{!any ? 'I need your company holidays to find the best days. Tap your character at the top, then Holidays.' : b.left < 1 ? 'No leave left to plan with this year.' : 'No holiday ahead that one or a few days of leave would turn into a longer break.'}</p></div>}
    {list.length > 4 && <button className="quiet gapt" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length}`}</button>}
    {next.length > 0 && <><h3>Planned leave</h3><ul className="plain">{next.map(k => <li key={k}><button className="linky" onClick={() => show(k)}>{fmt(k, { weekday: 'long', day: 'numeric', month: 'long' })}</button><button className="x" aria-label={`Cancel leave on ${short(k)}`} onClick={() => change(() => takeLeave([k], false), 'Leave cancelled. It is a normal day again.')}><Sym n="x" size={18} /></button></li>)}</ul></>}
    <p className="soft small">This is your own overview. Your company still has to approve the days.</p></section>
}
function Setup({ close }: { close?: () => void }) {
  const l = leave(), [start, setStart] = useState(l?.start ?? 1), [total, setTotal] = useState(l?.total ? String(l.total) : ''), key0 = balance().from, [used, setUsed] = useState(String(l?.before?.[key0] || ''))
  const save = (e: React.FormEvent) => { e.preventDefault(); if (!num(total)) return; change(() => { setLeave({ total: num(total), start }); setLeave({ before: { ...(start === (l?.start ?? 1) ? l?.before : {}), [balance().from]: num(used) } }) }, 'Your leave is saved.'); close?.() }
  return <section className="panel leave"><h2 className="with"><Sym n="holiday" size={24} />Your leave</h2><p className="soft">I keep count and find the days where one day off gives you a long break.</p>
    <form className="repform" onSubmit={save}><label>Paid leave a year<input required inputMode="numeric" value={total} placeholder="18" onChange={e => setTotal(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label><label>The leave year starts in<select value={start} onChange={e => setStart(+e.target.value)}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{fmt(`2026-${String(i + 1).padStart(2, '0')}-01`, { month: 'long' })}</option>)}</select></label>
      <label>Used before today, not noted here<input inputMode="numeric" value={used} placeholder="0" onChange={e => setUsed(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label><div className="row wide"><button className="main"><Sym n="save" />Save</button>{close && <button type="button" className="quiet" onClick={close}>Cancel</button>}</div></form></section>
}
