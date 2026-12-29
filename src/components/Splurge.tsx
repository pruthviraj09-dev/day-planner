'use client'
import { useEffect, useRef, useState } from 'react'
import { fmt } from '@/lib/time'
import { change, cheer, setUI, ui, undo } from '@/lib/store'
import { addBuy, dropBuy, monthOf, nextMonth, patchBuy } from '@/lib/buy'
import { addSpend, money } from '@/lib/money'
import { fit } from '@/lib/budget'
import type { Pose } from '@/lib/me'
import { showEdit } from './Editor'
import { Me } from './Me'
import { skip as intoPig } from './Piggy'
import { Sym } from './Sym'

const name = (m: string) => fmt(m + '-01', { month: 'long' })
/** Notes a daily expense, and lets the character know when it was a big one. */
export function spendBig(t: string, p: number, k: string) { const big = fit(p, monthOf(k)).level; addSpend(t, p, k); if (big) setUI({ splurge: { t: t.trim(), p, m: monthOf(k), spent: true } }) }

/** The character steps in before something too big gets on the list. He reacts to the button you are about to press. */
export function Splurge({ t, p, m, id, spent }: NonNullable<typeof ui.splurge>) {
  // worked out once, so the numbers hold still while the window is open
  const [f] = useState(() => fit(p, m, !!id || !!spent)), next = nextMonth(m), [fits] = useState(() => fit(p, next).level < 2), ref = useRef<HTMLDialogElement>(null), [mood, setMood] = useState<Pose | null>(null)
  useEffect(() => showEdit(ref.current), [])
  const over = f.over >= 1, left = Math.max(0, f.left), all = Math.max(p, left) || 1, pose = mood ?? (f.level === 3 ? 'angry' : over ? 'shocked' : 'smirk')
  const close = () => setUI({ splurge: null }), feel = (x: Pose) => ({ onPointerEnter: () => setMood(x), onPointerLeave: () => setMood(null), onFocus: () => setMood(x), onBlur: () => setMood(null) })
  const later = () => { close(); change(() => id ? patchBuy(id, { m: next }) : addBuy(t, next, p), `${t} waits until ${name(next)}.`); cheer('Smart move. Future you says thanks. 💙', 'love') }
  const keep = () => { close(); if (!id) change(() => addBuy(t, m, p), `${t} is on your list for ${name(m)}.`); cheer('Okay, your call. Then we save somewhere else. 😤', 'smirk') }
  const drop = () => { close(); intoPig(t, p, id ? () => dropBuy(id) : undefined) }
  // the better way out comes first: waiting only helps when next month has room for it
  const wait = <button key="wait" className={fits ? 'main' : 'quiet'} {...feel('adore')} onClick={later}><Sym n="calendar" />Move to {name(next)}</button>, skip = <button key="skip" className={fits ? 'quiet' : 'main'} {...feel('happy')} onClick={drop}>{id ? 'Remove it' : 'Skip it'}</button>
  return <dialog ref={ref} className={over ? 'splurge' : 'splurge near'} aria-label={`${t} for ${money(p)} is a lot for ${name(m)}`} onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === ref.current) close() }}>
    <div className="stagebox"><span className="pricetag">{money(p)}</span><Me key={pose} p={pose} /></div>
    <div className="talk"><h2 tabIndex={-1}>{spent ? over ? `Ouch. ${t} broke the budget.` : `${t} was a big one.` : over ? `Hold on. ${t}?!` : `${t}? Think twice.`}</h2>
      <p>{!over ? `That ${spent ? 'took' : 'takes'} most of what you had left for ${name(m)}.` : left ? `You ${spent ? 'had' : 'have'} ${money(left)} left for ${name(m)}. This is ${money(f.over)} more than that.` : `There ${spent ? 'was' : 'is'} nothing left for ${name(m)}${f.left < 0 ? `. You ${spent ? 'were' : 'are'} already ${money(-f.left)} over` : ''}.`}{!spent && over && !fits ? ` It does not fit in ${name(next)} either.` : ''}</p>
      <div><div className="gapbar" aria-hidden="true"><i style={{ width: `${(over ? left : p) / all * 100}%` }} />{over && <i className="miss" style={{ width: `${(p - left) / all * 100}%` }} />}</div>
        <div className="gapkeys"><span>{over ? `${money(left)} left` : `${money(p)} for this`}</span><span>{over ? `${money(p - left)} missing` : `${money(left - p)} stays`}</span></div></div>
      {f.before > 0 && <p className="perday">For each day <s>{money(f.before)}</s><Sym n="go" size={16} /><b>{money(f.after)}</b></p>}
      <div className="row">{spent ? <><button className="main" {...feel('happy')} onClick={() => { close(); cheer('Good. Slow and steady for the rest of the month. 💙', 'ok') }}>I will slow down</button><button className="quiet" {...feel('wink')} onClick={() => { close(); undo() }}>Undo, that was a typo</button></>
        : <>{fits ? <>{wait}{skip}</> : <>{skip}{wait}</>}<button className="quiet" {...feel('sad')} onClick={keep}>{id ? 'Keep it anyway' : 'Add it anyway'}</button></>}</div></div>
  </dialog>
}
