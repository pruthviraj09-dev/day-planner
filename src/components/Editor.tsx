'use client'
import { useEffect, useRef, useState } from 'react'
import { clock, span, today, type Block } from '@/lib/time'
import { bed, blocks, change, setDay, setUI } from '@/lib/store'
import { isTask, renameSteps, steps } from '@/lib/tasks'
import { begin, limit, miss, started, tick } from './hooks'
import { Icon } from './Icon'
import { Steps } from './Steps'
import { TimeRange } from './TimeStep'
import { Sym } from './Sym'

/** Change one thing in a day. */
export function Editor({ k, o }: { k: string; o: Block }) {
  const ref = useRef<HTMLDialogElement>(null), [t, setT] = useState(o.t), [[a, z], setR] = useState([o.a, o.z]), [err, setErr] = useState(''), [did, setDid] = useState(o.i ?? '')
  useEffect(() => { ref.current?.showModal() }, [])
  const close = () => setUI({ open: null })
  const save = (e: React.FormEvent) => {
    e.preventDefault(); const s = a, f = z
    if (f <= s) return setErr('The end must be after the start.')
    if (f > bed(k)) return setErr(`That cuts into your 8 hours of sleep. Finish by ${clock(bed(k))}.`)
    const name = t.trim() || 'Busy'; close(); change(() => { if (isTask(o)) renameSteps(o.t, name); setDay(k, blocks(k).map(b => b.id === o.id ? { ...b, t: name, a: s, z: f, ...(o.x ? { i: did.trim() || undefined } : {}) } : b)) }, `${name} updated.`)
  }
  return <dialog ref={ref} onClose={close} onClick={e => { if (e.target === ref.current) close() }}><form onSubmit={save}>
    <h2 className="with"><Icon t={o.t} size={26} />{o.t}</h2>
    {started(k, o) && <div className="row" role="group" aria-label="Did you do it?"><button type="button" className="quiet" aria-pressed={!!o.d} onClick={() => tick(k, o.id, !o.d)}><Sym n="done" />Did it</button><button type="button" className="quiet" aria-pressed={!!o.x} onClick={() => { close(); miss(k, o, !o.x) }}><Sym n="miss" />Missed it</button></div>}
    {o.x && <label>What did you do instead?<input id="e-i" value={did} maxLength={80} placeholder="Stayed late at work" onChange={e => setDid(e.target.value)} /></label>}
    <label>What<input id="e-t" value={t} maxLength={80} onChange={e => setT(e.target.value)} /></label>
    <TimeRange a={a} z={z} set={(x, y) => { setR([x, y]); setErr('') }} />
    {(isTask(o) || steps(o.t).length > 0) && <Steps t={o.t} />}
    {err && <p className="hot" role="alert">{err}</p>}
    <div className="row"><button className="main"><Sym n="save" />Save</button>{k === today() && !o.d && !o.x && <button type="button" className="quiet" onClick={() => begin(o)}>Start a {span(limit(o))} timer</button>}
      <button type="button" className="quiet" onClick={() => setUI({ open: null, ask: { task: { t: o.t, m: o.z - o.a, k: null, start: null, lo: 0, hi: 1440 }, skip: o.id, day: k } })}><Sym n="find" />Find another time</button>
      <button type="button" className="quiet" onClick={() => { close(); change(() => setDay(k, blocks(k).filter(b => b.id !== o.id)), `${o.t} removed from this day.`) }}><Sym n="bin" />Remove</button>
      <button type="button" className="quiet" onClick={close}>Close</button></div>
  </form></dialog>
}
