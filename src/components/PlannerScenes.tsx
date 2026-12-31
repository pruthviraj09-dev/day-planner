'use client'
import { useEffect, useRef, useState } from 'react'
import { srcOf, type Pose } from '@/lib/me'
import { wearing } from '@/lib/levels'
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

// Render outside the card so a visit never changes its positioning, child
// selectors, grid, or scroll area. Coordinates are relative to the viewport.
type Peek = { card: HTMLElement; top: boolean; left: number; y: number; size: number; radius: string }
const busy = () => document.hidden || !!document.querySelector('dialog[open],#focus,main .moving,.carried:not(.calendar-carrier),.calendar-carrier[data-active=true],.edge-runner[data-running],main [aria-busy=true]')

function corner(card: HTMLElement, top: boolean, size: number): Peek | null {
  if (!card.isConnected || card.closest('dialog,[inert],[aria-hidden=true],[aria-live]') || card.matches(':focus-within')) return null
  const box = card.getBoundingClientRect()
  const left = box.right - size, y = top ? box.top : box.bottom - size
  if (box.width < size * 3 || box.height < size * 1.5 || left < 0 || box.right > document.documentElement.clientWidth || y < 0 || y + size > innerHeight) return null
  // Check both axes for floating controls, sticky headers and clipped panels.
  const points = [.15, .5, .85]
  if (points.some(x => points.some(d => !card.contains(document.elementFromPoint(left + size * x, y + size * d))))) return null
  const overlaps = (r: DOMRect) => r.width > 0 && r.height > 0 && r.left < box.right && r.right > left && r.top < y + size && r.bottom > y
  const avoid = 'a,button,input,textarea,select,label,summary,img,svg,canvas,video,[role],[tabindex],.panel,.card,.line,.bars,.plot,.mbars,.prints,.ticks'
  for (const el of card.querySelectorAll(avoid)) if (overlaps(el.getBoundingClientRect())) return null
  const range = document.createRange()
  const texts = document.createTreeWalker(card, NodeFilter.SHOW_TEXT)
  while (texts.nextNode()) {
    if (!texts.currentNode.textContent?.trim()) continue
    range.selectNodeContents(texts.currentNode)
    if (Array.from(range.getClientRects()).some(overlaps)) return null
  }
  const style = getComputedStyle(card)
  if (style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.backgroundImage === 'none') return null
  return { card, top, left, y, size, radius: top ? style.borderTopRightRadius : style.borderBottomRightRadius }
}

function findPeek() {
  const size = 3.5 * parseFloat(getComputedStyle(document.documentElement).fontSize)
  const cards = Array.from(document.querySelectorAll<HTMLElement>('main :is(section,div,li,form):is(.panel,.card)'))
  while (cards.length) {
    const [card] = cards.splice(Math.floor(Math.random() * cards.length), 1)
    const spot = corner(card, false, size) ?? corner(card, true, size)
    if (spot) return spot
  }
  return null
}

export function Photobomb() {
  const [peek, setPeek] = useState<Peek | null>(null)
  const look = wearing()
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let timer: number, positionTimer: number, generation = 0, loading = false
    let current: Peek | null = null
    const observer = new MutationObserver(check)
    function clear() {
      generation++
      loading = false
      clearTimeout(timer)
      clearInterval(positionTimer)
      observer.disconnect()
      if (current) { current = null; setPeek(null) }
    }
    function schedule(delay: number) {
      clear()
      if (!document.hidden && !motion.matches) timer = window.setTimeout(visit, delay)
    }
    function dismiss() {
      if (current) schedule(45000 + Math.random() * 45000)
      else if (loading) schedule(12000)
    }
    function check() {
      if (!current) return
      const { card, top, size, left, y } = current
      const next = !busy() && corner(card, top, size)
      if (!next || next.left !== left || next.y !== y || next.radius !== current.radius) dismiss()
    }
    async function visit() {
      if (busy()) return schedule(12000)
      const token = generation
      loading = true
      // Decode both expressions before the animation clock starts.
      try {
        await Promise.all((['smirk', 'wink'] as const).map(p => {
          const image = new Image()
          image.src = srcOf(p, look)
          return image.decode()
        }))
      } catch {
        if (token === generation) schedule(45000)
        return
      }
      if (token !== generation) return
      loading = false
      const spot = !busy() && findPeek()
      if (!spot) return schedule(12000)
      current = spot
      setPeek(spot)
      observer.observe(spot.card, { childList: true, characterData: true, subtree: true })
      observer.observe(document.body, { childList: true })
      // A sibling expanding or a font settling can move an otherwise unchanged card.
      positionTimer = window.setInterval(() => {
        const box = spot.card.getBoundingClientRect()
        const edge = spot.top ? box.top : box.bottom - spot.size
        if (!spot.card.isConnected || box.right - spot.size !== spot.left || edge !== spot.y) dismiss()
      }, 100)
      timer = window.setTimeout(dismiss, 3400)
    }
    const reset = () => schedule(9000 + Math.random() * 12000)
    reset()
    document.addEventListener('visibilitychange', reset)
    motion.addEventListener('change', reset)
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('resize', dismiss)
    window.visualViewport?.addEventListener('resize', dismiss)
    window.visualViewport?.addEventListener('scroll', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('load', check, true)
    return () => {
      clear()
      document.removeEventListener('visibilitychange', reset)
      motion.removeEventListener('change', reset)
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', dismiss)
      window.visualViewport?.removeEventListener('resize', dismiss)
      window.visualViewport?.removeEventListener('scroll', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('pointerdown', dismiss, true)
      document.removeEventListener('load', check, true)
    }
  }, [look])
  if (!peek) return null
  const { top, left, y, size, radius } = peek
  return <span aria-hidden="true" className="pfp-peek" data-top={top} style={{
    left, top: y, width: size, height: size, borderTopRightRadius: top ? radius : 0, borderBottomRightRadius: top ? 0 : radius,
  }}>
    <span><Me p="smirk" look={look} /><Me p="wink" look={look} /></span>
  </span>
}
