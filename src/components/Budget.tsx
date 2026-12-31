'use client'
import Link from 'next/link'
import { useState } from 'react'
import { fmt, today } from '@/lib/time'
import { change, setUI } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { CATS, categories, catFace, catName, catOf, forecast, room, safe, setCat, setLimit, type Cat, type Point, type Row } from '@/lib/budget'
import { lastDay, monthOf } from '@/lib/buy'
import { money } from '@/lib/money'
import type { Entry } from '@/lib/review'
import { Wallet } from './MoneyFlow'
import { WhatIf } from './WhatIf'
import { Sym } from './Sym'

const short = (k: string) => fmt(k, { day: 'numeric', month: 'short' }), digits = (v: string) => v.replace(/\D/g, '').slice(0, 9)

/* ---------- safe to spend ---------- */
export function SafeCard() {
  const s = safe(), over = s.now < 0, broke = s.left + s.used < 0
  if (!s.budget) return <section className="panel safe"><h2 className="with"><Sym n="money" size={24} />Safe to spend today</h2><p className="soft">Set a budget for the month and I will tell you what you can spend each day.</p>
    <button className="main" onClick={() => setUI({ moneyTab: 'spend', moneyTarget: 'month-budget' })}>Set a budget</button></section>
  return <section className="panel safe walletcard"><h2 className="with"><Sym n="money" size={24} />Today’s money</h2><Wallet />
    <div className={over || broke ? 'daybar hot' : 'daybar'} role="img" aria-label={`${money(s.used)} of ${money(s.share)} used`}><i style={{ width: `${s.share > 0 ? Math.min(100, s.used / s.share * 100) : s.used ? 100 : 0}%` }} /></div>
    <p>{broke ? `This month is ${money(-s.left)} over budget.` : over ? `You are ${money(-s.now)} over today’s ${money(s.share)}.` : s.used ? `${money(s.used)} of today’s ${money(s.share)} is used.` : 'Nothing spent yet today.'}{!broke && s.later != null && s.used > 0 ? ` From tomorrow it is ${money(s.later)} a day.` : ''}</p>
    <details><summary>How I worked it out</summary><ul className="plain sums">
      <li><span>Budget</span><b>{money(s.budget)}</b></li><li><span>Spent before today’s daily expenses</span><b>−{money(s.spent - s.used)}</b></li>
      {s.due > 0 && <li><span>Bills still to come</span><b>−{money(s.due)}</b></li>}{s.wish > 0 && <li><span>Still on your buying list</span><b>−{money(s.wish)}</b></li>}
      {s.pig > 0 && <li><span>In your piggy bank</span><b>−{money(s.pig)}</b></li>}
      <li><span>Shared over {s.days} {s.days === 1 ? 'day' : 'days'}</span><b>{money(s.share)} a day</b></li></ul></details></section>
}
/** The same number on Today, one tap away from the rest. */
export function SafeChip() {
  const s = safe(); if (!s.budget) return null
  return <Link href="/money" className="safechip">💰 {money(Math.max(0, s.now))} safe to spend</Link>
}

/* ---------- forecast ---------- */
export function Forecast() {
  const [extra, setExtra] = useState(0), f = forecast(), end = lastDay(monthOf(today())), title = <h2 className="with"><Sym n="race" size={24} />Where this month ends</h2>
  if (!f) return <section className="panel fore">{title}<p className="soft">Note what you spend for 3 days. Then I can tell you where the month is heading.</p><WhatIf p={extra} set={setExtra} /></section>
  const rest = f.path.filter(p => p.ahead).length, keep = rest ? Math.max(0, Math.floor(f.left / rest)) : 0
  const says = !f.budget ? 'Set a budget to see if that is fine.' : f.over < 1 ? `That is ${money(-f.over)} under your budget.`
    : f.spent > f.budget ? `You passed your budget on ${short(f.passed!)}.` : f.left < 0 ? `That is ${money(f.over)} over. Bills and your buying list alone go past the budget, so something there has to wait.`
      : `That is ${money(f.over)} over. You would pass your budget on ${short(f.passed ?? end)}. Keep daily expenses to ${money(keep)} a day to stay in it.`
  return <section className="panel fore">{title}<p><strong className={f.budget && f.over >= 1 ? 'big hot' : 'big'}>{money(f.total)}</strong> by {short(end)}</p><p>{says}</p>
    <Line path={f.path} budget={f.budget} extra={extra} />
    <p className="soft small">Based on about {money(f.pace)} a day in daily expenses lately, plus bills and your buying list.{f.once ? ` ${f.once.t} for ${money(f.once.p)} looks like a one-off, so I do not repeat it.` : ''}</p><WhatIf p={extra} set={setExtra} /></section>
}
function Line({ path, budget, extra }: { path: Point[]; budget: number; /** a purchase to try out */ extra: number }) {
  const [at, setAt] = useState<number | null>(null), n = path.length - 1, now = path.findLastIndex(p => !p.ahead), top = Math.max(budget, path[n].p + extra) * 1.12 || 1
  const x = (i: number) => i / n * 100, y = (p: number) => 100 - p / top * 100, draw = (l: Point[], from: number) => l.map((p, i) => `${i ? 'L' : 'M'}${x(i + from)} ${y(p.p)}`).join('')
  const p = at == null ? null : path[at], step = (d: number) => setAt(Math.min(n, Math.max(0, (at ?? now) + d)))
  return <div className="fline"><div className="plot" tabIndex={0} role="img" aria-label={`Spending this month: ${money(path[now].p)} so far, ${money(path[n].p)} expected at the end${extra ? `, ${money(path[n].p + extra)} with the purchase` : ''}${budget ? `, budget ${money(budget)}` : ''}. Use the arrow keys to read each day.`}
      onPointerMove={e => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.min(n, Math.max(0, Math.round((e.clientX - b.left) / b.width * n)))) }} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
      onKeyDown={e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); step(d) } }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="base" d="M0 100H100" />{budget > 0 && <path className="cap" d={`M0 ${y(budget)}H100`} />}
        <path className="ahead" d={draw(path.slice(now), now)} />{extra > 0 && <path className="with" d={`M${x(now)} ${y(path[now].p)}${path.slice(now).map((q, i) => `L${x(i + now)} ${y(q.p + extra)}`).join('')}`} />}<path className="sofar" d={draw(path.slice(0, now + 1), 0)} />{at != null && <path className="cross" d={`M${x(at)} 0V100`} />}</svg>
      {budget > 0 && <span className="caplabel" style={{ top: `${y(budget)}%` }}>Budget</span>}
      <i style={{ left: `${x(now)}%`, top: `${y(path[now].p)}%` }} />{p && at !== now && <i style={{ left: `${x(at!)}%`, top: `${y(p.p)}%` }} />}
      {p && <output style={{ left: `${x(at!)}%`, translate: `${-x(at!)}% 0` }}><b>{money(p.p)}</b> {p.ahead ? 'expected by' : 'spent by'} {short(p.k)}{extra > 0 && p.ahead ? `, ${money(p.p + extra)} with this` : ''}</output>}</div>
    <div className="days" aria-hidden="true">{now >= 5 && <span style={{ left: 0 }}>{short(path[0].k)}</span>}<span style={{ left: `${x(now)}%`, translate: `${-x(now)}% 0` }}><b>Today</b></span>{n - now >= 5 && <span style={{ right: 0 }}>{short(path[n].k)}</span>}</div>
    <ul className="keys small"><li><i className="k1" />So far</li>{now < n && <li><i className="k2" />Expected</li>}{extra > 0 && <li><i className="k3" />With this</li>}</ul></div>
}

