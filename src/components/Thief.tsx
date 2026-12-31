'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { add, clock, fmt, span, today } from '@/lib/time'
import { blocks, change, cheer, say, setUI } from '@/lib/store'
import { settleLate, stolen, ways, type Late } from '@/lib/thief'
import type { Pose } from '@/lib/me'
import { showEdit } from './Editor'
import { Me } from './Me'
import { Sym } from './Sym'

/** The bedtime thief: something wants to run past bedtime, and he shows up in pyjamas to count the hours. */
export function Thief(l: Late) {
  // worked out once, so the numbers hold still while the window is open
  const [s] = useState(() => stolen(l.k, l.z)), [w] = useState(() => ways(l)), [own] = useState(() => blocks(l.k).find(b => b.id === l.id)), ref = useRef<HTMLDialogElement>(null), [mood, setMood] = useState<Pose | null>(null)
  useEffect(() => showEdit(ref.current), [])
  const router = useRouter(), m = l.z - l.a, day = (k: string) => k === add(today(), 1) ? 'Tomorrow' : fmt(k, { weekday: 'long' }), same = w.early != null && own?.a === w.early && own.z - own.a === m
  const close = () => setUI({ thief: null }), feel = (p: Pose) => ({ onPointerEnter: () => setMood(p), onPointerLeave: () => setMood(null), onFocus: () => setMood(p), onBlur: () => setMood(null) })
  const go = (k: string, a: number, z: number, late?: boolean) => {
    let ok = false; change(() => { ok = settleLate(l, k, a, z) }, `${l.t} is ${k === l.k ? '' : `on ${fmt(k, { weekday: 'long' })}, `}${clock(a)} to ${clock(Math.min(1440, z))}.`)
    if (!ok) { say('That time overlaps a protected activity. Choose another time.'); return }
    close(); if (late) cheer('Fine. But I am going to bed. Good night. 😴', 'pjsleepy'); else cheer('My sleep is safe. Thank you! 💤', 'pjhappy')
  }
  if (!s) return <dialog ref={ref} className="splurge thief" onCancel={e => { e.preventDefault(); close() }}><div className="talk"><p>The activity cannot extend past midnight. Choose another time.</p><button className="main" onClick={close}>Close</button></div></dialog>
  const out = [w.early != null && { t: same ? `Leave it at ${clock(w.early)}` : `Do it at ${clock(w.early)}`, f: () => go(l.k, w.early!, w.early! + m) }, w.next && { t: `${day(w.next.k)} at ${clock(w.next.a)}`, f: () => go(w.next!.k, w.next!.a, w.next!.a + m) }, w.stop && !(w.early != null && w.next) && { t: `Stop at ${clock(w.stop)}`, f: () => go(l.k, l.a, w.stop!) }].filter(x => !!x)
  // a full evening: look for a place on any day
  if (!out.length) out.push({ t: 'Find another time', f: () => { setUI({ thief: null, ask: { task: { t: l.t, m, k: null, start: null, lo: 0, hi: 1440 }, ...(own ? { skip: own.id, day: l.k } : { text: l.t }) } }); if (location.pathname !== '/') router.push('/') } })
  return <dialog ref={ref} className="splurge thief" aria-label={`${l.t} runs past your bedtime`} onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === ref.current) close() }}>
    <div className="stagebox"><i className="moon" aria-hidden="true" /><span className="zs" aria-hidden="true"><b>z</b><b>z</b><b>Z</b></span><Me key={mood ?? ''} p={mood ?? (s.lost >= 120 ? 'pjangry' : 'pjsleepy')} /></div>
    <div className="talk"><button type="button" className="shut" aria-label="Close" onClick={close}><Sym n="x" size={18} /></button><h2 tabIndex={-1}>Who is stealing my sleep?</h2>
      <p>{l.t} would end at {clock(l.z)}. Bedtime is {clock(s.bed)}, so {span(s.lost)} of sleep would be gone.</p>
      <div><div className="sleepbar" role="img" aria-label={`${span(s.left)} of sleep left out of ${span(s.total)}`}>{Array.from({ length: 8 }, (_, i) => { const n = Math.min(1, Math.max(0, s.lost / s.total * 8 - i)); return <i key={i} className={n ? 'gone' : ''} style={{ ['--gone' as string]: `${n * 100}%` }} /> })}</div>
        <div className="gapkeys"><span>{clock(s.bed)}</span><span>{s.left ? `${span(s.left)} left of ${span(s.total)}` : 'No planned sleep left'}</span><span>{clock(s.up)}</span></div></div>
      {s.lost >= 15 && s.nights > 1 && <p className="perday">{s.nights} evenings like this cost you a whole night.</p>}
      <div className="row">{out.map((x, i) => <button key={x.t} className={i ? 'quiet' : 'main'} {...feel('pjhappy')} onClick={x.f}>{x.t}</button>)}
        {l.a < 1440 && <button className="quiet" {...feel('pjangry')} onClick={() => go(l.k, l.a, l.z, true)}>{l.z > 1440 ? 'Do it until midnight' : 'Do it anyway'}</button>}</div></div>
  </dialog>
}
