'use client'
import { useEffect, useRef, useState } from 'react'
import { clock, nowMin, span, today, type Block } from '@/lib/time'
import { bed, blocks, change, day, setDay, setUI, wake } from '@/lib/store'
import { isNap } from '@/lib/energy'
import { isTask, steps, taskKey } from '@/lib/tasks'
import { begin, limit, miss, started, tick } from './hooks'
import { Art } from './Art'
import { Steps } from './Steps'
import { TimeRange } from './TimeStep'
import { Sym } from './Sym'

/** The top of an editing window: what it is, when it is, and a way out. */
export function EditHead({ t, a, z, close }: { t: string; a: number; z: number; close: () => void }) {
  return <header><Art t={t} /><div><h2 tabIndex={-1}>{t}</h2><p className="soft">{clock(a)} – {clock(z)}{z > a && ` · ${span(z - a)}`}</p></div>
    <button type="button" className="x" aria-label="Close" onClick={close}><Sym n="x" size={18} /></button></header>
}
/** Opens on the title, so no button looks picked before you choose one. */
export function showEdit(d: HTMLDialogElement | null) { d?.showModal(); d?.querySelector<HTMLElement>('h2')?.focus() }

/** Change one thing in a day. */
export function Editor({ k, o }: { k: string; o: Block }) {
  const ref = useRef<HTMLDialogElement>(null), [t, setT] = useState(o.t), [[a, z], setR] = useState([o.a, o.z]), [err, setErr] = useState(''), [did, setDid] = useState(o.i ?? '')
  useEffect(() => showEdit(ref.current), [])
  const close = () => setUI({ open: null })
  const active = day(k).nap?.id === o.id
  const save = (e: React.FormEvent) => {
    e.preventDefault(); const s = a, f = z
    if (day(k).nap?.id === o.id) return setErr('End the nap before editing it.')
    if (day(k).wakeAt != null && s < wake(k) && s !== o.a) return setErr('Choose a time after the planned wake-up.')
    if (f <= s) return setErr('The end must be after the start.')
    if ((s !== o.a || f !== o.z) && blocks(k).some(b => b.id !== o.id && b.a < f && b.z > s)) return setErr('That overlaps another activity. Choose a free time.')
    // someone who already chose to stay up late can still rename it
    if (f > bed(k) && (s !== o.a || f !== o.z)) { if (k >= today()) return setUI({ open: null, thief: { k, id: o.id, t: t.trim() || 'Busy', a: s, z: f, ...(o.x ? { i: did.trim() } : {}) } }); return setErr(`That cuts into your planned sleep. Finish by ${clock(bed(k))}.`) }
    const name = t.trim() || 'Busy'; close(); change(() => { setDay(k, blocks(k).map(b => b.id === o.id ? { ...b, t: name, a: s, z: f, ...(o.x ? { i: did.trim() || undefined } : {}) } : b)) }, `${name} updated.`)
  }
  const live = k === today() && !o.d && !o.x
  return <dialog ref={ref} className="edit" aria-label={`Edit ${o.t}`} onClose={close} onClick={e => { if (e.target === ref.current) close() }}><form onSubmit={save}>
    <EditHead t={t.trim() || 'Busy'} a={a} z={z} close={close} />
    <div className="ebody">
      {active && <p className="soft">This nap timer is running. Close this editor and use End nap to log it.</p>}
      {!active && started(k, o) && <div className="didit" role="group" aria-label="Did you do it?"><button type="button" className="yes" aria-pressed={!!o.d} onClick={() => tick(k, o.id, !o.d)}><Sym n="done" solid={!!o.d} />Did it</button><button type="button" className="no" aria-pressed={!!o.x} onClick={() => { close(); miss(k, o, !o.x) }}><Sym n="miss" solid={!!o.x} />Missed it</button></div>}
      {o.x && <label>What did you do instead?<input id="e-i" value={did} maxLength={80} placeholder="Stayed late at work" onChange={e => setDid(e.target.value)} /></label>}
      <label>What<input id="e-t" disabled={active || isNap(o)} value={t} maxLength={80} onChange={e => setT(e.target.value)} /></label>
      <TimeRange a={a} z={z} set={(x, y) => { setR([x, y]); setErr('') }} />
      {(isTask(o) || steps(o.t, taskKey(o, k)).length > 0) && <Steps t={o.t} id={taskKey(o, k)} />}
      <div className="also">{live && !active && <button type="button" disabled={isNap(o) && (nowMin() < o.a || nowMin() >= o.z)} onClick={() => begin(o)}><Sym n="timer" />{isNap(o) ? 'Start nap' : 'Start ' + span(limit(o)) + ' timer'}</button>}
        <button type="button" disabled={active || isNap(o)} onClick={() => setUI({ open: null, ask: { task: { t: o.t, m: o.z - o.a, k: null, start: null, lo: 0, hi: 1440 }, skip: o.id, day: k } })}><Sym n="find" />Find another time</button></div>
    </div>
    <footer>{err && <p className="hot" role="alert">{err}</p>}
      <button type="button" className="drop" disabled={active} onClick={() => { if (day(k).nap?.id === o.id) return; close(); change(() => setDay(k, blocks(k).filter(b => b.id !== o.id)), `${o.t} removed from this day.`) }}><Sym n="bin" />Remove</button>
      <button className="main" disabled={active}><Sym n="save" />Save</button></footer>
  </form></dialog>
}
