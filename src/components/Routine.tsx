'use client'
import { useEffect, useRef, useState } from 'react'
import { clock, readDay, readTask, span, uid, type Block } from '@/lib/time'
import { prefs, later, say, setLater, setUI, ui, type Routines } from '@/lib/store'
import { fit, gap, place, rid, DAY } from '@/lib/routine'
import { CATS, cat, JOB } from '@/lib/engine'
import { Art } from './Art'
import { Timeline } from './Timeline'
import { TimeRange } from './TimeStep'
import { EditHead, showEdit } from './Editor'
import { Sym } from './Sym'

const TRAY: [string, number, number][] = [['Workout', 45, 420], ['Breakfast', 20, 480], ['Walk', 20, 1140], ['Cook dinner', 45, 1140], ['Dinner', 30, 1185], ['Family time', 60, 1200], ['TV', 60, 1230], ['Gaming', 60, 1230], ['Read', 30, 1290], ['Study', 60, 1200], ['Meditate', 10, 400], ['Laundry', 30, 660], ['Groceries', 45, 660], ['Call family', 20, 1170], ['Tea break', 15, 960]]
type Tab = 'weekday' | 'weekend'
export const rows = (): Routines => ui.draft.plan!
/** Bedtime: a day off can be a Sunday, so it also respects the work morning after it. */
export const limitOf = (r: Routines, tab: Tab) => { const w = r[tab][0]?.a ?? 420; return DAY + (tab === 'weekend' ? Math.min(w, r.weekday[0]?.a ?? w) : w) }

/** Where a day goes: 24 hours in one bar. */
export function Balance({ b }: { b: Block[] }) {
  const sum = (f: (x: Block) => boolean) => b.filter(f).reduce((s, x) => s + x.z - x.a, 0)
  const work = sum(x => JOB.test(x.t)), go = sum(x => cat(x.t) === 'travel'), you = 1440 - 480 - work - go
  return <div className="bal">{([['Work', work, CATS.work[1]], ['Commute', go, CATS.travel[1]], ['Your time', you, '#8fe3b4'], ['Sleep', 480, '#a5bfe0']] as const).filter(x => x[1] > 0).map(([n, m, c]) => <div key={n} style={{ flex: `${m} 1 0`, background: c }}><b>{span(m)}</b><span>{n}</span></div>)}</div>
}

