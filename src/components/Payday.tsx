'use client'
import { useEffect, useRef, useState } from 'react'
import { fmt, today } from '@/lib/time'
import { change, cheer, patchDay, day as dayOf } from '@/lib/store'
import { monthOf, nextMonth } from '@/lib/buy'
import { currency, money } from '@/lib/money'
import { landed, monthFor, moved, pay, planPay, split, splitOf, start, step } from '@/lib/payday'
import { showEdit } from './Editor'
import { Me } from './Me'
import { Sym } from './Sym'

const digits = (v: string) => v.replace(/\D/g, '').slice(0, 9), name = (m: string) => fmt(m + '-01', { month: 'long' })
const POTS = [['bills', '🏠', 'Bills', '#2f7fd6'], ['save', '🐷', 'Savings', '#e06fa8'], ['invest', '🌱', 'Investing', '#1c7f4c'], ['life', '🎈', 'Daily life and fun', '#d08a10']] as const
type Pots = Record<typeof POTS[number][0], number>
const Bar = ({ x }: { x: Pots }) => { const all = POTS.reduce((s, [id]) => s + x[id], 0) || 1; return <div className="stackbar" role="img" aria-label={POTS.map(([id, , n]) => `${n} ${money(x[id])}`).join(', ')}>{POTS.filter(([id]) => x[id] > 0).map(([id, , , c]) => <i key={id} style={{ width: `${x[id] / all * 100}%`, background: c }} />)}</div> }

