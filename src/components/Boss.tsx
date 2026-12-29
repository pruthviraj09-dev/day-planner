'use client'
import { boss, bosses, hits, LIVES, nameOf, PRIZE, shape, type Boss } from '@/lib/boss'
import { fmt } from '@/lib/time'
import { setUI } from '@/lib/store'
import { useRouter } from 'next/navigation'
import { Sym } from './Sym'

const K = '#1b1a1f', C = [['#8fe3b4', '#4fb482'], ['#ffbf98', '#f08a52'], ['#d2bcff', '#9d7bea'], ['#8accf3', '#3f97d4']]
/** Four little monsters. They get worse with every hit. */
export function Monster({ n, h = 0 }: { n: number; h?: number }) {
  const [a, z] = C[n], out = h >= LIVES, ln = { fill: 'none', stroke: K, strokeWidth: 5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const eye = (x: number, y: number, r: number) => out ? <path d={`M${x - r * .6} ${y - r * .6}l${r * 1.2} ${r * 1.2}m0 ${-r * 1.2}l${-r * 1.2} ${r * 1.2}`} {...ln} /> : <g><circle cx={x} cy={y} r={r} fill="#fffaf0" stroke={K} strokeWidth="5" /><circle cx={x + 3} cy={y + 3} r={r * .42} fill={K} /></g>
  return <svg className={`monster ${out ? 'out' : ''}`} viewBox="0 0 200 190" aria-hidden="true"><ellipse cx="100" cy="178" rx="66" ry="9" fill={K} opacity=".14" />
    {n === 0 && <><path d="M38 78q-26-4-24 24t24 30zM162 78q26-4 24 24t-24 30z" fill={z} stroke={K} strokeWidth="5" /><path d="M36 172V84q0-52 64-52t64 52v88q-10 6-20 0t-22 0-22 0-22 0-22 0-20 0z" fill={a} stroke={K} strokeWidth="5" strokeLinejoin="round" /><path d="M60 38 50 14l24 14M140 38l10-24-24 14" fill="#fffaf0" stroke={K} strokeWidth="5" strokeLinejoin="round" />{eye(76, 82, 17)}{eye(124, 82, 17)}</>}
    {n === 1 && <><path d="m30 96-16-18 24 0-10-26 26 14 2-30 24 20 20-26 20 26 24-20 2 30 26-14-10 26 24 0-16 18q14 76-70 78-84-2-70-78z" fill={a} stroke={K} strokeWidth="5" strokeLinejoin="round" />{eye(78, 88, 15)}{eye(122, 88, 19)}<circle cx="46" cy="122" r="6" fill={z} /><circle cx="156" cy="128" r="8" fill={z} /><circle cx="142" cy="150" r="5" fill={z} /></>}
    {n === 2 && <><path d="M100 28c50 0 78 50 74 100-2 34-24 46-74 46s-72-12-74-46c-4-50 24-100 74-100z" fill={a} stroke={K} strokeWidth="5" /><path d="M100 28q-4-16 12-20" {...ln} /><circle cx="116" cy="8" r="7" fill={z} stroke={K} strokeWidth="4" />{eye(100, 80, 25)}<ellipse cx="54" cy="116" rx="11" ry="7" fill={z} /><ellipse cx="146" cy="116" rx="11" ry="7" fill={z} /></>}
    {n === 3 && <><path d="M40 172q-10-40 0-74 12-46 60-46t60 46q10 34 0 74l-20-12-20 12-20-12-20 12-20-12z" fill={a} stroke={K} strokeWidth="5" strokeLinejoin="round" /><path d="M58 56q-4-32 42-34t42 34z" fill={z} stroke={K} strokeWidth="5" strokeLinejoin="round" /><path d="M48 57h104" stroke={K} strokeWidth="9" strokeLinecap="round" />{eye(80, 92, 15)}{eye(120, 92, 15)}<circle cx="120" cy="92" r="22" {...ln} strokeWidth={4} /></>}
    {!out && <path d={n === 2 ? 'M76 60 90 54M124 60l-14-6' : 'M62 62l24 8M138 62l-24 8'} {...ln} opacity={h ? 0 : 1} />}
    {out ? <path d="M82 128q18-14 36 0" {...ln} /> : h ? <path d="M78 128q7-10 14 0t14 0 14 0" {...ln} /> : <><path d="M70 116q30 34 60 0z" fill={K} stroke={K} strokeWidth="5" strokeLinejoin="round" /><path d="M80 118l5 9 6-9M109 118l5 9 6-9" fill="#fffaf0" /></>}
    {h > 0 && <g transform="translate(134 40) rotate(28)"><rect x="-19" y="-7" width="38" height="14" rx="7" fill="#fbe3bd" stroke={K} strokeWidth="4" /><path d="M-5-7v14M5-7v14" stroke={K} strokeWidth="2.5" /></g>}
    {out && <g fill="#ffc22e" stroke={K} strokeWidth="4" strokeLinejoin="round">{[[34, 30, 1], [168, 36, .8], [100, 10, .9]].map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0-14 4-4l11 0-9 7 4 11-10-7-10 7 4-11-9-7 11 0z" />)}</g>}</svg>
}
const Lives = ({ left }: { left: number }) => <span className="lives" role="img" aria-label={`${left} of ${LIVES} lives left`}>{Array.from({ length: LIVES }, (_, i) => <i key={i} className={i < left ? '' : 'gone'} />)}</span>
/** On Today: this week's monster. */
export function BossCard() {
  const x = boss(); if (!x) return null; const { b, h, left } = x, name = nameOf(b)
  return <section className={`panel bosscard ${left ? '' : 'won'}`}><Monster n={shape(b)} h={h} key={h} /><div><p className="soft">{left ? `Weekly boss, ${x.days} ${x.days === 1 ? 'day' : 'days'} left` : 'Weekly boss, beaten'}</p><h2>{name}</h2>{left > 0 && <Lives left={left} />}<p>{left ? h ? `It is getting weaker! ${b.t}, ${left} more ${left === 1 ? 'time' : 'times'}.` : `It grew because “${b.t}” was skipped ${b.n} times. Do it 3 times this week to beat it.` : `You did “${b.t}” ${LIVES} times. That is ${PRIZE} points for you!`}</p>
    {left > 0 && <button className="quiet" onClick={() => setUI({ ask: { task: { t: b.t, m: b.m, k: null, start: null, lo: 0, hi: 1440 } } })}><Sym n="find" />Find a time to hit it</button>}</div></section>
}
/** In Rewards: every monster so far. */
export function BossList() {
  const l = Object.entries(bosses()).sort((a, z) => z[0].localeCompare(a[0])) as [string, Boss][], router = useRouter(), now = boss()?.m
  return <section className="panel"><h2>Weekly bosses</h2><p className="soft">The task you skip most becomes a monster on Monday. Do it 3 times that week and it is beaten.</p>
    {l.length ? <ul className="bosses">{l.map(([m, b]) => { const h = Math.min(LIVES, hits(m, b)), won = h >= LIVES; return <li key={m} className={won || m === now ? '' : 'fled'}><Monster n={shape(b)} h={h} /><b>{nameOf(b)}</b><span className="soft">{b.t}</span><span className="soft">{won ? 'Beaten' : m === now ? `${LIVES - h} to go` : 'It got away'}, {fmt(m, { day: 'numeric', month: 'short' })}</span></li> })}</ul>
      : <p className="gapt">No monster so far. One appears when something is skipped twice within two weeks. <button className="linky" onClick={() => router.push('/')}>Back to Today</button></p>}</section>
}
