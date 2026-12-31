'use client'
import { useEffect, useRef } from 'react'
import { Walker } from './Walker'
import { dragViewport } from './UX'

const motionQuery = '(prefers-reduced-motion: reduce)'
const dragging = '.carried:not(.calendar-carrier),.calendar-carrier[data-active=true],.line.moving'
const occupied = () => document.hidden || !!document.querySelector(
  'dialog[open],#focus,.pfp-peek,.done-stamp,.broom-pass,:focus:is(input,textarea,select),'+dragging
)

type Ledge = { card: HTMLElement; left: number; right: number; y: number }

function route(height: number) {
  const { top, bottom } = dragViewport()
  const ledges: Ledge[] = []
  for (const card of document.querySelectorAll<HTMLElement>('main :is(.panel,.card)')) {
    if (card.closest('[inert],dialog,[aria-hidden=true]') || card.matches(':focus-within')) continue
    const box = card.getBoundingClientRect()
    const left = Math.max(0, box.left) + height * .4
    const right = Math.min(innerWidth, box.right) - height * .4
    if (right - left < height * 2 || box.height < 52) continue
    for (const y of [box.top, box.bottom]) {
      if (y < top + height + 46 || y > bottom - 12) continue
      const inset = y === box.top ? 5 : -5
      if (![.1,.5,.9].every(f => card.contains(document.elementFromPoint(left + (right - left) * f, y + inset)))) continue
      ledges.push({ card, left, right, y })
    }
  }
  const pairs = ledges.flatMap(a => ledges.filter(b => {
    const gap = b.left - a.right
    return a.card !== b.card && !a.card.contains(b.card) && !b.card.contains(a.card) &&
      Math.abs(a.y - b.y) < height * 3.5 && gap < 150 && b.right - a.left > height * 3 &&
      (gap >= 0 || Math.abs(b.y - a.y) > 12)
  }).map(b => ({ a, b })))
  const across = pairs.filter(({ a, b }) => b.left > a.right)
  const options = across.length ? across : pairs
  if (options.length) return options[Math.floor(Math.random() * options.length)]
  const a = ledges.find(l => l.right - l.left > height * 3)
  return a && { a, b: a }
}

/** Positions are the soles of the shoes in viewport coordinates. */
function course(a: Ledge, b: Ledge, h: number) {
  const start = Math.max(a.left, Math.min(a.right - h * 3, b.right - Math.min(690, innerWidth * .8)))
  const end = Math.min(b.right, Math.max(b.left + 2 * h, start + 720))
  const across = b.left > a.right
  const takeoff = across ? a.right - 5 : Math.min(a.right - 5, start + (end - start) * .4)
  const land = across ? b.left + 5 : Math.min(end - h, Math.max(b.left + 5, start + (end - start) * .62))
  const jump = Math.min(85, 36 + Math.abs(a.y - b.y) * .3)
  const frame = (offset: number, x: number, y: number, angle = 0, squash = 1, opacity = 1) => ({
    offset, transform: `translate3d(${x}px,${y}px,0) rotate(${angle}deg) scaleY(${squash})`, opacity,
  })
  const frames = [frame(0, start, a.y, 8, .9, 0), frame(.05, start + 12, a.y, 9), frame(.32, takeoff, a.y, 12, .78)]
  for (let i = 1; i <= 16; i++) {
    const f = i / 16
    frames.push(frame(.32 + f * .29, takeoff + (land - takeoff) * f,
      a.y + (b.y - a.y) * f - 4 * jump * f * (1 - f), 12 - f * 18))
  }
  frames.push(frame(.64, land + 4, b.y, 5, .8), frame(.68, land + 10, b.y, 8))
  if (end === b.right && Math.random() < .35) {
    frames.push(frame(.8, end, b.y, 9), frame(.85, end + 8, b.y + 5, 38),
      frame(.89, end + 5, b.y + 3, 25), frame(.94, end - 12, b.y, -14))
  } else frames.push(frame(.9, end - 8, b.y, 7))
  frames.push(frame(1, end - 3, b.y, 0, .85, 0))
  return frames
}

export function CardParkour() {
  const actor = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = actor.current
    if (!el || !el.animate) return
    const motion = matchMedia(motionQuery)
    let timer: number, watch: number, animation: Animation | undefined
    function stop() {
      if (animation) animation.onfinish = null
      animation?.cancel()
      el?.removeAttribute('data-running')
      animation = undefined
      clearTimeout(timer)
      clearInterval(watch)
      if (!document.hidden && !motion.matches) timer = window.setTimeout(run, 24000 + Math.random() * 24000)
    }
    function run() {
      if (!el || occupied()) return stop()
      const height = el.offsetHeight
      const path = height && route(height)
      if (!path) return stop()
      const { a, b } = path
      const anchors = [a.card, b.card].map(card => ({ card, rect: card.getBoundingClientRect() }))
      watch = window.setInterval(() => {
        if (occupied() || anchors.some(({ card, rect }) => {
          const r = card.getBoundingClientRect()
          return !card.isConnected || r.top !== rect.top || r.left !== rect.left || r.width !== rect.width || r.height !== rect.height
        })) stop()
      }, 100)
      el.dataset.running = 'true'
      animation = el.animate(course(a, b, height), { duration: Math.min(3600, 1700 + (b.right - a.left) * 2.3) })
      animation.onfinish = stop
    }
    function interrupt() { if (animation) stop() }
    stop()
    window.addEventListener('scroll', interrupt, true)
    window.addEventListener('resize', interrupt)
    document.addEventListener('pointerdown', interrupt, true)
    document.addEventListener('keydown', interrupt, true)
    document.addEventListener('visibilitychange', stop)
    motion.addEventListener('change', stop)
    return () => {
      clearTimeout(timer)
      clearInterval(watch)
      if (animation) animation.onfinish = null
      animation?.cancel()
      window.removeEventListener('scroll', interrupt, true)
      window.removeEventListener('resize', interrupt)
      document.removeEventListener('pointerdown', interrupt, true)
      document.removeEventListener('keydown', interrupt, true)
      document.removeEventListener('visibilitychange', stop)
      motion.removeEventListener('change', stop)
    }
  }, [])
  return <span className="edge-runner" ref={actor} aria-hidden="true"><Walker action="run" /></span>
}
