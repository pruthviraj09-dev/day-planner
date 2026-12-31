'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { clock, today, type Block } from '@/lib/time'
import { bed, sleepLength, day, isOff, patchDay, prefs, setUI, wake } from '@/lib/store'
import { poseFor } from '@/lib/me'
import { cat, CATS } from '@/lib/engine'
import { sky, words } from '@/lib/sky'
import { Landscape } from './Landscape'
import { Me } from './Me'
import { Standing } from './Walker'
import { Art } from './Art'
import { Sym } from './Sym'

export function WeatherLayer({ code }: { code?: number }) {
  if (code == null || code < 3) return null
  const snow = code >= 71 && code <= 77 || code === 85 || code === 86
  return <div aria-hidden="true" className={'weather-layer ' + (snow ? 'snowfall' : code > 48 ? 'rainfall' : 'overcast')} />
}

export function useDayWeather(k: string) {
  const current = k === today()
  const place = prefs().place
  useEffect(() => {
    if (!current || !place) return
    let active = true
    sky(place).then(result => {
      if (active && result.k === k && day(k).weatherCode !== result.code) {
        patchDay(k, { weatherCode: result.code })
      }
    }).catch(() => {})
    return () => { active = false }
  }, [current, k, place?.la, place?.lo, place?.n])
}

