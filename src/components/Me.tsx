'use client'
import { useEffect, useRef, useState } from 'react'
import { day } from '@/lib/store'
import { today } from '@/lib/time'
import { FACES, BITS, POKES, sizeOf, srcOf, type Look, type Pose } from '@/lib/me'
import { wearing } from '@/lib/levels'

export const Me = ({ p, className = '', style, look = wearing() }: { p: Pose; look?: Look; className?: string; style?: React.CSSProperties }) => { const [w, h] = sizeOf(p, look); return <img className={`me ${className}`} style={style} src={srcOf(p, look)} width={w} height={h} alt="" draggable={false} /> }

/** Same one-based scale as the mood check-in, independent of local weather. */
export function MoodSky({ mood }: { mood?: number }) {
  if (!mood || !FACES[mood - 1]) return null
  const star = "M0 -11 Q1 -2 9 0 Q1 2 0 11 Q-1 2 -9 0 Q-1 -2 0 -11Z"
  return <svg className="mood-sky" viewBox="0 0 72 40" aria-hidden="true" fill="#ffce49" stroke="#513c54" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
    {mood === 4 ? <g className="sky-stars">
      <path d={star} transform="translate(15 24) scale(.78)" />
      <path d={star} transform="translate(36 17) scale(1.38)" />
      <path d={star} transform="translate(57 22)" />
    </g> : <>
      {mood !== 1 && <g transform={mood === 2 ? 'translate(46 15) scale(.72)' : 'translate(36 20)'}>
        <g className="sky-rays" strokeWidth="3" stroke="#eb8b22">
          <path d="M0 -18v4 M0 18v-4 M-18 0h4 M18 0h-4 M-13 -13l3 3 M13 13l-3 -3 M13 -13l-3 3 M-13 13l3 -3" />
        </g>
        <circle r="10" />
      </g>}
      {mood <= 2 && <path fill={mood === 1 ? '#a2addc' : '#fff9ed'} transform={mood === 2 ? 'translate(-5 7)' : undefined}
        d="M22 24a7 7 0 0 1 0-14q2-5 8-4a11 11 0 0 1 19 4a7 7 0 0 1 0 14Z" />}
      {mood === 1 && <>
        <path className="sky-rain" stroke="#4486d4" strokeWidth="3" d="M21 28l-2 4 M28 30l-2 5 M49 29l-2 5 M55 27l-2 4" />
        <path d="M36 19h8l-5 8h5L32 39l3-9h-5Z" />
      </>}
    </>}
  </svg>
}

/** The character with a speech bubble. Tap them and they answer. */
export function Buddy({ p, say, id, mood }: { mood?: number; p: Pose; say?: string; id?: string }) {
  const [n, setN] = useState(0), [hit, setHit] = useState<[Pose, string] | null>(null), t = useRef(0)
  useEffect(() => () => clearTimeout(t.current), [])
  useEffect(() => { POKES.forEach(([q]) => { new Image().src = srcOf(q, wearing()) }) }, [])
  const poke = () => { setHit(POKES[n % POKES.length]); setN(n + 1); clearTimeout(t.current); t.current = window.setTimeout(() => setHit(null), 3500) }
  const pose = hit?.[0] ?? p, line = hit?.[1] ?? say, bit = BITS[pose]
  return <div className="buddy">{line && <p className="bubble" id={id} key={line} aria-live="polite">{line}</p>}
    <button type="button" className="body" aria-label="Poke your buddy" onClick={poke}><MoodSky mood={mood} /><span key={pose}><Me p={pose} /></span>{bit && <i className="bits" key={pose + 'b'} aria-hidden="true">{[0, 1, 2, 3].map(i => <b key={i}>{bit}</b>)}</i>}</button></div>
}
/** The top of a page: a headline, and the character standing on whatever comes next. */
export function Hero({ p, say, children }: { p: Pose; say?: string; children: React.ReactNode }) {
  return <header className="hero"><div>{children}</div><Buddy p={p} say={say} mood={day(today()).mood} /></header>
}
