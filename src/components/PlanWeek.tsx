'use client'
import { useEffect, useRef, useState } from 'react'
import { add, clock, fmt, span, today } from '@/lib/time'
import { change, cheer, setPrefs, setUI, ui } from '@/lib/store'
import { hasWeek, monday, report } from '@/lib/report'
import { sleepFaults, taskFaults } from '@/lib/slipped'
import { inDays, money } from '@/lib/money'
import { ahead, find, goalsOf, leftovers, nextWeek, planWaiting, planWeek, type Wish } from '@/lib/week'
import type { Pose } from '@/lib/me'
import { tick } from './hooks'
import { emoji } from './Icon'
import { Me } from './Me'
import { Sym } from './Sym'

const range = (m: string) => `${fmt(m, { day: 'numeric', month: 'short' })} to ${fmt(add(m, 6), { day: 'numeric', month: 'short' })}`, weekday = (k: string) => fmt(k, { weekday: 'long' })
const STEPS: [string, Pose, string][] = [['How it went', 'coffee', 'Get a drink and sit down. This takes five minutes.'], ['Still open', 'clean', 'Take it along or let it go. Both are fine.'], ['Coming up', 'plan', 'So nothing can surprise us.'], ['Three main goals', 'study', 'Only three. If these happen, it was a good week.'], ['Ready', 'party', 'Look at that. Monday can come!']]
/** Five small steps with the character, on Sunday or whenever you like. */
export function PlanWeek() {
  const m = ui.week!, ref = useRef<HTMLDialogElement>(null), [step, setStep] = useState(0), [left] = useState(() => leftovers(m)), [say, setSay] = useState<Record<string, 'take' | 'drop' | 'wait'>>({}), [goals, setGoals] = useState<Wish[]>(() => [0, 1, 2].map(() => ({ t: '', m: 60 }))), [none, setNone] = useState<string[]>([])
  useEffect(() => { ref.current?.showModal() }, []); useEffect(() => { ref.current?.scrollTo(0, 0) }, [step])
  const close = () => setUI({ week: null }), was = add(m, -7), r = hasWeek(was) ? report(was) : null, bad = [...sleepFaults(was), ...taskFaults(was)].slice(0, 2), a = ahead(m), old = goalsOf(m), set = (i: number, p: Partial<Wish>) => setGoals(goals.map((g, n) => n === i ? { ...g, ...p } : g))
  const finish = () => { let miss: string[] = []; const pick = (w: string) => left.filter(l => say[l.id] === w); change(() => { miss = planWeek(m, goals.filter(g => g.t.trim()).map(g => ({ ...g, t: g.t.trim() })), pick('take'), pick('drop')).none }, 'Your week is planned.'); setNone(miss); cheer('A planned week! Future you says thanks. 💙', 'love'); setStep(4) }
  const [title, face, line] = STEPS[step]
  return <dialog ref={ref} className="wide planner" onClose={close}><div className="phead"><Me p={face} /><div><p className="soft">{range(m)}, step {step + 1} of 5</p><h2>{title}</h2><p>{line}</p></div></div>
    <div className="toward"><i style={{ width: `${(step + 1) * 20}%` }} /></div>
    <div className="pbody">{step === 0 && (r ? <><div className="tiles"><div><b>{r.done}</b>things done</div><div><b>{r.missed}</b>missed</div>{r.best && <div><b>{fmt(r.best.k, { weekday: 'short' })}</b>best day</div>}</div>{bad.length > 0 ? <ul className="faults">{bad.map(f => <li key={f.t}><span aria-hidden="true">{emoji(f.t)}</span><div><b>{f.t}</b><p>{f.line}</p><p className="soft">{f.tip}</p></div></li>)}</ul> : <p className="tip">{r.tip}</p>}</> : <p>There is no week to look back on yet. This one will be the first.</p>)}
      {step === 1 && (left.length ? <ul className="lefts">{left.map(l => <li key={l.id}><span><b>{emoji(l.t)} {l.t}</b><span className="soft">{span(l.m)}</span></span><div className="row lens" role="group" aria-label={l.t}>{([['take', 'Next week'], ['wait', 'Later'], ['drop', 'Let it go']] as const).map(([v, n]) => <button key={v} aria-pressed={(say[l.id] ?? 'wait') === v} onClick={() => setSay({ ...say, [l.id]: v })}>{n}</button>)}</div></li>)}</ul> : <p>Nothing was left behind. That is rare, enjoy it! 🎉</p>)}
      {step === 2 && (a.days.length + a.added.length + a.bills.length ? <ul className="plain">{a.days.map(x => <li key={x.k}><span>🎈 {x.t}</span><b>{weekday(x.k)}, day off</b></li>)}{a.added.map(x => <li key={x.k + x.a}><span>{emoji(x.t)} {x.t}</span><b>{weekday(x.k)}, {clock(x.a)}</b></li>)}{a.bills.map(c => <li key={c.b.id + c.m}><span>🧾 {c.b.t}, {inDays(c.k)}</span><b>{money(c.p)}</b></li>)}</ul> : <p>Nothing special so far: no holidays, bills or extras. A calm week.</p>)}
      {step === 3 && <>{old.length > 0 && <p className="soft">Already planned: {old.map(g => g.t).join(', ')}.</p>}<div className="goalset">{goals.map((g, i) => <div key={i}><label>{['First', 'Second', 'Third'][i]} goal<input value={g.t} maxLength={60} placeholder={['Finish the report', 'Call the bank', 'Two evening runs'][i]} onChange={e => set(i, { t: e.target.value })} /></label><div className="row lens" role="group" aria-label="How long">{[30, 60, 90, 120].map(v => <button key={v} type="button" aria-pressed={g.m === v} onClick={() => set(i, { m: v })}>{span(v)}</button>)}</div></div>)}</div><p className="soft">I put them in your free time, never over work or sleep.</p></>}
      {step === 4 && <>{goalsOf(m).length > 0 ? <ul className="plain">{goalsOf(m).map(g => { const x = find(m, g.b); return <li key={g.id}><span>{emoji(g.t)} {g.t}</span><b>{x ? `${weekday(x.k)}, ${clock(x.o.a)}` : 'Removed'}</b></li> })}</ul> : <p>No main goals this time. That is allowed.</p>}{none.length > 0 && <p className="tip">No free time was long enough for {none.join(', ')}. I kept {none.length === 1 ? 'it' : 'them'} in “Needs a time”.</p>}</>}</div>
    <div className="row pnav">{step > 0 && step < 4 && <button className="quiet" onClick={() => setStep(step - 1)}><Sym n="back" />Back</button>}{step < 3 ? <button className="main" onClick={() => setStep(step + 1)}>Next</button> : step === 3 ? <button className="main" onClick={finish}><Sym n="done" />Plan my week</button> : <button className="main" onClick={close}>Close</button>}{step < 4 && <button className="quiet" onClick={close}>Not now</button>}</div></dialog>
}
/** On Today, on Sundays. */
export function PlanReady() {
  if (!planWaiting()) return null; const m = nextWeek()
  return <section className="strip remind"><Me p="plan" className="face tall" /><p><b>Shall we plan next week?</b><span className="soft">Five minutes, you and me. {range(m)}.</span></p><div className="row"><button className="main" onClick={() => setUI({ week: m })}><Sym n="calendar" />Let’s plan</button><button className="quiet" onClick={() => setPrefs({ planned: m })}>Skip this week</button></div></section>
}
export const PlanButton = () => <button className="quiet plannext" onClick={() => setUI({ week: nextWeek() })}><Sym n="list" />Plan next week</button>
/** The main goals of this week, on Today. */
export function Goals() {
  const m = monday(today()), l = goalsOf(m).map(g => ({ g, x: find(m, g.b) })).filter(x => x.x); if (!l.length) return null
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="target" size={24} />Main goals this week</h2><span className="soft">{l.filter(x => x.x!.o.d).length} of {l.length}</span></div><ul className="qrows">{l.map(({ g, x }) => <li key={g.id}><span className={x!.o.d ? 'struck' : ''}>{emoji(g.t)} <b>{x!.o.t}</b><span className="soft">{x!.k === today() ? 'Today' : weekday(x!.k)}, {clock(x!.o.a)}</span></span><button className={x!.o.d ? 'quiet' : 'main'} aria-pressed={!!x!.o.d} onClick={() => tick(x!.k, g.b, !x!.o.d)}><Sym n="done" />{x!.o.d ? 'Done' : 'Did it'}</button></li>)}</ul></section>
}
