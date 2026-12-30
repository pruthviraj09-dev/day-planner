'use client'
import { BADGES, earned, fresh, progress, seen, type Badge } from '@/lib/badges'
import { fmt } from '@/lib/time'
import { Me } from './Me'
import { Sym } from './Sym'

export const Medal = ({ b, off }: { b: Badge; off?: boolean }) => <span className={`medal ${off ? 'off' : ''}`} style={{ '--c': b.c } as React.CSSProperties} aria-hidden="true"><svg viewBox="0 0 100 100"><path d={RAYS} /><circle cx="50" cy="50" r="34" /></svg><i>{b.e}</i></span>
const RAYS = Array.from({ length: 32 }, (_, i) => { const r = i % 2 ? 41 : 48, a = i / 32 * Math.PI * 2; return `${i ? 'L' : 'M'}${(50 + r * Math.sin(a)).toFixed(1)} ${(50 - r * Math.cos(a)).toFixed(1)}` }).join('') + 'Z'
export function BadgeCard() {
  const got = earned(), p = progress(), l = [...BADGES].sort((a, b) => +!!got[b.id] - +!!got[a.id])
  return <section className="panel"><div className="head"><h2>Badges</h2><span className="soft">{BADGES.filter(b => got[b.id]).length} of {BADGES.length}</span></div>
    <ul className="badges">{l.map(b => <li key={b.id}><Medal b={b} off={!got[b.id]} /><b>{b.t}</b><span className="soft">{b.how}</span>{got[b.id] ? <small>Earned {fmt(got[b.id], { day: 'numeric', month: 'short' })}</small> : b.need > 1 ? <><div className="toward"><i style={{ width: `${p[b.id] / b.need * 100}%` }} /></div><small>{p[b.id]} of {b.need}</small></> : <small>Not yet</small>}</li>)}</ul></section>
}
/** On Today, once, when something was earned. */
export function BadgeNews() {
  const l = fresh(); if (!l.length) return null
  return <section className="strip badgenews"><Me p="trophy" className="face tall" /><div className="grow"><p><b>{l.length === 1 ? `New badge: ${l[0].t}!` : `${l.length} new badges!`}</b><span>{l.length === 1 ? `${l[0].how}. Done.` : l.map(b => b.t).join(', ')}</span></p></div><div className="medals">{l.slice(0, 5).map(b => <Medal key={b.id} b={b} />)}</div><button className="main" onClick={seen}><Sym n="done" />Nice!</button></section>
}
