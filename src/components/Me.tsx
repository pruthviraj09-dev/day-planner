'use client'
import { useEffect, useRef, useState } from 'react'
import { BITS, POKES, sizeOf, srcOf, type Look, type Pose } from '@/lib/me'
import { wearing } from '@/lib/levels'

export const Me = ({ p, className = '', style, look = wearing() }: { p: Pose; look?: Look; className?: string; style?: React.CSSProperties }) => { const [w, h] = sizeOf(p, look); return <img className={`me ${className}`} style={style} src={srcOf(p, look)} width={w} height={h} alt="" draggable={false} /> }

/** The character with a speech bubble. Tap them and they answer. */
export function Buddy({ p, say, id }: { p: Pose; say?: string; id?: string }) {
  const [n, setN] = useState(0), [hit, setHit] = useState<[Pose, string] | null>(null), t = useRef(0)
  useEffect(() => () => clearTimeout(t.current), [])
  useEffect(() => { POKES.forEach(([q]) => { new Image().src = srcOf(q, wearing()) }) }, [])
  const poke = () => { setHit(POKES[n % POKES.length]); setN(n + 1); clearTimeout(t.current); t.current = window.setTimeout(() => setHit(null), 3500) }
  const pose = hit?.[0] ?? p, line = hit?.[1] ?? say, bit = BITS[pose]
  return <div className="buddy">{line && <p className="bubble" id={id} key={line} aria-live="polite">{line}</p>}
    <button type="button" className="body" aria-label="Poke your buddy" onClick={poke}><span key={pose}><Me p={pose} /></span>{bit && <i className="bits" key={pose + 'b'} aria-hidden="true">{[0, 1, 2, 3].map(i => <b key={i}>{bit}</b>)}</i>}</button></div>
}
/** The top of a page: a headline, and the character standing on whatever comes next. */
export function Hero({ p, say, children }: { p: Pose; say?: string; children: React.ReactNode }) {
  return <header className="hero"><div>{children}</div><Buddy p={p} say={say} /></header>
}
