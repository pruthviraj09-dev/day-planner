'use client'
import { useEffect, useRef } from 'react'
import { celebrated, has, level, LEVELS, nextLevel, points, RULES, wear, wearing } from '@/lib/levels'
import { Me } from './Me'
import { Standing } from './Walker'
import { Sym } from './Sym'

const nice = (n: number) => n.toLocaleString('en')
function Bar() { const l = level(), n = nextLevel(), p = points(); return <><div className="toward"><i style={{ width: `${n ? Math.min(100, Math.max(0, (p - l.at) / (n.at - l.at) * 100)) : 100}%` }} /></div><p className="soft">{n ? `${nice(p)} points. ${nice(Math.max(0, n.at - p))} more for level ${n.n}: ${n.gift.toLowerCase()}.` : `${nice(p)} points. You have reached the top.`}</p></> }
export const LevelBar = ({ onOpen }: { onOpen: () => void }) => { const l = level(); return <section className="panel lvlbar"><Me p="happy" /><div><h2>Level {l.n}, {l.name}</h2><Bar /></div><button className="quiet" onClick={onOpen}><Sym n="trophy" />Rewards</button></section> }
/** All levels, what they bring, and what to wear. */
export function LevelCard() {
  const l = level(), on = wearing()
  return <section className="panel"><h2>Level {l.n}, {l.name}</h2><Bar />
    <ul className="looks">{LEVELS.map(x => { const ok = has(x.look); return <li key={x.n}><button disabled={!ok} aria-pressed={ok && on === x.look} onClick={() => wear(x.look)}><Me p="happy" look={x.look} /><b>{x.gift}</b><span className="soft">{ok ? on === x.look ? 'Wearing it' : 'Wear this' : `Level ${x.n}, ${nice(x.at)} points`}</span></button></li> })}</ul>
    <details className="gapt"><summary>How you earn points</summary><ul className="plain">{RULES.map(([t, n]) => <li key={t}><span>{t}</span><b>{n} points</b></li>)}</ul></details></section>
}
export function LevelUp() {
  const ref = useRef<HTMLDialogElement>(null), l = level(); useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} className="lvlup" onCancel={e => { e.preventDefault(); celebrated(false) }}><span className="present" aria-hidden="true">🎁</span><Standing p="party" look={l.look} /><p>Level {l.n}</p><h2>{l.name}!</h2><p>You did the work, and he got something new: <b>{l.gift.toLowerCase()}</b>.</p><div className="row"><button className="main" autoFocus onClick={() => celebrated(false)}>Wear it</button><button className="quiet" onClick={() => celebrated(true)}>Keep the old look</button></div></dialog>
}