export function Routine({ tab }: { tab: Tab }) {
  const r = rows(), b = r[tab], lim = limitOf(r, tab), night = Math.min(lim, 1440 + 180)
  const [past, setPast] = useState<Block[][]>([]), [open, setOpen] = useState<Block | null>(null), [own, setOwn] = useState(''), [fresh, setFresh] = useState<string | null>(null)
  useEffect(() => { setPast([]); setOpen(null) }, [tab])
  useEffect(() => { if (fresh) document.querySelector(`[data-id="${fresh}"]`)?.scrollIntoView({ block: 'center', behavior: prefs().reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) }, [fresh])
  const set = (nb: Block[]) => { setPast([...past.slice(-30), b]); setUI({ draft: { ...ui.draft, plan: { ...r, [tab]: nb } } }) }
  const addOne = (t: string, m: number, near: number) => {
    const a = gap(b, m, near, b[0]?.a ?? 420, Math.min(1440, lim))
    if (a == null) return say(`No free gap of ${span(m)}. Shorten or remove something first.`)
    const n = { id: rid(), t, a, z: a + m }; set(place(b, n)); setFresh(n.id)
  }
  const late = b.filter(x => x.z > Math.min(1440, lim))
  return <div className="build">
    <section className="panel"><div className="head"><h2>{tab === 'weekday' ? 'A work day' : 'A day off'}</h2><div className="row">
      {tab === 'weekend' && <button type="button" className="quiet" onClick={() => set(r.weekday.filter(x => !JOB.test(x.t) && cat(x.t) !== 'travel').map(x => ({ ...x, id: rid() })))}>Copy work day, no work</button>}
      <button type="button" className="quiet" disabled={!past.length} onClick={() => { const p = past[past.length - 1]; setPast(past.slice(0, -1)); setUI({ draft: { ...ui.draft, plan: { ...r, [tab]: p } } }) }}><Sym n="undo" />Undo</button></div></div>
      <p className="soft">Drag to move, pull the bottom edge to stretch, tap to edit.</p>
      {late.length > 0 && <div className="warn" role="alert"><p><b>{late.map(x => x.t).join(', ')}</b> {late.length > 1 ? 'run' : 'runs'} past {clock(lim)}, into your 8 hours of sleep.</p><button type="button" className="main" onClick={() => { const f = fit(b, Math.min(1440, lim)); set(f.b); say(f.dropped.length ? `Fitted. No room for ${f.dropped.join(', ')}.` : 'Fitted before bedtime.') }}><Sym n="magic" />Fit it for me</button></div>}
      <Timeline b={b} wake={b[0]?.a ?? 420} night={night} scale={1.25} fresh={fresh} onOpen={setOpen} onMove={(o, a, z) => set(place(b, { ...o, a, z }))} /></section>
    <aside><section className="panel"><h2 className="with"><Sym n="add" size={24} />Add to your day</h2><div className="tray">{TRAY.filter(([t]) => !b.some(x => x.t === t)).map(([t, m, near]) => <button key={t} type="button" style={{ ['--c' as string]: CATS[cat(t)][1] }} onClick={() => addOne(t, m, near)}><Art t={t} /><span><b>{t}</b>{span(m)}</span></button>)}</div>
      <form className="own" onSubmit={e => { e.preventDefault(); if (!own.trim()) return; const t = readTask(own); if (t.start != null) { const n = { id: rid(), t: t.t, a: t.start, z: Math.min(1440, t.start + t.m) }; set(place(b, n)); setFresh(n.id) } else addOne(t.t, t.m, 1200); setOwn('') }}><label htmlFor="own">Something else</label><input id="own" value={own} maxLength={80} placeholder="Guitar 30 min, or Guitar 8pm" onChange={e => setOwn(e.target.value)} /><button className="main"><Sym n="add" />Add</button></form></section>
      <Paste onUse={nb => set(nb)} /></aside>
    {open && <Edit key={open.id} o={open} close={() => setOpen(null)} save={n => { set(place(b, n)); setFresh(n.id) }} remove={() => set(b.filter(x => x.id !== open.id))} />}
  </div>
}
function Edit({ o, close, save, remove }: { o: Block; close: () => void; save: (b: Block) => void; remove: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [t, setT] = useState(o.t), [[a, z], setR] = useState([o.a, o.z]), [err, setErr] = useState('')
  useEffect(() => showEdit(ref.current), [])
  return <dialog ref={ref} className="edit" aria-label={`Edit ${o.t}`} onClose={close} onClick={e => { if (e.target === ref.current) close() }}><form onSubmit={e => { e.preventDefault(); if (z <= a) return setErr('The end must be after the start.'); save({ ...o, t: t.trim() || 'Busy', a, z }); close() }}>
    <EditHead t={t.trim() || 'Busy'} a={a} z={z} close={close} />
    <div className="ebody"><label>What<input id="e-t" value={t} maxLength={80} onChange={e => setT(e.target.value)} /></label>
      <TimeRange a={a} z={z} set={(x, y) => { setR([x, y]); setErr('') }} /></div>
    <footer>{err && <p className="hot" role="alert">{err}</p>}<button type="button" className="drop" onClick={() => { remove(); close() }}><Sym n="bin" />Remove</button><button className="main"><Sym n="save" />Save</button></footer></form></dialog>
}
function Paste({ onUse }: { onUse: (b: Block[]) => void }) {
  const [text, setText] = useState(''), r = readDay(text)
  return <details className="panel"><summary>Already have it written down?</summary><p className="soft gapt">Paste it here, one thing per line with its time. It replaces the day on screen.</p>
    <textarea id="paste" className="gapt" rows={5} aria-label="Your day as text" value={text} onChange={e => setText(e.target.value)} placeholder={'7:00-7:45 Gym\n9am-6pm Work\n1-2 Lunch'} />
    <button type="button" className="main gapt" disabled={!r.b.length} onClick={() => {
      onUse(r.b.map(x => ({ ...x, id: rid() }))); setText('')
      if (r.loose.length) { setLater([...later(), ...r.loose.map(l => { const t = readTask(l.line); return { id: uid(), text: l.line, t: t.t, m: t.m, timing: t } })]); say(`${r.loose.length} without a clear time went to your waiting list.`) }
    }}>Use {r.b.length || ''} {r.b.length === 1 ? 'thing' : 'things'}</button></details>
}
