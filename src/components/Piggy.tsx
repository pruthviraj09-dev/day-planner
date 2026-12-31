'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { fmt, today } from '@/lib/time'
import { change, cheer, patchDay, setUI, ui } from '@/lib/store'
import { addBuy, monthOf } from '@/lib/buy'
import { budgetOf, money } from '@/lib/money'
import { addSkip, dropSkip, piggy, sawFull, setGoal, smashPig, type Won } from '@/lib/piggy'
import { showEdit } from './Editor'
import { Me } from './Me'
import { Sym } from './Sym'

const digits = (v: string) => v.replace(/\D/g, '').slice(0, 9)
const BODY = 'M44 88C44 48 84 30 122 30s76 22 76 58-34 60-76 60-78-20-78-60z'
/** A glass pig: the gold inside stands as high as the goal is reached. */
export function Pig({ part, className = '' }: { part: number; className?: string }) {
  const id = useId(), top = 148 - Math.max(0, Math.min(1, part)) * 112, o = { stroke: '#0b0b10', strokeWidth: 6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
  return <svg className={`pig ${className}`} viewBox="0 0 236 176" aria-hidden="true"><clipPath id={id}><path d={BODY} /></clipPath>
    <path d="M44 84q-26-2-22-22t20-4-10 20" fill="none" {...o} /><path d="M72 132v34h26v-28M146 138v28h26v-34" fill="#e57fbd" {...o} /><path d="M142 42l10-32 28 32z" fill="#e57fbd" {...o} />
    <path d={BODY} fill="#ffdcef" /><g clipPath={`url(#${id})`}>{part > 0 && <g className="gold" style={{ transform: `translateY(${top}px)` }}><path d="M30 0q14-7 28 0t28 0 28 0 28 0 28 0 28 0V130H30z" fill="#ffc22e" />{Array.from({ length: 24 }, (_, i) => <circle key={i} cx={46 + i % 8 * 21 + (i >> 3) % 2 * 10} cy={20 + (i >> 3) * 27} r="11" fill="#ffd666" stroke="#b97f00" strokeWidth="3" />)}</g>}<path d="M40 100q80 60 164-6v60H40z" fill="#c2478f" opacity=".18" /></g>
    <path d={BODY} fill="none" {...o} /><path d="M62 78q6-22 28-31" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" /><path d="M106 38h32" fill="none" {...o} strokeWidth={9} />
    <ellipse cx="196" cy="92" rx="22" ry="18" fill="#e57fbd" {...o} /><circle cx="190" cy="92" r="3.500" /><circle cx="203" cy="92" r="3.500" /><circle cx="164" cy="74" r="6" /></svg>
}

/** On the Money page: the pig on his desk, what went in, and what it is for. */
export function PigCard() {
  const p = piggy(), [edit, setEdit] = useState(false), budget = budgetOf(monthOf(today())), left = p.goal - p.sum
  const from = [p.days > 0 && `${money(p.days)} from ${p.quiet} ${p.quiet === 1 ? 'day' : 'days'} under your daily amount`, p.skipped > 0 && `${money(p.skipped)} from things you skipped`, p.given > 0 && `${money(p.given)} you put in yourself`].filter(Boolean).join(', ')
  return <section className="panel pigcard"><div className="pigdesk" aria-hidden="true"><Me p={p.full ? 'adore' : p.part > .5 ? 'laughing' : 'happy'} /><i className="plank" /><span key={p.sum} className="pigspot">{p.sum > 0 && <i className="coin" />}<Pig part={p.goal ? p.part : p.sum ? .3 : 0} className={p.full ? 'wobble' : ''} /></span></div>
    <div className="pigside"><div className="head"><h2 className="with"><Sym n="coins" size={24} />Piggy bank</h2>{p.goal > 0 && !edit && <button className="quiet" onClick={() => setEdit(true)}>Change goal</button>}</div>
      <p><strong className="big">{money(p.sum)}</strong>{p.goal > 0 && ` of ${money(p.goal)}${p.t ? ` for ${p.t}` : ''}`}</p>
      {p.full ? <div className="row"><button className="main" onClick={() => setUI({ smash: 'open' })}>🔨 Smash it open</button></div>
        : <p className="soft">{p.sum ? `${from}.${p.goal ? ` ${money(left)} to go.` : ''}` : budget ? 'It fills up when you skip something, or stay under your daily amount.' : 'It fills up when you skip something. Set a budget under Spent, and days under your daily amount count too.'}</p>}
      {(!p.goal || edit) && <Goal key={String(edit)} t={edit ? p.t : ''} n={edit ? p.goal : 0} done={() => setEdit(false)} />}
      {p.ask && <div className="pigask"><span>Nothing noted for yesterday.</span><button className="quiet" onClick={() => { change(() => patchDay(p.ask!, { noSpend: true }), 'Yesterday counts as a day without spending.'); cheer('A free day. The pig loves those. 🐷', 'money') }}>I spent nothing</button></div>}
      <SkipForm />
      {p.skips.length > 0 && <details><summary>What you skipped ({p.skips.length})</summary><ul className="plain skips">{[...p.skips].reverse().map(s => <li key={s.id}><span>{s.t} <span className="soft">{fmt(s.k, { day: 'numeric', month: 'short' })}</span></span><b>{money(s.p)}</b><button className="x" aria-label={`Take ${s.t} out again`} title="Take out" onClick={() => change(() => dropSkip(s.id), `${s.t} is out of the piggy bank.`)}><Sym n="x" size={18} /></button></li>)}</ul></details>}
      <p className="soft small">{p.won.length ? `Smashed so far: ${p.won.slice(-3).map(w => `${w.t || 'Savings'} (${money(w.p)})`).join(', ')}. ` : ''}This keeps count. The money itself stays in your account.</p></div></section>
}
function Goal({ t: t0, n, done }: { t: string; n: number; done: () => void }) {
  const [t, setT] = useState(t0), [p, setP] = useState(n ? String(n) : ''), amount = useRef<HTMLInputElement>(null)
  return <form className="spendform" onSubmit={e => { e.preventDefault(); if (!+p) return amount.current?.focus(); change(() => setGoal(t, +p), 'Your goal is set.'); done() }}><input aria-label="What you are saving for" value={t} maxLength={40} placeholder="Saving for headphones" onChange={e => setT(e.target.value)} /><input ref={amount} aria-label="How much you need" value={p} inputMode="numeric" placeholder="Goal" onChange={e => setP(digits(e.target.value))} /><button className="main"><Sym n="save" />Set goal</button></form>
}
function SkipForm() {
  const [t, setT] = useState(''), [p, setP] = useState(''), amount = useRef<HTMLInputElement>(null)
  return <form className="spendform" onSubmit={e => { e.preventDefault(); if (!+p) return amount.current?.focus(); skip(t.trim() || 'Something', +p); setT(''); setP('') }}><input aria-label="Something you skipped" value={t} maxLength={40} placeholder="I skipped a pizza" onChange={e => setT(e.target.value)} /><input ref={amount} aria-label="What it would have cost" value={p} inputMode="numeric" placeholder="Amount" onChange={e => setP(digits(e.target.value))} /><button className="quiet"><Sym n="add" />Drop it in</button></form>
}
/** Puts the price of something you did not buy in the pig. `also` happens in the same step, so one undo takes both back. */
export function skip(t: string, p: number, also?: () => void) { change(() => { also?.(); addSkip(t, p) }, `${money(p)} goes in the piggy bank.`); cheer(`${money(p)} stays with you. Clink! 🐷`, 'money') }

const COLORS = ['#ffc22e', '#f0451f', '#2f8fd6', '#7ccf9a', '#f3a0d3', '#b39af0']
/** The goal is reached: he gets the hammer out. */
export function Smash() {
  const ref = useRef<HTMLDialogElement>(null), [p] = useState(piggy), [won, setWon] = useState<Won | null>(ui.smash && ui.smash !== 'open' ? ui.smash : null)
  useEffect(() => showEdit(ref.current), [])
  useEffect(() => { if (won) ref.current?.querySelector<HTMLElement>('h2')?.focus() }, [won])
  const close = () => { if (!won) sawFull(); setUI({ smash: null }) }, hit = () => { const w = smashPig(); setWon(w); setUI({ smash: w, toast: null }) /* an old Undo would glue it together again */ }
  const name = won ? won.t : p.t
  return <dialog ref={ref} className="splurge near smash" aria-label="Your piggy bank is full" onCancel={e => { e.preventDefault(); close() }}>
    <div className="stagebox">{won ? <><Me p="smash" className="swing" /><span className="broke" aria-hidden="true"><Pig part={1} className="half" /><Pig part={1} className="half right" /></span></> : <><Me p="adore" /><Pig part={1} className="wobble" /></>}</div>
    {won && <div className="confetti" aria-hidden="true">{Array.from({ length: 44 }, (_, i) => { const a = i * 2.4, r = 9 + i * 7 % 17; return <i key={i} className={i % 4 ? '' : 'round'} style={{ background: i % 4 ? COLORS[i % 6] : '#ffc22e', ['--x' as string]: `${(Math.cos(a) * r).toFixed(1)}rem`, ['--y' as string]: `${(Math.sin(a) * r * .7 - 5).toFixed(1)}rem`, ['--r' as string]: `${i * 97 % 720}deg`, animationDelay: `${.32 + i % 5 * .03}s` }} /> })}</div>}
    <div className="talk"><h2 tabIndex={-1}>{won ? `${money(won.p)}! You did it.` : 'Your piggy bank is full!'}</h2>
      <p>{won ? `All of it is money you did not spend.${name ? ` Now ${name} is really yours to get.` : ' Treat yourself to something good.'}` : `${money(p.sum)}${name ? ` for ${name}` : ''}. He already has the hammer out.`}</p>
      <div className="row">{won ? <>{name && <button className="main" onClick={() => { setUI({ smash: null }); change(() => addBuy(name, monthOf(today()), won.p), `${name} is on your buying list.`) }}><Sym n="buy" />Put it on my buying list</button>}<button className={name ? 'quiet' : 'main'} onClick={close}>Start a new one</button></>
        : <><button className="main" onClick={hit}>🔨 Smash it!</button><button className="quiet" onClick={close}>Not yet</button></>}</div></div>
  </dialog>
}
