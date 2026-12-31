'use client'
import { useState } from 'react'
import { fmt, today } from '@/lib/time'
import { useStore } from '@/lib/use-store'
import { catName, safe } from '@/lib/budget'
import { inDays, money, pic, type Bill, type Charge } from '@/lib/money'
import { river, road, story, type Stream } from '@/lib/flow'
import { fund } from '@/lib/fund'
import { invested } from '@/lib/invest'
import { piggy } from '@/lib/piggy'
import { open as openTrips, tripView } from '@/lib/trips'
import { Me } from './Me'
import { Sym } from './Sym'
import { TreePic } from './Tree'

const short = (k: string) => fmt(k, { day: 'numeric', month: 'short' }), K = '#0b0b10'
const line = { stroke: K, strokeWidth: 3.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

/* ---------- the wallet: as thick as what today can still take ---------- */
export function Wallet() {
  const s = safe(), part = s.share > 0 ? Math.max(0, Math.min(1, s.now / s.share)) : 0, notes = Math.ceil(part * 5), fat = part * 16
  if (!s.budget) return null
  return <svg className="wallet" viewBox="0 0 180 132" role="img" aria-label={`Your wallet, ${Math.round(part * 100)}% of today’s money is still in it`}>
    <ellipse cx="90" cy="125" rx="72" ry="6" fill="#0002" />
    {Array.from({ length: notes }, (_, i) => <g key={i} className="note" transform={`rotate(${(i - (notes - 1) / 2) * 5} 90 110)`}><rect x="36" y={22 + (4 - i) * 3} width="104" height="60" rx="6" fill={i % 2 ? '#8fd6a5' : '#6fc48c'} {...line} /><circle cx="88" cy={40 + (4 - i) * 3} r="8" fill="#e6f8ea" {...line} strokeWidth={2.5} /></g>)}
    {!notes && <g className="moth" fill="#d9c8ef" {...line} strokeWidth={2.5}><path d="M90 34q-16-16-20-2t20 8q16 6 20-8t-20 2z" /><path d="M90 30v14" fill="none" /></g>}
    <path d={`M20 ${62 - fat / 2}Q90 ${54 - fat / 2} 160 ${62 - fat / 2}V112Q160 122 150 122H30Q20 122 20 112Z`} fill="#a8623a" {...line} strokeWidth={4} />
    <path d={`M28 ${72 - fat / 2}Q90 ${64 - fat / 2} 152 ${72 - fat / 2}`} fill="none" stroke="#f0c79c" strokeWidth="2.5" strokeDasharray="5 5" strokeLinecap="round" />
    <path d="M168 80H130Q120 80 120 91T130 102H168Z" fill="#8a4c2a" {...line} strokeWidth={4} /><circle cx="134" cy="91" r="5.500" fill="#ffc22e" {...line} strokeWidth={2.5} /></svg>
}

/* ---------- the river ---------- */
const STREAM: Record<Stream['id'], [string, string, string]> = { bills: ['🧾', 'Bills and subscriptions', '#2f8fd6'], daily: ['☕', 'Daily expenses', '#ff9d6e'], shop: ['🛍️', 'Bought from your list', '#ffc22e'], come: ['⏳', 'Still to come', '#9aa9b8'], save: ['🐷', 'Savings', '#e06fa8'], invest: ['🌱', 'Investing', '#1c7f4c'], left: ['💧', 'Left', '#7fd4ee'] }
export function River() {
  const r = river(), [at, setAt] = useState<Stream['id'] | null>(null), [all, setAll] = useState(false), sel = r.streams.find(s => s.id === at), gap = 1.6
  if (!r.streams.length) return <p className="soft gapt">Set a budget or note something you spent, and it starts to flow.</p>
  // each stream leaves the river as wide as its share, and drifts apart from the next one
  const room = 100 - gap * (r.streams.length - 1); let a = 0, b = 0
  const bands = r.streams.map(s => { const w = s.p / r.total, x = a, y = b, top = w * 100, low = w * room; a += top; b += low + gap; return { ...s, d: `M${x} 14C${x} 55 ${y} 45 ${y} 100H${y + low}C${y + low} 45 ${x + top} 55 ${x + top} 14Z`, mid: y + low / 2, low } })
  return <div className="river"><p className="source">{r.from === 'salary' ? <>Salary <b>{money(r.source)}</b></> : r.from ? <>Budget <b>{money(r.source)}</b></> : <>Spent so far <b>{money(r.total)}</b></>}{r.over >= 1 && <b className="hot"> · {money(r.over)} more than there is</b>}</p>
    <div className="flow" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none">
      {bands.map(s => <path key={s.id} d={s.d} fill={STREAM[s.id][2]} className={at && at !== s.id ? 'dim' : ''} onClick={() => { setAt(at === s.id ? null : s.id); setAll(false) }} />)}<path d="M0 0H100V15H0Z" fill="#3fa9d6" /><path className="ripple" d="M4 7H26M40 5H58M70 9H92" /></svg>
      {bands.map(s => s.low > 8 && <i key={s.id} style={{ left: `${s.mid}%` }}>{STREAM[s.id][0]}</i>)}</div>
    <ul className="streams">{r.streams.map(s => <li key={s.id}><button aria-pressed={at === s.id} onClick={() => { setAt(at === s.id ? null : s.id); setAll(false) }}><i style={{ background: STREAM[s.id][2] }} /><span>{STREAM[s.id][1]}</span><b>{money(s.p)}</b></button></li>)}</ul>
    {sel && <div className="inflow">{sel.items.length ? <><ul className="plain">{sel.items.slice(0, all ? 300 : 5).map((x, i) => <li key={i}><span>{x.t}{x.d && <span className="soft"> {short(x.d)}</span>}</span><b>{money(x.p)}</b></li>)}</ul>{sel.items.length > 5 && <button className="quiet gapt" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${sel.items.length}`}</button>}</>
      : <p className="soft">{sel.id === 'left' ? 'Not spent and not promised to anything yet.' : 'Set aside by your payday plan. You can change it under Coming up.'}</p>}</div>}</div>
}

/* ---------- the month road ---------- */
export function Road({ pay, edit }: { pay: (c: Charge) => void; edit: (b: Bill) => void }) {
  const r = road(), n = r.stops.length, has = r.low != null, top = Math.max(1, ...r.stops.map(s => s.p ?? 0)), base = Math.min(0, r.low?.p ?? 0), y = (p: number) => 8 + (top - p) / (top - base) * 84, x = (i: number) => (i + .5) / n * 100
  const goal = r.payday ? 'payday' : short(r.end), says = !r.n ? `No bills until ${goal}.` : `${r.n === 1 ? 'One bill' : `${r.n} bills`}, ${money(r.due)}, until ${goal}.`
  const low = r.low && r.stops.indexOf(r.low), next = r.short ? ` It gets tight ${r.short.k === today() ? 'today' : `on ${short(r.short.k)}`}: up to ${money(-r.low!.p!)} short.` : has && r.low!.p! < top ? ` At its lowest there is about ${money(r.low!.p!)} left, on ${short(r.low!.k)}.` : ''
  return <section className="panel roadcard"><h2 className="with"><Sym n="calendar" size={24} />The road to {r.payday ? 'payday' : short(r.end)}</h2><p>{says}<span className={r.short ? 'hot' : 'soft'}>{next}</span></p>
    <div className="mroad" tabIndex={0} role="group" aria-label="Day by day. Scroll sideways to see more."><ol style={{ ['--n' as string]: n }}>
      {has && <li className="sky" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path className="fill" d={`M${x(0)} ${y(base)}${r.stops.map((s, i) => `L${x(i)} ${y(s.p!)}`).join('')}L${x(n - 1)} ${y(base)}Z`} />{base < 0 && <path className="zero" d={`M0 ${y(0)}H100`} />}<path className="bal" d={r.stops.map((s, i) => `${i ? 'L' : 'M'}${x(i)} ${y(s.p!)}`).join('')} /></svg><i className={r.short ? 'bad' : ''} style={{ left: `${x(low!)}%`, top: `${y(r.low!.p!)}%` }} /></li>}
      {r.stops.map((s, i) => <li key={s.k} className={`stop${i ? '' : ' now'}${has ? '' : ' flat'}`}><div className="pins">{i === n - 1 && r.payday && <span className="flag" title="Payday">💰</span>}
        {s.charges.map(c => { const late = c.k < today(); return <button key={c.b.id + c.m} className={late ? 'late' : ''} title={c.b.t} aria-label={`${c.b.t}, ${money(c.p)}, ${late ? `was due ${short(c.k)}` : `due ${inDays(c.k)}`}. ${c.b.auto ? 'Change it' : 'Mark it paid'}`} onClick={() => c.b.auto ? edit(c.b) : pay(c)}><span aria-hidden="true">{pic(c.b.t, c.b.sub)}</span><small>{money(c.p)}</small></button> })}
        {!i && <Me p="walk" className="walkman" />}</div><span className="mday">{i ? <>{fmt(s.k, { day: 'numeric' })}<small>{i === 1 || s.k.endsWith('-01') ? fmt(s.k, { month: 'short' }) : fmt(s.k, { weekday: 'short' })}</small></> : <b>Today</b>}</span></li>)}</ol></div>
    {has && <p className="soft small">The line is what is left of your budget after bills{r.payday ? '' : ', your buying list'} and your usual daily expenses. {r.n > 0 && 'Tap a bill to mark it paid.'}</p>}</section>
}

/* ---------- the garden ---------- */
export type Plant = 'pig' | 'fund' | 'trips' | 'tree'
/** Everything put away. The pig is not counted twice when the emergency fund already includes it. */
export function putAway() { const f = fund(); return f.have + (f.pig ? 0 : f.inPig) + invested().now }
/** Drops fall on a plant when its number went up while you were looking. */
function Water({ v }: { v: number }) { const [first] = useState(v); return v > first ? <span key={v} className="drops" aria-hidden="true"><i /><i /><i /></span> : null }
const Pot = ({ c }: { c: string }) => <g {...line}><path d="M34 112H86L80 146H40z" fill={c} /><path d="M29 104H91V116H29z" fill={c} /><path d="M29 104H91V116H29z" fill="#fff4" stroke="none" /></g>
function Sprout({ part }: { part: number }) { const h = 14 + part * 54, y = 104 - h; return <svg viewBox="0 0 120 150" aria-hidden="true"><path d={`M60 106Q56 ${y + h / 2} 60 ${y}`} fill="none" {...line} strokeWidth={9} /><path d={`M60 106Q56 ${y + h / 2} 60 ${y}`} fill="none" stroke="#5fc98a" strokeWidth="4" strokeLinecap="round" />
  <path d={`M60 ${y + 4}q-26 2-28-20 24-2 28 20z`} fill="#4fb477" {...line} /><path d={`M60 ${y + 4}q26 2 28-20-24-2-28 20z`} fill="#6fd39a" {...line} />{part > .5 && <path d={`M59 ${y + h * .55}q-20 0-22-14 18-1 22 14z`} fill="#5fc98a" {...line} />}{part >= 1 && <circle cx="60" cy={y - 12} r="10" fill="#ffc22e" {...line} />}<Pot c="#f3a0d3" />
  <circle cx="53" cy="130" r="2.200" /><circle cx="67" cy="130" r="2.200" /><ellipse cx="60" cy="135" rx="8" ry="5.500" fill="#e57fbd" {...line} strokeWidth={2.500} /></svg> }
function Oak({ part }: { part: number }) { const r = part ? 15 + part * 23 : 0, y = 92 - part * 42; return <svg viewBox="0 0 120 150" aria-hidden="true">{part > 0 ? <><path d={`M${54 - part * 5} 146Q55 110 56 ${y}H64Q65 110 ${66 + part * 5} 146Z`} fill="#9a6238" {...line} />
  <g fill="#3f9d66" {...line}><circle cx={60 - r * .7} cy={y} r={r * .72} /><circle cx={60 + r * .7} cy={y} r={r * .72} /><circle cx="60" cy={y - r * .45} r={r} fill="#4fb477" /></g></> : <path d="M52 146Q60 128 68 146Z" fill="#9a6238" {...line} />}</svg> }
const PETAL = ['#ff9d6e', '#b39af0', '#ffc22e']
function Flowers({ n }: { n: number }) { return <svg viewBox="0 0 120 150" aria-hidden="true">{[[60, 78], [30, 98], [90, 94]].slice(0, Math.max(1, Math.min(3, n))).map(([x, y], i) => <g key={i}><path d={`M${x} 146Q${x - 4} ${(y + 146) / 2} ${x} ${y}`} fill="none" {...line} strokeWidth={8} /><path d={`M${x} 146Q${x - 4} ${(y + 146) / 2} ${x} ${y}`} fill="none" stroke="#5fc98a" strokeWidth="3.500" strokeLinecap="round" />
  {n ? <>{[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx={x} cy={y - 12} rx="8" ry="11" transform={`rotate(${a} ${x} ${y})`} fill={PETAL[i]} {...line} strokeWidth={3} />)}<circle cx={x} cy={y} r="7" fill="#fff2c4" {...line} strokeWidth={3} /></> : <path d={`M${x - 9} ${y + 4}Q${x} ${y - 24} ${x + 9} ${y + 4}Q${x} ${y + 12} ${x - 9} ${y + 4}Z`} fill="#9bdcae" {...line} />}</g>)}</svg> }
export function Garden({ at, set }: { at: Plant; set: (p: Plant) => void }) {
  const p = piggy(), f = fund(), t = openTrips(), inv = invested(), saved = t.reduce((n, x) => n + Math.max(0, tripView(x).left), 0)
  const plants: [Plant, string, string, number, React.ReactNode][] = [
    ['pig', 'Piggy bank', p.sum ? money(p.sum) : 'Set up', p.sum, <Sprout key="a" part={p.goal ? p.part : p.sum ? .35 : 0} />],
    ['fund', 'Safety tree', f.have ? money(f.have) : 'Set up', f.have, <Oak key="b" part={f.have ? Math.max(.12, Math.min(1, (f.months ?? 1) / f.goal)) : 0} />],
    ['trips', 'Trips', t.length ? money(saved) : 'Plan one', saved, <Flowers key="c" n={t.length} />],
    ['tree', 'Investments', inv.put ? money(inv.now) : 'Set up', inv.now, <TreePic key="d" />]]
  return <section className="panel gardencard"><h2 className="with"><Sym n="habits" size={24} />Your garden</h2><p className="soft">Everything you put away grows here. Tap a plant to look after it.</p>
    <div className="beds" role="group" aria-label="Your savings">{plants.map(([id, n, v, x, pic]) => <button key={id} aria-pressed={at === id} onClick={() => set(id)}><span className="bed"><Water v={x} />{pic}</span><b>{n}</b><span>{v}</span></button>)}</div></section>
}

/* ---------- the story of the month ---------- */
export function MoneyStory() {
  useStore(); const s = story(); if (!s) return <section className="panel"><h2 className="with"><Sym n="book" size={24} />Your month in three cards</h2><p className="soft">Note a few expenses and your story starts here.</p></section>
  const name = fmt(s.m + '-01', { month: 'long' }), good: [string, string] = s.free ? [`${s.free} ${s.free === 1 ? 'day' : 'days'} without spending`, 'Each one keeps your daily amount higher.'] : s.kept ? [`${money(s.kept)} under budget`, 'You ended the month with money left.'] : ['You wrote it down', 'Knowing where it goes is where it starts.']
  const c = s.change, todo: [string, string] = c ? [`Go easier on ${catName(c.c).toLowerCase()}`, `${money(c.by)} ${c.limit ? 'over its limit' : 'more than usual'}.`] : ['Nothing big', 'Keep going like this.']
  return <section className="mstory" aria-label={`${name} in three cards`}>{([['shocked', `Biggest spend in ${name}`, `${s.big!.t}, ${money(s.big!.p)}`, `On ${short(s.big!.d)}.`], ['trophy', 'Best habit', ...good], ['detective', 'One thing to change', ...todo]] as const).map(([face, h, t, l], i) => <article key={h} className={`s${i}`}><Me p={face} className="face tall" /><div><h2>{h}</h2><p><b>{t}</b></p><p>{l}</p></div></article>)}</section>
}
