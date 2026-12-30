'use client'
import { useState } from 'react'
import { span } from '@/lib/time'
import { cheer } from '@/lib/store'
import { cat, type Mood } from '@/lib/cat'

export function CatPic({ mood }: { mood: Mood }) {
  const o = { stroke: '#0b0b10', strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }, line = { ...o, fill: 'none', strokeWidth: 4.5 }
  return <svg className={`cat ${mood}`} viewBox="0 0 130 122" aria-hidden="true">
    <path className="tail" d={mood === 'cross' ? 'M98 104q28-6 22-34t-8-38' : 'M96 108q32 4 26-20t-18-14'} fill="none" stroke="#0b0b10" strokeWidth="20" strokeLinecap="round" /><path className="tail" d={mood === 'cross' ? 'M98 104q28-6 22-34t-8-38' : 'M96 108q32 4 26-20t-18-14'} fill="none" stroke="#f2a154" strokeWidth="11" strokeLinecap="round" />
    <path d="M28 118c-8-34 10-56 34-56s44 22 36 56z" fill="#f2a154" {...o} /><path d="M50 117c-3-18 2-28 12-28s16 10 12 28z" fill="#fff4e0" /><path d="M46 117v-14M80 117v-14" {...line} />
    <path d={mood === 'grumpy' || mood === 'cross' ? 'M20 44L4 28l28 0zM104 44l16-16-28 0z' : 'M22 34L24 4l26 14zM102 34L100 4 74 18z'} fill="#f2a154" {...o} />
    <path d="M62 14c30 0 46 16 46 36S90 84 62 84 16 70 16 50s16-36 46-36z" fill="#f2a154" {...o} /><path d="M52 16l3 13M62 14v16M72 16l-3 13" stroke="#c4701f" strokeWidth="5" strokeLinecap="round" /><ellipse cx="62" cy="66" rx="19" ry="13" fill="#fff4e0" />
    {mood === 'purr' ? <path d="M32 52q8-10 16 0M76 52q8-10 16 0" {...line} /> : mood === 'new' ? <path d="M32 50q8 8 16 0M76 50q8 8 16 0" {...line} /> : <><circle cx="40" cy="50" r="9" fill="#cdf08a" {...o} strokeWidth={4} /><circle cx="84" cy="50" r="9" fill="#cdf08a" {...o} strokeWidth={4} /><path d="M40 45v10M84 45v10" {...line} /></>}
    {mood === 'grumpy' && <path d="M28 42h24M72 42h24" {...line} strokeWidth={7} />}{mood === 'cross' && <path d="M26 34l26 11M98 34L72 45" {...line} strokeWidth={7} />}
    <path d="M57 60h10l-5 5z" fill="#e0607e" {...o} strokeWidth={3} />{mood === 'cross' ? <path d="M50 76q12-12 24 0l-5-2-3 6-3-7h-3l-3 7-3-6z" fill="#fff" {...o} strokeWidth={3.5} /> : mood === 'grumpy' ? <path d="M53 74q9-6 18 0" {...line} /> : <path d="M52 68q5 7 10 0 5 7 10 0" {...line} />}
    <path d="M20 60H4M20 67L6 72M104 60h16M104 67l14 5" {...line} strokeWidth={3} /></svg>
}
/** On his bed in the room. Tap for a word. */
export function RoomCat() {
  const c = cat(), [talk, setTalk] = useState(false)
  return <><button className="roomcat" aria-label={`The cat: ${c.line}`} onClick={() => setTalk(!talk)}><CatPic mood={c.mood} /></button>{talk && <p className="catsay" role="status">{c.line}</p>}</>
}
/** On Today, small, once it knows something about your nights. */
export function CatChip() {
  const c = cat(); if (!c.nights) return null
  return <button className="catchip" onClick={() => cheer(c.line, c.mood === 'purr' ? 'adore' : c.mood === 'okay' ? 'wink' : 'sleepy')}><CatPic mood={c.mood} />{c.mood === 'purr' ? 'Purring' : `${span(c.debt)} short`}</button>
}
