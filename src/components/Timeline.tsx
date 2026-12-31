'use client'
import { Walker } from './Walker'
import { isTask } from '@/lib/tasks'
import { TaskUmbrella, useDoneStamp } from './PlannerScenes'
import { prefs } from '@/lib/store'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { clock, span, type Block } from '@/lib/time'
import { cat, CATS } from '@/lib/engine'
import { ROOM, scale } from '@/lib/scale'
import { useUnit } from './hooks'
import { Icon } from './Icon'
import { dragViewport } from './UX'

const SNAP = 5
const short = (a: number, z: number) => `${a % 1440 < 720 === z % 1440 < 720 ? clock(a).slice(0, -3) : clock(a)} – ${clock(z)}`
type Props = { b: Block[]; wake: number; night: number; sleepMinutes?: number; now?: number; scale?: number; fresh?: string | null; onOpen: (o: Block) => void; onMove: (o: Block, a: number, z: number) => void; onTick?: (o: Block, on: boolean) => void; onMiss?: (o: Block, on: boolean) => void; /** when to offer the cross, and when it is over */ started?: (o: Block) => boolean; ended?: (o: Block) => boolean; /** where it would really land, or null when it cannot go there; shown before it is dropped */ aim?: (o: Block, a: number, z: number) => { a: number; z: number } | null }

/** How near the edge of the screen a held block makes the page scroll, and how fast at most, in pixels per second. */
const EDGE = 110, FAST = 1100, HOLD = 280
type Grab = { o: Block; size: boolean; on: boolean; el: HTMLElement; id: number; /** where the finger is, and where it went down */ at: number; y0: number; /** the furthest it has been, to know which way it is going */ min: number; max: number; /** from the edge of the block to the finger */ off: number; h: string; raf: number; t: number; wait: number }

