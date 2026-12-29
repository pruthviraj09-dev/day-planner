'use client'
import { useState } from 'react'
import { add, date, fmt, today } from '@/lib/time'
import { change, cheer } from '@/lib/store'
import { addQuit, clean, clearSlip, dropQuit, goal, quitReport, quits, slipOn, slipQuit, triggers, type Quit } from '@/lib/quit'
import { Sym } from './Sym'

const E: [RegExp, string][] = [[/smok|cigar|vap/i, '🚭'], [/alcohol|drink|beer/i, '🍺'], [/scroll|phone|insta|reel|social|youtube/i, '📱'], [/sugar|sweet|chocolate/i, '🍬'], [/junk|fast food|snack|pizza|chips/i, '🍟'], [/coffee|caffeine/i, '☕'], [/nail/i, '💅'], [/late|sleep/i, '🌙'], [/spend|shopping|buy/i, '🛍️'], [/soda|cola/i, '🥤'], [/game|gaming/i, '🎮']]
const face = (t: string) => E.find(([r]) => r.test(t))?.[1] ?? '🙅'
const IDEAS = ['Smoking', 'Late night scrolling', 'Junk food', 'Too much sugar', 'Biting nails', 'Impulse shopping']
/** Asks what set it off, then writes it down. Never a telling-off. */
function Slip({ q, k, close }: { q: Quit; k: string; close: () => void }) {
  const [w, setW] = useState(''), [on, setOn] = useState(k), save = (why?: string) => { if (!on || on > today()) return; const n = clean(q).now; change(() => slipQuit(q.id, on, why), `${q.t} noted${on === today() ? '' : ` on ${fmt(on, { weekday: 'long' })}`}.`); cheer(n >= 7 ? `${n} clean days are still ${n} clean days. We go again. 💙` : 'Thank you for being honest. Tomorrow is day one, and I am with you. 💙', 'love'); close() }
  return <form className="slipbox" onSubmit={e => { e.preventDefault(); save(w) }}><p><b>What set it off?</b></p><div className="row">{triggers().map(x => <button key={x} type="button" className="quiet" onClick={() => save(x)}>{x}</button>)}</div>
    <div className="pair"><label>Something else<input value={w} maxLength={40} onChange={e => setW(e.target.value)} /></label><label>Which day<input type="date" value={on} max={today()} onChange={e => setOn(e.target.value)} /></label></div>
    <div className="row"><button className="main"><Sym n="save" />Save</button><button type="button" className="quiet" onClick={close}>Cancel</button></div></form>
}
function Card({ q }: { q: Quit }) {
  const c = clean(q), g = goal(c.now), [slip, setSlip] = useState<string | null>(null), t = today(), hit = slipOn(q.id, t)
  return <li className="panel quit"><div className="qtop"><span className="qface" aria-hidden="true">{face(q.t)}</span><div><h3>{q.t}</h3><p className="soft">Best: {c.best} {c.best === 1 ? 'day' : 'days'}</p></div><button className="x" aria-label={`Remove ${q.t}`} onClick={() => change(() => dropQuit(q.id), `${q.t} removed.`)}><Sym n="x" size={18} /></button></div>
    <p className="cleanrun"><b>{c.now}</b> {c.now === 1 ? 'clean day' : 'clean days'}</p>
    <div className="toward"><i style={{ width: `${c.now / g * 100}%` }} /></div><p className="soft">{g - c.now} to go until {g} days</p>
    <div className="last14">{Array.from({ length: 14 }, (_, i) => add(t, i - 13)).map(k => { const s = slipOn(q.id, k), name = fmt(k, { weekday: 'long', day: 'numeric', month: 'long' }); return <button key={k} className={s ? 'bad' : k >= q.from ? 'good' : ''} aria-label={`${q.t}, ${name}: ${s ? 'slipped, tap to clear' : k >= q.from ? 'clean, tap to note a slip' : 'not tracked yet'}`} title={`${name}${s?.w ? `: ${s.w}` : ''}`} onClick={() => s ? change(() => clearSlip(q.id, k), `${q.t}: ${fmt(k, { weekday: 'long' })} is clean again.`) : setSlip(k)}>{date(k).getDate()}</button> })}</div>
    {slip ? <Slip key={slip} q={q} k={slip} close={() => setSlip(null)} /> : <button className="quiet" onClick={() => setSlip(t)}>{hit ? `Again today (${hit.n} so far)` : 'I slipped'}</button>}</li>
}
/** On the Habits page. */
export function Quits() {
  const l = quits(), [t, setT] = useState(''), ideas = IDEAS.filter(i => !l.some(q => q.t === i)), start = (x: string) => { if (!x.trim()) return; change(() => addQuit(x), `${x.trim()} is on the list. Day one starts now.`); cheer('Brave choice. One clean day at a time. 💙', 'love'); setT('') }
  return <section className="quits"><h2>Things I want to stop</h2><p className="soft">Note a slip on any day, tap it again to take it back. Only you can see this.</p>
    {l.length > 0 && <ul className="habs">{l.map(q => <Card key={q.id} q={q} />)}</ul>}
    <div className="panel gapt"><div className="row">{ideas.map(i => <button key={i} className="quiet" onClick={() => start(i)}>{face(i)} {i}</button>)}</div><form className="quitadd gapt" onSubmit={e => { e.preventDefault(); start(t) }}><input aria-label="Something to stop" value={t} maxLength={40} placeholder="Something else" onChange={e => setT(e.target.value)} /><button className="main"><Sym n="add" />Add</button></form></div></section>
}
/** On Today, only when there is something to stop. */
export function QuitToday() {
  const l = quits(), [slip, setSlip] = useState<Quit | null>(null); if (!l.length) return null
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="fire" size={24} />Staying clean</h2></div>{slip ? <Slip q={slip} k={today()} close={() => setSlip(null)} /> : <ul className="qrows">{l.map(q => { const n = clean(q).now; return <li key={q.id}><span>{face(q.t)} <b>{q.t}</b><span className="soft">{n ? `${n} clean ${n === 1 ? 'day' : 'days'}` : 'Noted for today'}</span></span><button className="quiet" onClick={() => setSlip(q)}>I slipped</button></li> })}</ul>}</section>
}
/** In the weekly and monthly report. */
export function QuitReport({ from, n }: { from: string; n: number }) {
  const l = quitReport(from, n), word = n === 7 ? 'week' : 'month'; if (!l.length) return null
  return <div><h3 className="with"><Sym n="fire" size={20} />Things you are stopping</h3><ul className="faults">{l.map(x => <li key={x.q.id} className={x.times ? '' : 'fine'}><span aria-hidden="true">{face(x.q.t)}</span><div><b>{x.q.t}</b><p>{x.times ? `${x.clean} of ${x.days} days clean, slipped ${x.times} ${x.times === 1 ? 'time' : 'times'}.` : `All ${x.days} ${x.days === 1 ? 'day' : 'days'} clean!`}{x.was != null && x.was !== x.times ? ` ${Math.abs(x.was - x.times)} ${x.times < x.was ? 'fewer' : 'more'} than the ${word} before.` : ''}</p>
    <p className="soft">{x.why ? `Mostly set off by: ${x.why.toLowerCase()}. ` : ''}{x.weekday != null ? `Watch out for ${fmt(x.hit.find(k => date(k).getDay() === x.weekday)!, { weekday: 'long' })}s.` : ''}</p></div></li>)}</ul></div>
}
