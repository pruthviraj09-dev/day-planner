'use client'
import { useEffect, useState } from 'react'
import { clock, span, today } from "@/lib/time"
import { cheer, EXAMPLE, prefs, put, rebuildAhead, routine, setPrefs, setUI, ui } from '@/lib/store'
import { BASICS, DAY, fromBasics, type Basics } from '@/lib/routine'
import { Balance, limitOf, Routine, rows } from './Routine'
import { Landscape } from './Landscape'
import { TimeStep } from './TimeStep'
import { Already } from './Account'
import { Art } from './Art'
import { Buddy } from './Me'
import { Sym } from './Sym'

const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const STEPS = ['Your hours', 'Work day', 'Days off']
const SAY = ['Hi! Tell me a few times and I will draw up your day.', 'Move things around until it looks like your real day.', 'My favourite part. Weekends and company holidays.']

/** First visit: hours, then a work day, then a day off. Every answer is kept if the page is closed halfway. */
export function Welcome() {
  const q: Basics = ui.draft.basics ?? BASICS, step = ui.draft.plan ? ui.draft.step ?? 0 : 0
  const [err, setErr] = useState(''), [face, setFace] = useState<string | null>('q-w'), dial = (id: string) => ({ id, open: face === id, onOpen: (o: boolean) => setFace(o ? id : null) })
  useEffect(() => { if (!ui.draft.plan) setUI({ draft: { ...ui.draft, basics: q, plan: { weekday: fromBasics(q), weekend: routine(EXAMPLE.weekend) } } }) }, []) // eslint-disable-line
  if (!ui.draft.plan) return null
  const r = rows(), go = (n: number) => { setUI({ draft: { ...ui.draft, step: n } }); setErr(''); scrollTo(0, 0) }
  const hours = (p: Partial<Basics>) => { const n = { ...q, ...p }; setErr(''); setUI({ draft: { ...ui.draft, basics: n, plan: { ...r, weekday: problem(n) ? r.weekday : fromBasics(n) } } }) }
  const late = (t: 'weekday' | 'weekend') => r[t].some(x => x.z > Math.min(1440, limitOf(r, t)))
  const next = () => {
    if (step === 0) { const p = problem(q); return p ? setErr(p) : go(1) }
    if (late(step === 1 ? 'weekday' : 'weekend')) return setErr('Something runs into your 8 hours of sleep. Tap "Fit it for me" or shorten it.')
    if (!r[step === 1 ? 'weekday' : 'weekend'].length) return setErr('Add at least one thing first.')
    if (step === 1) return go(2)
    put('plan', { weekday: r.weekday, weekend: r.weekend, from: today() }); rebuildAhead(); setUI({ draft: { dump: ui.draft.dump } }); scrollTo(0, 0)
    cheer('Your day is ready. Tick things as you go, and add anything new as it comes up. 🚀')
  }
  const bad = step === 0 ? problem(q) : ''
  return <main className="hello"><Landscape t={step === 0 ? q.wake : step === 1 ? 600 : 1080}><header className="w"><h1>{['What are your hours?', 'Shape your work day', 'And a day off'][step]}</h1><Buddy p={(['hi', 'work', 'holiday'] as const)[step]} say={SAY[step]} /></header></Landscape><div className="w">
    <ol className="steps">{STEPS.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined} className={i < step ? 'past' : ''}><button type="button" disabled={i >= step} onClick={() => go(i)}>{s}</button></li>)}</ol>
    {step === 0 && <Already />}
    {step === 0 ? <div className="ask"><div className="qs">
      <section className="panel q"><Art t="Wake up" /><div><TimeStep {...dial('q-w')} label="I wake up at" value={q.wake} onChange={wake => hours({ wake })} /><p className="soft">So bedtime is {clock(q.wake + DAY)}, for a full 8 hours.</p></div></section>
      <section className="panel q"><Art t="Work" /><div><div className="two"><TimeStep {...dial('q-s')} label="Work starts" value={q.start} onChange={start => hours({ start })} /><TimeStep {...dial('q-e')} label="Work ends" value={q.end} onChange={end => hours({ end })} /></div>
        <h2 className="gapt">I work on</h2><div className="dots big" role="group" aria-label="Work days">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} type="button" aria-label={D[d]} aria-pressed={prefs().work.includes(d)} onClick={() => setPrefs({ work: prefs().work.includes(d) ? prefs().work.filter(x => x !== d) : [...prefs().work, d] })}>{D[d].slice(0, 2)}</button>)}</div><p className="soft">{q.end > q.start ? `That is ${span(q.end - q.start)} a day, ${prefs().work.length} days a week.` : ''}</p></div></section>
      <section className="panel q"><Art t="Lunch" /><div><TimeStep {...dial('q-l')} label="Lunch at" value={q.lunch} onChange={lunch => hours({ lunch })} /><p className="soft">One hour, inside your work time.</p></div></section>
      <section className="panel q"><Art t="Commute" /><div><h2>Commute, one way</h2><div className="row lens gapt" role="group" aria-label="Commute, one way">{[0, 15, 30, 45, 60, 90].map(m => <button key={m} type="button" aria-pressed={q.commute === m} onClick={() => hours({ commute: m })}>{m ? span(m) : 'From home'}</button>)}</div></div></section></div>
      <aside className="panel sofar"><h2>Your work day so far</h2>{bad ? <p className="warn" role="alert">{bad}</p> : <><Balance b={r.weekday} /><ul className="peeks">{r.weekday.map(o => <li key={o.id}><div><Art t={o.t} /><span><b>{o.t}</b>{clock(o.a)}, {span(o.z - o.a)}</span></div></li>)}</ul><p className="soft">You can change all of this in the next step.</p></>}</aside></div>
      : <Routine key={step} tab={step === 1 ? 'weekday' : 'weekend'} />}
  </div>
    <div className="next"><div className="w">{step > 0 && <button type="button" className="quiet" onClick={() => go(step - 1)}><Sym n="back" />Back</button>}<p className="hot" role="alert">{err}</p><button type="button" className="main" onClick={next}>{step === 0 ? 'Build my work day' : step === 1 ? 'Looks good, next' : 'Start my day'}</button></div></div>
  </main>
}
function problem(q: Basics): string {
  if (q.end - q.start < 60) return 'Work should end after it starts.'
  if (q.start - q.commute < q.wake) return `To start at ${clock(q.start)} you need to leave at ${clock(q.start - q.commute + 1440)}, before you wake up.`
  if (q.end + q.commute > Math.min(1440, q.wake + DAY)) return 'That leaves no time to get home before your 8 hours of sleep.'
  return ''
}