/** A day drawn to scale. Drag a block to move it, its bottom edge to stretch it, tap to edit. On a touch screen the grip drags at once and the block itself after a short hold. */
export function Timeline({ b, wake, night, sleepMinutes = 480, now = -1, scale: per = 1.3, fresh, onOpen, onMove, onTick, onMiss, started, ended, aim }: Props) {
  const [drag, setDrag] = useState<{ id: string; a: number; z: number } | null>(null), g = useRef<Grab | null>(null), line = useRef<HTMLDivElement>(null), goal = useRef<{ a: number; z: number } | null>(null), land = useRef<{ id: string; top: number } | null>(null), quiet = useRef(0)
  const carrier = useRef<HTMLSpanElement>(null)
  const u = useUnit()
  const from = Math.floor(Math.min(wake, ...b.map(x => x.a)) / 60) * 60, to = Math.max(Math.min(night, 1440), ...b.map(x => x.z)), { y, minute } = scale(b, from, to, per * u, ROOM * u)
  // the block sits under the finger, wherever the page has scrolled to; only its goal moves in steps of 5 minutes
  const follow = () => {
    const s = g.current, box = line.current?.getBoundingClientRect(); if (!s || !box) return
    const edge = s.at - box.top - s.off, snap = (v: number) => Math.round(minute(v) / SNAP) * SNAP, len = s.o.z - s.o.a, a = s.size ? s.o.a : Math.min(1440 - len, Math.max(0, snap(edge))), z = s.size ? Math.min(1440, Math.max(s.o.a + 5, snap(edge))) : a + len
    if (s.size) s.el.style.height = `${Math.max(20, edge - y(s.o.a))}px`; else s.el.style.transform = `translateY(${edge - y(s.o.a)}px)`
    if (!s.size && carrier.current) {
      const hand = carrier.current
      hand.style.transform = `translate(${s.el.offsetLeft - hand.offsetWidth * .88}px,${edge + Math.min(18, s.el.offsetHeight / 2) - hand.offsetHeight * .325}px)`
      hand.style.visibility = 'visible'
    }
    if (goal.current?.a !== a || goal.current.z !== z) { goal.current = { a, z }; setDrag({ id: s.o.id, a, z }) }
  }
  const step = useRef(follow); useEffect(() => { step.current = follow })
  const loop = (t: number) => {
    const s = g.current, box = line.current?.getBoundingClientRect(); if (!s?.on || !box) return
    const { top, bottom } = dragViewport(), zone = Math.min(EDGE, Math.max(1, (bottom - top) / 4)), up = top + zone - s.at, low = s.at - (bottom - zone), dt = Math.min(50, t - s.t) / 1000; s.t = t
    const pull = up > 0 && s.at < s.max - 6 && box.top < top + 12 ? -up : low > 0 && s.at > s.min + 6 && box.bottom > bottom - 12 ? low : 0
    if (pull) scrollBy({ top: Math.sign(pull) * Math.ceil(FAST * Math.min(1, Math.abs(pull) / zone) ** 1.6 * dt), behavior: 'instant' })
    step.current(); s.raf = requestAnimationFrame(loop)
  }
  const lift = () => { const s = g.current; if (!s || s.on) return; s.on = true; s.min = s.max = s.at; s.t = performance.now(); try { s.el.setPointerCapture(s.id) } catch { /* the finger is already gone */ } s.raf = requestAnimationFrame(loop) }
  const down = (e: React.PointerEvent, o: Block, size: boolean) => {
    if (e.button || !e.isPrimary || g.current || (e.target as Element).closest('input')) return
    e.stopPropagation()
    const el = (e.currentTarget as Element).closest<HTMLElement>('.blk')!, box = line.current!.getBoundingClientRect(), now = e.pointerType === 'mouse' || !!(e.target as Element).closest('.grip,.size')
    g.current = { o, size, on: false, el, id: e.pointerId, at: e.clientY, y0: e.clientY, min: e.clientY, max: e.clientY, off: e.clientY - box.top - y(size ? o.z : o.a), h: el.style.height, raf: 0, t: 0, wait: now ? 0 : window.setTimeout(() => { lift(); navigator.vibrate?.(12) }, HOLD) }
    if (now) el.setPointerCapture(e.pointerId)
  }
  const drift = (e: React.PointerEvent) => {
    const s = g.current; if (!s || e.pointerId !== s.id) return
    s.at = e.clientY; s.min = Math.min(s.min, s.at); s.max = Math.max(s.max, s.at)
    if (s.on || Math.abs(s.at - s.y0) < 6) return
    if (s.wait) { clearTimeout(s.wait); g.current = null } else lift() // moving before the hold is over scrolls the page
  }
  const drop = (keep: boolean) => {
    const s = g.current, to = goal.current; g.current = goal.current = null; if (!s) return
    clearTimeout(s.wait); cancelAnimationFrame(s.raf)
    if (!s.on) { if (keep && !s.wait) onOpen(s.o); return }
    if (carrier.current) carrier.current.style.visibility = 'hidden'
    quiet.current = Date.now() + 400; land.current = { id: s.o.id, top: s.el.getBoundingClientRect().top }
    s.el.style.transform = ''; s.el.style.height = s.h; setDrag(null)
    if (keep && to && (to.a !== s.o.a || to.z !== s.o.z)) onMove(s.o, to.a, to.z)
  }
  // it glides from the finger to its place, also when it has to go back
  useLayoutEffect(() => {
    const l = land.current; if (!l || drag) return; land.current = null
    const el = line.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(l.id)}"]`), by = el ? l.top - el.getBoundingClientRect().top : 0
    if (el && Math.abs(by) > 1 && !prefs().reduceMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1)' })
  })
  const end = useRef(drop); useEffect(() => { end.current = drop })
  useEffect(() => {
    const cancel = () => { if (g.current) end.current(false) }
    window.addEventListener('blur', cancel)
    const el = line.current!, still = (e: TouchEvent) => { if (g.current?.on && e.cancelable) e.preventDefault() }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && g.current?.on) { e.preventDefault(); end.current(false) } }, menu = (e: Event) => { if (g.current) e.preventDefault() }
    el.addEventListener('touchmove', still, { passive: false }); el.addEventListener('contextmenu', menu); addEventListener('keydown', esc)
    return () => { window.removeEventListener('blur', cancel); el.removeEventListener('touchmove', still); el.removeEventListener('contextmenu', menu); removeEventListener('keydown', esc); if (g.current) { clearTimeout(g.current.wait); cancelAnimationFrame(g.current.raf); g.current = null } }
  }, [])
  const slept = Math.max(0, sleepMinutes - Math.max(0, Math.max(0, ...b.map(x => x.z)) - night))
  const hours = []; for (let h = from; h < to; h += 60) hours.push(h)
  const held = drag && b.find(o => o.id === drag.id), at = !held || !aim || drag.a === held.a && drag.z === held.z ? drag : aim(held, drag.a, drag.z), fits = !!at, spot = at ?? drag
  const { stamp, mark } = useDoneStamp()
  return <div ref={line} className={`line ${drag ? 'moving' : ''}`} style={{ height: y(to) + 64 * u }}>
    {mark}
    {drag && <span className="timeline-carrier" ref={carrier} aria-hidden="true"><Walker action="carry" /></span>}
    {hours.map(h => <div key={h} className="hour" style={{ top: y(h) }}><span>{clock(h).replace(':00', '')}</span></div>)}
    {drag && <div className={`slot ${fits ? '' : 'no'}`} aria-hidden="true" style={{ top: y(spot!.a), height: Math.max(20, y(spot!.z) - y(spot!.a) - 3) }}></div>}
    {b.map((o, i) => { const m = drag?.id === o.id ? { ...o, a: spot!.a, z: spot!.z } : o, len = m.z - m.a, over = b.slice(0, i).some(x => x.z > o.a), px = y(o.z) - y(o.a)
      return <div key={o.id} data-id={o.id} className={`blk ${o.d ? 'done' : o.x ? 'missed' : ended?.(o) ? 'ended' : ''} ${drag?.id === o.id ? fits ? 'drag' : 'drag no' : ''} ${px < 54 * u ? 'tiny' : ''} ${fresh === o.id ? 'fresh' : ''} ${o.z > night ? 'late' : ''} ${now >= o.a && now < o.z ? 'live' : ''}`} style={{ top: y(o.a), height: Math.max(20, px - 3), ['--c' as string]: CATS[cat(o.t)][1], ...(over ? { left: '45%' } : {}) }}
        onPointerDown={e => down(e, o, false)} onPointerMove={drift} onPointerUp={() => drop(true)} onPointerCancel={() => drop(false)}>
        {onTick && <input type="checkbox" checked={!!o.d} aria-label={`${o.t} done`} onChange={e => { if (e.target.checked) stamp(e.currentTarget); onTick(o, e.target.checked) }} />}
        {onMiss && (o.x || started?.(o)) && <input type="checkbox" className="no" checked={!!o.x} aria-label={`${o.t} missed`} title="Missed it" onChange={e => onMiss(o, e.target.checked)} />}
        {!o.d && !o.x && isTask(o) && ended?.(o) ? <TaskUmbrella /> : <Icon t={o.t} size={px < 24 * u ? 13 : px < 54 * u ? 17 : 22} />}<button type="button" onClick={e => { if (Date.now() < quiet.current) return; if (!e.detail || (e.nativeEvent as PointerEvent).pointerType !== 'mouse') onOpen(o) }}><b>{o.t}</b><span className="full">{drag?.id === o.id && !fits ? drag.z > night ? 'Past bedtime' : 'No room there' : o.x && o.i && px < 78 * u ? '' : short(m.a, m.z)}</span>{o.x && o.i && <span className="did">Instead: {o.i}</span>}{!(o.x && o.i) && <span className="brief" aria-hidden="true">{drag?.id === o.id && !fits ? drag.z > night ? 'Bedtime' : 'No room' : clock(m.a)}</span>}</button>
        {!ended?.(o) && <span className="grip" aria-hidden="true" />}<span className="size" aria-hidden="true" onPointerDown={e => down(e, o, true)} />
      </div> })}
    <div className="blk night" style={{ top: y(to) + 4, height: 56 * u }}><b>😴 Sleep, {slept === 480 ? '8 hours' : span(slept)}</b><span>{clock(night + sleepMinutes - slept)}{night + sleepMinutes - slept >= 1440 ? ' next day' : ''} – {clock(night + sleepMinutes)}</span></div>
    {now >= from && now <= to && <div id="now" style={{ top: y(now) }} />}
  </div>
}
