'use client'
import { prefs } from '@/lib/store'
import { useCallback, useEffect, useRef, useState } from 'react'
import { clock, span, type Block } from '@/lib/time'
import { Art } from './Art'
import { Me } from './Me'
import { Sym } from './Sym'

type Props = { b: Block[]; wake: number; night: number; sleepMinutes: number; now: number; started: (o: Block) => boolean; onOpen: (o: Block) => void; onDone: (o: Block) => void; onMiss: (o: Block) => void }
/** The day as a row of prints. The clock follows the scroll, and the slider jumps to any time. */
export function DayRail({ b, wake, night, sleepMinutes, now, started, onOpen, onDone, onMiss }: Props) {
  const first = b[0]?.a ?? wake
  const sleepStart = Math.max(night, ...b.map(o => o.z))
  const remaining = Math.max(0, night + sleepMinutes - sleepStart)
  const end = Math.max(sleepStart, first + 5)
  const initial = now < 0 ? first : Math.min(end, Math.max(now, b.find(o => o.z > now)?.a ?? sleepStart))
  const ref = useRef<HTMLOListElement>(null), [at, setAt] = useState(initial), grab = useRef<{ x: number; left: number; on: boolean } | null>(null), last = useRef({ x: 0, still: 0 })
  useEffect(() => {
    const scroll = last.current
    return () => clearTimeout(scroll.still)
  }, [])
  // the rider turns around when you go back in time
  const [was, setWas] = useState(at), [back, setBack] = useState(false); if (at !== was) { setWas(at); setBack(at < was) }
  const stops = [...b.map(o => ({ a: o.a, z: o.z })), { a: sleepStart, z: Math.max(sleepStart, night + sleepMinutes) }]
  /** Where the middle of each card sits, so scroll and time can be turned into each other. */
  const mids = useCallback(() => [...ref.current!.children].map(c => (c as HTMLElement).offsetLeft + (c as HTMLElement).offsetWidth / 2), [])
  const show = useCallback((m: number, smooth = true) => {
    const el = ref.current; if (!el || !el.children.length) return
    const x = mids(), i = Math.max(0, stops.findLastIndex(s => s.a <= m)), n = stops[i + 1], f = n ? Math.min(1, Math.max(0, (m - stops[i].a) / Math.max(1, n.a - stops[i].a))) : 0
    el.scrollTo({ left: x[i] + (n ? (x[i + 1] - x[i]) * f : 0) - el.clientWidth / 2, behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'auto' })
  }, [b]) // eslint-disable-line
  useEffect(() => { show(initial, false) }, []) // eslint-disable-line
  const scrolled = () => {
    const el = ref.current!, x = mids(), c = el.scrollLeft + el.clientWidth / 2, i = Math.max(0, x.findLastIndex(v => v <= c)), n = stops[i + 1]
    // the first and last cards cannot reach the middle, so the edges of the scroll stand for the ends of the day
    const m = el.scrollLeft < 2 ? stops[0].a : el.scrollLeft > el.scrollWidth - el.clientWidth - 2 ? end : n ? stops[i].a + (n.a - stops[i].a) * Math.min(1, Math.max(0, (c - x[i]) / (x[i + 1] - x[i]))) : end
    setAt(Math.min(end, Math.max(first, Math.round(m / 5) * 5)))
    // cards lean into the motion and stand up again when it stops
    el.style.setProperty('--lean', `${Math.max(-5, Math.min(5, (el.scrollLeft - last.current.x) / 9))}deg`); last.current.x = el.scrollLeft
    clearTimeout(last.current.still); last.current.still = window.setTimeout(() => el.style.setProperty('--lean', '0deg'), 90)
  }
  return <div className="railway">
    <div className="rhead"><strong>{clock(at)}</strong><div className="row"><button type="button" aria-label="Earlier in the day" onClick={() => ref.current?.scrollBy({ left: -ref.current.clientWidth * .7, behavior: prefs().reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}><Sym n="prev" /></button><button type="button" aria-label="Later in the day" onClick={() => ref.current?.scrollBy({ left: ref.current.clientWidth * .7, behavior: prefs().reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}><Sym n="next" /></button></div></div>
    <ol ref={ref} className="prints" onScroll={scrolled}
      onPointerDown={e => { if (e.pointerType === 'mouse' && !e.button) grab.current = { x: e.clientX, left: ref.current!.scrollLeft, on: false } }}
      onPointerMove={e => { const g = grab.current; if (!g) return; if (!e.buttons) { grab.current = null; return } if (Math.abs(e.clientX - g.x) > 6) g.on = true; if (g.on) ref.current!.scrollLeft = g.left - (e.clientX - g.x) }}
      onPointerLeave={() => { grab.current = null }} onDragStart={e => e.preventDefault()}
      onClickCapture={e => { if (grab.current?.on) { e.preventDefault(); e.stopPropagation() } grab.current = null }}>
      {b.map(o => { const live = o.a <= now && o.z > now
        return <li key={o.id} className={`${o.d ? 'is-done' : o.x ? 'is-missed' : ''} ${live ? 'is-live' : ''}`}>
          <button type="button" className="print" onClick={() => onOpen(o)}><Art t={o.t} />{(o.d || o.x) && <Me key={o.d ? 'd' : 'x'} p={o.d ? 'ok' : 'sad'} className="sticker" />}{(live || o.d || o.x) && <em>{o.d ? 'Done' : o.x ? 'Missed' : 'Now'}</em>}<b>{o.t}</b>{o.x && o.i ? <span>Instead: {o.i}</span> : <span>{clock(o.a)}, {span(o.z - o.a)}</span>}</button>
          {started(o) && !o.d && !o.x && <div className="row"><button type="button" className="mark" aria-label={`${o.t}: did it`} onClick={() => onDone(o)}><Sym n="done" /></button><button type="button" className="mark" aria-label={`${o.t}: missed it`} onClick={() => onMiss(o)}><Sym n="miss" /></button></div>}</li> })}
      <li><div className="print"><span className="art bedart"><Me p="bed" /></span><b>Sleep</b><span>{clock(Math.min(sleepStart, night + sleepMinutes))}{sleepStart >= 1440 ? ' next day' : ''}, {span(remaining)}</span></div></li>
    </ol>
    <div className="scrub"><div className="ticks" aria-hidden="true">{b.map(o => <i key={o.id} className={o.d ? 'on' : ''} style={{ left: `${(o.a - first) / (end - first) * 100}%`, width: `${(o.z - o.a) / (end - first) * 100}%` }} />)}<Me p="ride" className={`rider ${back ? 'back' : ''}`} style={{ left: `${Math.min(100, Math.max(0, (at - first) / (end - first) * 100))}%` }} /></div>
      <input type="range" min={first} max={end} step={1} value={Math.min(end, Math.max(first, at))} aria-label="Jump to a time" aria-valuetext={clock(at)} onChange={e => { setAt(+e.target.value); show(+e.target.value, false) }} /></div>
  </div>
}
