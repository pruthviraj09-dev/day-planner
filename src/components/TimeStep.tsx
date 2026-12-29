'use client'
import { useState } from 'react'
import { hhmm, span } from '@/lib/time'
import { hands } from '@/lib/dial'
import { Dial } from './Dial'

type Props = { id: string; label: string; value: number; onChange: (v: number) => void; step?: number; open?: boolean; onOpen?: (o: boolean) => void }
/** A time you can step, type, or set by turning the hands of a clock. */
export function TimeStep({ id, label, value, onChange, step = 15, open, onOpen }: Props) {
  const [own, setOwn] = useState(false), show = open ?? own, a = hands(value)
  const go = (n: number) => onChange(Math.min(1440, Math.max(0, n > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step)))
  return <div className="step"><div className="lab"><label htmlFor={id}>{label}</label>
    <button type="button" className="mini" aria-expanded={show} aria-label={`${show ? 'Hide' : 'Show'} clock for ${label}`} onClick={() => (onOpen ?? setOwn)(!show)}><svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="10.500" /><path d="M0 0v-5.500" transform={`rotate(${a.hour})`} /><path d="M0 0v-8" transform={`rotate(${a.minute})`} /></svg></button></div>
    <div className="ctl"><button type="button" aria-label={`${label}, ${step} minutes earlier`} onClick={() => go(-1)}>−</button>
      <input id={id} type="time" required value={hhmm(value)} onChange={e => { const [h, m] = e.target.value.split(':').map(Number); if (!isNaN(h)) onChange(h * 60 + m === 1439 ? 1440 : h * 60 + m) }} />
      <button type="button" aria-label={`${label}, ${step} minutes later`} onClick={() => go(1)}>+</button></div>
    {show && <Dial label={label} value={value} onChange={onChange} />}</div>
}
/** From, to, and one-tap lengths. One clock is open at a time. */
export function TimeRange({ a, z, set }: { a: number; z: number; set: (a: number, z: number) => void }) {
  const [face, setFace] = useState<'a' | 'z' | null>(null), from = (v: number) => set(Math.min(1435, v), Math.min(1440, v + Math.max(5, z - a)))
  return <><div className="two"><TimeStep id="e-a" label="From" value={a} onChange={from} open={face === 'a'} onOpen={o => setFace(o ? 'a' : null)} /><TimeStep id="e-z" label="To" value={z} onChange={v => set(a, v === 0 ? 1440 : v)} open={face === 'z'} onOpen={o => setFace(o ? 'z' : null)} /></div>
    <div className="row lens" role="group" aria-label="How long">{[15, 30, 45, 60, 90, 120].map(m => <button key={m} type="button" aria-pressed={z - a === m} onClick={() => set(a, Math.min(1440, a + m))}>{span(m)}</button>)}</div></>
}