/* ---------- categories ---------- */
/** Shows where a payment was sorted, and moves it when the guess was wrong. */
export function CatPick({ t, kind }: { t: string; kind?: Entry['kind'] }) {
  return <select className="catpick" aria-label={`Category of ${t}`} value={catOf(t, kind)} onChange={e => { const c = e.target.value as Cat; change(() => setCat(t, c), `${t} now goes to ${catName(c)}, also next time.`) }}>{CATS.map(([c, i, n]) => <option key={c} value={c}>{i} {n}</option>)}</select>
}
/** While you type: where it will go, and what is left there. */
export function CatHint({ t, p }: { t: string; p: number }) {
  if (!t.trim()) return null
  const c = catOf(t), left = room(t), after = left == null ? null : left - p
  return <p className="soft cathint" aria-live="polite">{catFace(c)} Goes to {catName(c)}{after == null ? '' : after < 0 ? <b className="hot">, {money(-after)} over its limit</b> : `, ${money(after)} left ${p ? 'after this' : 'this month'}`}</p>
}
/** What to say about the limit once `p` was added. */
export const limitNote = (t: string, p: number) => { const l = room(t); if (l == null) return ''; const n = catName(catOf(t)); return l - p < 0 ? ` ${n} is ${money(p - l)} over its limit.` : ` ${money(l - p)} left for ${n}.` }

export function Limits() {
  useStore()
  const l = categories(), sum = l.reduce((s, r) => s + r.limit, 0), budget = safe().budget
  return <section className="panel limits"><div className="head"><h2 className="with"><Sym n="list" size={24} />Category limits</h2>{sum > 0 && <span className="soft">{money(sum)} in total</span>}</div>
    <p className="soft">I sort each payment by its name. Open a category to see what is in it, or to move something.</p>
    <ul>{l.map(r => <Limit key={r.c} r={r} />)}</ul>
    {budget > 0 && sum > budget && <p className="hot">Your limits add up to {money(sum - budget)} more than your budget.</p>}</section>
}
function Limit({ r }: { r: Row }) {
  const [open, setOpen] = useState(false), name = catName(r.c), over = r.limit > 0 && r.spent > r.limit, near = !over && r.limit > 0 && r.spent >= r.limit * .8
  return <li><div className="lrow"><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><span aria-hidden="true">{catFace(r.c)}</span><b>{name}</b><Sym n="next" size={16} /></button>
      <label><span className="soft">Limit</span><input inputMode="numeric" aria-label={`Limit for ${name}`} value={r.limit || ''} placeholder={r.usual ? String(r.usual) : 'None'} onChange={e => setLimit(r.c, +digits(e.target.value))} /></label></div>
    {r.limit > 0 && <div className={over ? 'meter over' : 'meter'} role="img" aria-label={`${Math.round(r.spent / r.limit * 100)}% used`}><i style={{ width: `${Math.min(100, r.spent / r.limit * 100)}%` }} /></div>}
    <p className="soft">{money(r.spent)} spent{over ? <b className="hot"> · {money(r.spent - r.limit)} over</b> : r.limit ? <> · {money(r.limit - r.spent)} left{near && <b className="hot"> · nearly there</b>}</> : ''}{r.usual > 0 && ` · usually ${money(r.usual)} a month`}</p>
    {open && (r.items.length ? <ul className="inside">{r.items.map((e, i) => <li key={e.id ?? e.kind + e.t + e.d + i}><span><b>{e.t}</b><span className="soft">{short(e.d)}</span></span><strong>{money(e.p)}</strong><CatPick t={e.t} kind={e.kind} /></li>)}</ul> : <p className="soft inside">Nothing here this month.</p>)}</li>
}