export function Town({ k, b, now }: { k: string; b: Block[]; now: number }) {
  const current = k === today()
  const left = day(k).left
  const previous = useRef(left)
  const [depart, setDepart] = useState(false)
  useEffect(() => {
    if (previous.current == null && left != null && !matchMedia('(prefers-reduced-motion: reduce)').matches) setDepart(true)
    previous.current = left
  }, [left])
  const code = day(k).weatherCode
  const night = bed(k)
  const stops: Block[] = [...b, { t: 'Sleep', a: night, z: night + sleepLength(k), id: 'sleep' }]
  const active = stops.findIndex(o => o.a <= now && now < o.z && !o.d && !o.x)
  const next = stops.findIndex(o => o.a >= now && !o.d && !o.x)
  const live = current ? (active >= 0 ? active : next >= 0 ? next : b.length) : 0
  const [preview, setPreview] = useState<string | null>(null)
  const stopKeys = [...b.map(o => 'stop-' + o.id), 'bedtime']
  const previewIndex = preview === null ? -1 : stopKeys.indexOf(preview)
  const follow = previewIndex < 0
  const index = follow ? live : previewIndex
  const time = follow && current ? now : stops[index].a
  const order = JSON.stringify(stopKeys)
  useEffect(() => {
    if (follow && preview !== null) setPreview(null)
  }, [follow, preview])
  const road = useRef<HTMLOListElement>(null)
  const drag = useRef<{ x: number; left: number } | null>(null)
  const moved = useRef(false)
  const [moving, setMoving] = useState(false)
  const [facingLeft, setFacingLeft] = useState(false)
  const lastScroll = useRef(0)
  const parked = useRef(0)
  useEffect(() => () => clearTimeout(parked.current), [])
  const stop = stops[index]
  const asleep = follow && current ? now < wake(k) || now >= night : index === b.length
  const resting = follow && current && active < 0
  function travellerPose() {
    if (depart || moving) return 'ride'
    if (asleep) return 'bed'
    if (resting) return isOff(k) ? 'holiday' : 'coffee'
    if (stop.d) return 'ok'
    return poseFor(stop.t)
  }
  const pose = travellerPose()
  // Preserve the selected stop when a task is inserted, removed or reordered.
  // Ordinary scroll events update the preview without snapping the list back.
  const selected = useRef(index)
  useLayoutEffect(() => { selected.current = index }, [index])
  const lastOrder = useRef(order)
  const followingIndex = follow ? live : -1
  useLayoutEffect(() => {
    const list = road.current
    if (!list) return
    const center = () => {
      const item = list.children[selected.current] as HTMLElement | undefined
      if (item) list.scrollLeft = item.offsetLeft + (item.offsetWidth - list.clientWidth) / 2
    }
    if (followingIndex >= 0 || lastOrder.current !== order) center()
    lastOrder.current = order
    let width = list.clientWidth
    const observer = new ResizeObserver(() => {
      if (width !== list.clientWidth) center()
      width = list.clientWidth
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [order, followingIndex])
  const jump = (i: number) => {
    const list = road.current!
    const item = list.children[i] as HTMLElement
    list.scrollTo({ left: item.offsetLeft + (item.offsetWidth - list.clientWidth) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  return <div className="town" data-world={prefs().scene}>
    <Landscape scene={prefs().scene} t={time % 1440}>
      <WeatherLayer code={code} />
      <div className="head town-clock">
        <button disabled={follow} onClick={() => setPreview(null)}>{follow ? current ? 'Now' : 'Start' : current ? 'Back to now' : 'Back to start'} · {clock(time)}</button>
        {code != null && <small>{words(code).join(' ')}</small>}
        <div className="row">
          <button aria-label="Previous stop" disabled={!index} onClick={() => jump(index - 1)}><Sym n="prev" /></button>
          <button aria-label="Next stop" disabled={index === b.length} onClick={() => jump(index + 1)}><Sym n="next" /></button>
        </div>
      </div>
      <ol ref={road} onDragStart={e => e.preventDefault()} aria-label="Explore your day" onScroll={e => {
        setMoving(true)
        clearTimeout(parked.current)
        parked.current = window.setTimeout(() => setMoving(false), 320)
        const list = e.currentTarget
        if (list.scrollLeft !== lastScroll.current) setFacingLeft(list.scrollLeft < lastScroll.current)
        lastScroll.current = list.scrollLeft
        const step = list.children[0].getBoundingClientRect().width
        const position = Math.max(0, Math.min(b.length, Math.round(list.scrollLeft / step)))
        if (position !== index) setPreview(stopKeys[position])
      }} onPointerDown={e => {
        moved.current = false
        if (e.pointerType === 'mouse') drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft }
      }} onPointerMove={e => {
        if (!drag.current || !e.buttons) return
        const dx = e.clientX - drag.current.x
        if (Math.abs(dx) > 5) moved.current = true
        if (moved.current) e.currentTarget.scrollLeft = drag.current.left - dx
      }} onPointerUp={() => { drag.current = null }} onPointerLeave={() => { drag.current = null }}
      onClickCapture={e => { if (moved.current && e.detail) e.stopPropagation() }}>
        {stops.map((o, i) => {
          const kind = i === b.length ? 'home' : cat(o.t)
          return <li key={stopKeys[i]} data-kind={kind}>
            <button disabled={i === b.length} aria-current={current && i === active ? 'time' : undefined}
              title={o.t} onClick={() => setUI({ open: o.id })}>
              <span className="facade" data-done={!!o.d} style={{ backgroundColor: CATS[kind][1] }}>
                <i /><i /><i /><Art t={o.t} />
              </span>
              <span className="sign"><b>{o.d ? '✓ ' : o.x ? '− ' : ''}{o.t}</b>{clock(o.a)}</span>
            </button>
          </li>
        })}
      </ol>
      <div data-riding={pose === 'ride'} data-facing-left={moving && facingLeft && !depart} className={depart ? 'traveller leaving' : 'traveller'} onAnimationEnd={e => { if (e.animationName === 'depart') setDepart(false) }}>
        {depart && <span className="briefcase" aria-hidden="true">💼</span>}
        {pose === 'ride' && code != null && code >= 51 && <i className="umbrella" aria-hidden="true" />}
        {pose === 'ride' ? <Me p="ride" className="scooting" /> : <Standing key={pose} p={pose} />}
      </div>
      {isOff(k) && <span className="balloon" aria-hidden="true" />}
    </Landscape>
  </div>
}