/** Where the salary is split. */
function Sheet({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), k = today(), cur = monthOf(k), old = pay(), due = landed(), [m, setM] = useState(due ?? monthFor(k)), before = splitOf(m) ?? null
  const known = before ?? Object.entries(old.done ?? {}).sort().pop()?.[1], [sal, setSal] = useState(known ? String(known.salary) : ''), [d, setD] = useState(String(old.day ?? +k.slice(8)))
  const [save, setSave] = useState<number | null>(before?.save ?? null), [inv, setInv] = useState<number | null>(before?.invest ?? null)
  useEffect(() => showEdit(ref.current), [])
  const s = +sal, first = start(s), x = split(s, m, save ?? first.save, inv ?? first.invest), ok = s > 0 && +d >= 1 && +d <= 31, st = step(s)
  const go = (e: React.FormEvent) => { e.preventDefault(); if (!ok) return; close(); change(() => planPay(m, +d, m > cur, s, x.save, x.invest), `${name(m)} is planned. Its budget is ${money(x.budget)}.`); cheer(x.short ? 'Tight month. We will get through it together. 💙' : 'Every bit has a job now. Well done, boss. 💼', x.short ? 'love' : 'money') }
  const dial = (id: 'save' | 'invest', v: number, max: number, set: (n: number) => void, label: string) => <><input type="range" aria-label={label} min={0} max={max} step={st} value={v} disabled={!max} onChange={e => set(+e.target.value >= max - st ? max : +e.target.value)} /><input className="amt" inputMode="numeric" aria-label={`${label}, amount`} value={v || ''} placeholder="0" onChange={e => set(+digits(e.target.value))} /></>
  return <dialog ref={ref} className="edit paysheet" aria-label="Payday plan" onClose={close} onClick={e => { if (e.target === ref.current) close() }}><form onSubmit={go}>
    <header><Me p={x.short ? 'shocked' : 'money'} className="face tall" /><div><h2 tabIndex={-1}>Payday plan</h2><p className="soft">Give all of it a job before it runs away.</p></div><button type="button" className="x" aria-label="Close" onClick={close}><Sym n="x" size={18} /></button></header>
    <div className="ebody"><div className="pair"><label>{`Your salary${currency() ? ` (${currency()})` : ''}`}<input inputMode="numeric" value={sal} placeholder="60000" onChange={e => setSal(digits(e.target.value))} /></label><label>It lands on day<input inputMode="numeric" value={d} placeholder="1" onChange={e => setD(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label></div>
      <div className="row lens" role="group" aria-label="Which month it is for">{[cur, nextMonth(cur)].map(y => <button key={y} type="button" aria-pressed={m === y} onClick={() => { setM(y); const b = splitOf(y); setSave(b?.save ?? null); setInv(b?.invest ?? null); if (b) setSal(String(b.salary)) }}>For {name(y)}</button>)}</div>
      {s > 0 && <>{!before && <p className="soft gapt">{known ? 'Same as last time.' : 'A place to start.'} Slide it until it feels right.</p>}<Bar x={x} /><ul className="pots">{POTS.map(([id, e, n, c]) => <li key={id}><i style={{ background: c }} /><span aria-hidden="true">{e}</span><b>{n}</b>
        {id === 'save' ? dial('save', x.save, x.free, setSave, 'Savings') : id === 'invest' ? dial('invest', x.invest, x.free - x.save, setInv, 'Investing') : <strong>{money(x[id])}</strong>}
        <small className="soft">{id === 'bills' ? x.bills ? `From your bills and subscriptions for ${name(m)}.` : 'No bills on your list for this month. Add them under Bills, so I keep them apart.' : id === 'save' ? 'Goes into your piggy bank once you moved it.' : id === 'invest' ? 'Note where it went under Investments.' : `About ${money(x.day)} a day${m === cur ? ' from today' : ''}, after your buying list.`}</small></li>)}</ul>
        {x.short > 0 && <p className="hot">Your bills are {money(x.short)} more than your salary.</p>}</>}</div>
    <footer><button className="main" disabled={!ok}><Sym n="save" />{before ? 'Change the plan' : 'Make it so'}</button></footer></form></dialog>
}
/** On Overview: the plan of the month, and the transfers that are still yours to make. */
export function PayCard() {
  const [on, setOn] = useState(false), cur = monthOf(today()), wait = landed(), m = splitOf(nextMonth(cur)) ? nextMonth(cur) : cur, s = splitOf(m)
  const tasks = s ? ([['save', s.save, 'to your savings'], ['invest', s.invest, 'to your investments']] as const).filter(t => t[1] > 0) : []
  return <section className="panel payplan"><div className="head"><h2 className="with"><Sym n="coins" size={24} />Payday plan</h2>{s && <button className="quiet" onClick={() => setOn(true)}>{wait ? 'Plan payday' : 'Change'}</button>}</div>
    {!s ? <><p className="soft">When your salary lands, split it into bills, savings, investing and daily life. Your budget follows by itself.</p><button className="main" onClick={() => setOn(true)}>Plan my salary</button></>
      : <><p className="soft">{money(s.salary)} for {name(m)}</p><Bar x={{ bills: s.bills, save: s.save, invest: s.invest, life: Math.max(0, s.salary - s.bills - s.save - s.invest) }} />
        <ul className="keys">{POTS.map(([id, , n, c]) => { const v = id === 'life' ? Math.max(0, s.salary - s.bills - s.save - s.invest) : s[id]; return v > 0 && <li key={id}><i style={{ background: c }} />{n}<b>{money(v)}</b></li> })}</ul>
        {tasks.length > 0 && <div className="transfers">{tasks.map(([id, v, to]) => <label key={id} className="check"><input type="checkbox" checked={!!s.moved?.[id]} onChange={e => { const y = e.target.checked; change(() => moved(m, id, y), y ? `${money(v)} moved ${to}.` : 'Not moved yet.'); if (y) cheer(id === 'save' ? 'Clink! The pig is happy. 🐷' : 'Planted. Note where it went under Investments. 🌱', id === 'save' ? 'adore' : 'gardener') }} /><span>I moved {money(v)} {to.replace('your', 'my')}</span></label>)}</div>}</>}
    {on && <Sheet close={() => setOn(false)} />}</section>
}
/** On Today and Overview, from payday until the plan is made. */
export function PayAsk() {
  const [on, setOn] = useState(false), m = landed(), k = today()
  if (on) return <Sheet close={() => setOn(false)} />
  if (!m || dayOf(k).payLater) return null
  return <section className="strip"><Me p="money" className="face tall" /><p><b>Payday! 🎉</b><span className="soft">Shall we split your salary for {name(m)}?</span></p><div className="row"><button className="main" onClick={() => setOn(true)}>Let’s split it</button><button className="quiet" onClick={() => patchDay(k, { payLater: true })}>Later</button></div></section>
}
