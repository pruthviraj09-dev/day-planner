'use client'
import { useEffect, useState } from 'react'
import { plan, put, rebuildAhead, routine, say, setUI, ui } from '@/lib/store'
import { Balance, limitOf, Routine, rows } from './Routine'
import { Sym } from './Sym'

/** The usual day in Settings: the same block editor, saved when you say so. */
export function UsualDay() {
  const [tab, setTab] = useState<'weekday' | 'weekend'>('weekday'), [edit, setEdit] = useState(!!ui.draft.plan), saved = plan()!
  useEffect(() => { if (edit && !ui.draft.plan) setEdit(false) }, [edit])
  const start = () => { setUI({ draft: { ...ui.draft, plan: { weekday: routine(saved.weekday), weekend: routine(saved.weekend) } } }); setEdit(true) }
  const tabs = <div className="row" role="group" aria-label="Which days">{([['weekday', 'Work days'], ['weekend', 'Days off']] as const).map(([k, n]) => <button key={k} type="button" className="quiet" aria-pressed={tab === k} onClick={() => setTab(k)}>{n}</button>)}</div>
  const stop = () => { setUI({ draft: { dump: ui.draft.dump } }); setEdit(false) }
  if (!edit || !ui.draft.plan) return <div className="gapt">{tabs}<Balance b={routine(saved[tab])} /><button type="button" className="main" onClick={start}><Sym n="edit" />Edit my usual day</button></div>
  const r = rows(), bad = (['weekday', 'weekend'] as const).find(t => !r[t].length || r[t].some(x => x.z > Math.min(1440, limitOf(r, t))))
  const bar = <div className="row"><button type="button" className="main" onClick={() => { if (bad) { setTab(bad); return say(r[bad].length ? 'Something runs into your 8 hours of sleep. Tap "Fit it for me" first.' : 'Add at least one thing to that day first.') } const reductions = { ...saved.energyReduction }; for (const key of ['weekday', 'weekend'] as const) if (JSON.stringify(routine(saved[key])) !== JSON.stringify(r[key])) delete reductions[key]; put('plan', { ...saved, weekday: r.weekday, weekend: r.weekend, energyReduction: reductions }); rebuildAhead(); stop(); say('Your usual day is saved.') }}><Sym n="save" />Save usual day</button><button type="button" className="quiet" onClick={stop}>Discard changes</button></div>
  return <div className="gapt"><div className="head">{tabs}{bar}</div><Routine tab={tab} /></div>
}
