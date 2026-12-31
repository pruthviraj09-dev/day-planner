import { useEffect, useRef, useState } from 'react'
import { dragViewport } from './UX'

/** Only the visual copy is clamped. Hit testing continues at the pointer. */
export function positionCarry(el: HTMLElement, x: number, y: number) {
  const left = Math.max(6, Math.min(innerWidth - el.offsetWidth - 6, x - el.offsetWidth / 2))
  const top = y > el.offsetHeight + 34 ? y - el.offsetHeight - 24 : y + 18
  el.style.transform = `translate(${left}px,${Math.max(8, Math.min(innerHeight - el.offsetHeight - 14, top))}px)`
  el.style.visibility = 'visible'
}

const EDGE = 100, FAST = 900
/** Carrying something to another place on the page, with the mouse or a finger. Places are marked with data-drop.
    With the mouse the whole row can be held; a finger uses the handle, so that a swipe still scrolls. */
export function useCarry<T>(drop: (what: T, to: string) => void) {
  const [held, setHeld] = useState<T | null>(null), [over, setOver] = useState<string | null>(null), ghost = useRef<HTMLDivElement>(null), end = useRef<() => void>(undefined), fn = useRef(drop)
  useEffect(() => { fn.current = drop }); useEffect(() => () => end.current?.(), [])
  const grab = (what: T) => (e: React.PointerEvent) => {
    const el = e.target as HTMLElement, grip = !!el.closest('.grab')
    if (e.button || end.current || !grip && (e.pointerType !== 'mouse' || el.closest('button:not(.tt),input,select,label,a'))) return
    const id = e.pointerId, x0 = e.clientX, y0 = e.clientY; let x = x0, y = y0, on = false, to: string | null = null, raf = 0, last = 0
    if (grip) e.preventDefault()
    const step = (t: number) => {
      const { top, bottom } = dragViewport(), zone = Math.min(EDGE, Math.max(1, (bottom - top) / 4)), dt = Math.min(.05, last ? (t - last) / 1e3 : 0); last = t
      const up = top + zone - y, down = y - (bottom - zone), by = up > 0 ? -Math.min(1, up / zone) : down > 0 ? Math.min(1, down / zone) : 0
      if (by) scrollBy(0, by * FAST * dt)
      if (ghost.current) positionCarry(ghost.current, x, y)
      const n = (document.elementFromPoint(x, y)?.closest('[data-drop]') as HTMLElement | null)?.dataset.drop ?? null; if (n !== to) setOver(to = n)
      raf = requestAnimationFrame(step)
    }
    const move = (v: PointerEvent) => { if (v.pointerId !== id) return; x = v.clientX; y = v.clientY; if (!on && Math.hypot(x - x0, y - y0) > 5) { on = true; getSelection()?.removeAllRanges(); setHeld(what); raf = requestAnimationFrame(step) } if (on) v.preventDefault() }
    const stop = (ok: boolean) => {
      cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); removeEventListener('keydown', esc); removeEventListener('blur', cancel); end.current = undefined
      if (!on) return
      const quiet = (c: Event) => { c.stopPropagation(); c.preventDefault() }; addEventListener('click', quiet, { capture: true, once: true }); setTimeout(() => removeEventListener('click', quiet, true), 60) // letting go is not a click
      setHeld(null); setOver(null); if (ok && to) fn.current(what, to)
    }
    const cancel = () => stop(false)
    addEventListener('blur', cancel)
    const up = (v: PointerEvent) => { if (v.pointerId === id) stop(true) }, no = (v: PointerEvent) => { if (v.pointerId === id) stop(false) }, esc = (v: KeyboardEvent) => { if (v.key === 'Escape') stop(false) }
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', no); addEventListener('keydown', esc); end.current = () => stop(false)
  }
  return { grab, held, over, ghost }
}
