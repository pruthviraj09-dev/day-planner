'use client'
import { useEffect, useRef, useState } from 'react'
import type { Pose } from '@/lib/me'
import { Me } from './Me'
import { Walker } from './Walker'

export function PlannerLoading({ opening = false }: { opening?: boolean }) {
  return <div className="opening" role="status">
    <div aria-hidden="true" className="planner-track">
      <span><Walker look="" /></span>
    </div>
    {opening ? 'Opening your planner…' : 'Fetching your page…'}
  </div>
}

export function PageCrossing({ path }: { path: string }) {
  // Only play on a change of route, never on initial hydration or clock ticks.
  const [firstPath, setFirstPath] = useState<string | null>(path)
  if (firstPath !== null) {
    if (path === firstPath) return null
    setFirstPath(null)
  }
  return <div aria-hidden="true" key={path} className="page-crossing">
    <span><Walker /></span><span><Walker /></span>
  </div>
}

export function EmptyScene({ pose, children }: { pose: Pose; children: React.ReactNode }) {
  return <div className="empty-scene">
    <span aria-hidden="true"><Me p={pose} /></span>
    <p className="soft">{children}</p>
  </div>
}

export function useDoneStamp() {
  const [spot, setSpot] = useState<{ x: number; y: number; id: number } | null>(null)
  function stamp(target: Element) {
    if (document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = target.getBoundingClientRect()
    setSpot({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, id: performance.now() })
  }
  const mark = spot && <div aria-hidden="true" className="done-stamp" key={spot.id}
    style={{ left: `clamp(4rem, ${spot.x}px, 100% - 4rem)`, top: `clamp(5rem, ${spot.y}px, 100% - 2rem)` }}
    onAnimationEnd={event => { if (event.target === event.currentTarget) setSpot(null) }}>
    <Me p="smash" /><b>Done</b>
  </div>
  return { stamp, mark }
}

/** The hand travels with the knob when the native control changes. */
export function PushSwitch() {
  return <span className="push-switch" aria-hidden="true">
    <span className="push-track"><span className="push-knob"><Walker action="push" /></span></span>
  </span>
}

export function CalendarPull({ month }: { month: string }) {
  const [page, setPage] = useState({ month, previous: '' })
  if (page.month !== month) setPage({ month, previous: page.month })
  return <span className="calendar-pull" key={month} aria-hidden="true" data-pull={!!page.previous}>
    <Walker action="pull" month={month.slice(5)} previous={page.previous.slice(5)} />
  </span>
}

export function ChartClimb() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      el.dataset.visible = 'true'
      observer.disconnect()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return <span ref={ref} className="chart-climb" aria-hidden="true"
    onAnimationEnd={e => { if (e.target === e.currentTarget) e.currentTarget.hidden = true }}>
    <Walker action="climb" />
  </span>
}

export function TaskUmbrella() {
  return <span className="task-umbrella" role="img" aria-label="Overdue" title="Overdue">
    <Me p="umbrella" />
  </span>
}
