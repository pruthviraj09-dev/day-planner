'use client'
import { useRef, useState } from 'react'
import { clock } from '@/lib/time'
import { angleAt, hands, nearest, turnHour, turnMinute } from '@/lib/dial'

const H = 46, M = 70
/** A round clock. Drag either hand, or focus one and use the arrow keys. */
export function Dial({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const svg = useRef<SVGSVGElement>(null), live = useRef(value), [held, setHeld] = useState<'hour' | 'minute' | null>(null)
  if (!held) live.current = value % 1440
  const v = value % 1440, a = hands(v), night = v < 360 || v >= 1140
  const at = (e: React.PointerEvent) => { const q = svg.current!.getBoundingClientRect(), s = 200 / q.width; return [(e.clientX - q.x) * s - 100, (e.clientY - q.y) * s - 100] as const }
  const turn = (hand: 'hour' | 'minute', x: number, y: number) => {
    if (Math.hypot(x, y) < 8) return // too near the middle to mean a direction
    const n = (hand === 'hour' ? turnHour : turnMinute)(live.current, angleAt(x, y))
    if (n !== live.current) { live.current = n; onChange(n) }
  }
  const key = (step: number) => (e: React.KeyboardEvent) => {
    const by = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? step : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -step : 0
    if (by) { e.preventDefault(); onChange((v + by + 1440) % 1440) }
  }
  const hand = (kind: 'hour' | 'minute', len: number, w: number) => <g className={`hand ${kind} ${held === kind ? 'held' : ''}`} transform={`rotate(${a[kind]})`} tabIndex={0} role="slider" aria-label={`${label}, ${kind} hand`}
    aria-valuemin={0} aria-valuemax={kind === 'hour' ? 23 : 59} aria-valuenow={kind === 'hour' ? Math.floor(v / 60) : v % 60} aria-valuetext={clock(v)} onKeyDown={key(kind === 'hour' ? 60 : 5)}>
    <path d={`M0 0V${-len}`} strokeWidth={w} strokeLinecap="round" /><circle cy={-len} r={kind === 'hour' ? 7 : 6} /></g>
  return <div className="dial">
    <svg ref={svg} viewBox="-100 -100 200 200" className={night ? 'dark' : ''}
      onPointerDown={e => { e.preventDefault(); const [x, y] = at(e), h = nearest(v, x, y, H, M); e.currentTarget.setPointerCapture(e.pointerId); live.current = v; setHeld(h); turn(h, x, y) }}
      onPointerMove={e => { if (held) { const [x, y] = at(e); turn(held, x, y) } }} onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)}>
      <circle r="98" className="face" />
      {Array.from({ length: 60 }, (_, i) => <path key={i} d={i % 5 ? 'M0-93v3' : 'M0-93v6'} className="tick" transform={`rotate(${i * 6})`} />)}
      {Array.from({ length: 12 }, (_, i) => { const r = i * Math.PI / 6; return <text key={i} x={Math.sin(r) * 77} y={-Math.cos(r) * 77 + 5.5} textAnchor="middle">{i || 12}</text> })}
      {hand('hour', H, 5)}{hand('minute', M, 2.5)}<circle r="4" className="pin" />
    </svg>
    <div className="ampm" role="group" aria-label={`${label}, morning or evening`}>{['am', 'pm'].map((t, i) => <button key={t} type="button" aria-pressed={v >= 720 === !!i} onClick={() => { if (v >= 720 !== !!i) onChange((v + 720) % 1440) }}>{t}</button>)}</div>
  </div>
}
