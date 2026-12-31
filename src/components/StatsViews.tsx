'use client'
import { fmt, span } from '@/lib/time'
import { day } from '@/lib/store'
import { CATS, type Cat } from '@/lib/engine'
import { FACES } from '@/lib/me'
import { moods, ring, weekStory } from '@/lib/glance'
import { truths } from '@/lib/honest'
import { meter } from '@/lib/worklife'
import { LevelBar } from './Levels'
import { Me } from './Me'
import { Sym } from './Sym'
import type { Pose } from '@/lib/me'

export type StatTab = 'now' | 'time' | 'feel' | 'views' | 'back'
/** The one thing in the numbers that is worth a tap today, or else your level. */
export function Pointer({ go }: { go: (t: StatTab) => void }) {
  const off = truths().find(t => t.off), w = meter()
  const strip = (p: Pose, t: string, l: string, to: StatTab, b: string) => <section className="strip"><Me p={p} className="face tall" /><p><b>{t}</b><span className="soft">{l}</span></p><div className="row"><button className="quiet" onClick={() => go(to)}>{b}</button></div></section>
  if (w.state === 'habit') return strip('angry', 'Work keeps running late', `${w.five} of your last ${w.of} work days.`, 'time', 'Show me')
  if (off) return strip('plan', `${off.t} takes ${span(off.real)}, not ${span(off.plan)}`, 'Your plan can be more honest.', 'time', 'Have a look')
  return <LevelBar onOpen={() => go('views')} />
}

/* ---------- the day ring ---------- */
const C = 2 * Math.PI * 40
export function DayRing({ n }: { n: number }) {
  const r = ring(n); if (!r) return <section className="panel"><h2 className="with"><Sym n="clock" size={24} />Your average day</h2><p className="soft gapt">Tick things on Today and your 24 hours fill up here.</p></section>
  const parts = [{ id: 'sleep', name: 'Sleep', m: r.sleep, c: '#5a6bb8' }, ...r.cats.map(x => ({ id: x.c as Cat | string, name: CATS[x.c][0] as string, m: x.m, c: CATS[x.c][1] as string })), { id: 'rest', name: 'Not ticked', m: r.rest, c: '' }].filter(x => x.m > 0), sum = parts.reduce((s, x) => s + x.m, 0)
  let from = 0
  return <section className="panel ringcard"><h2 className="with"><Sym n="clock" size={24} />Your average day</h2><p className="soft">24 hours, from {r.days === 1 ? 'one day' : `${r.days} days`} with something ticked.{r.known < r.days ? ' Nights you did not note go by your plan.' : ''}</p>
    <div className="ringrow"><div className="ring"><svg viewBox="0 0 100 100" role="img" aria-label={parts.map(x => `${x.name} ${span(x.m)}`).join(', ')}>{parts.map(x => { const len = x.m / sum * C, a = from; from += len; return <circle key={x.id} className={x.id === 'rest' ? 'unticked' : ''} cx="50" cy="50" r="40" stroke={x.c || undefined} strokeDasharray={`${Math.max(.4, len - .9)} ${C}`} strokeDashoffset={-a} /> })}</svg><Me p="ok" /></div>
      <ul className="ringkeys">{parts.map(x => <li key={x.id}><i className={x.id === 'rest' ? 'unticked' : ''} style={{ background: x.c || undefined }} /><span>{x.name}</span><b>{span(x.m)}</b></li>)}</ul></div></section>
}

/* ---------- the mood sky ---------- */
const SKY = ['', '🌧️', '⛅', '🌤️', '☀️']
export function MoodSkyCard({ n }: { n: number }) {
  const m = moods(n)
  return <section className="panel skycard"><h2 className="with"><Sym n="mood" size={24} />Your weather</h2>
    {m.n ? <p>{m.up} of {m.n} {m.n === 1 ? 'day' : 'days'} felt good or great.{m.lift == null ? '' : m.lift >= .3 ? <b> Days when you do most of your list feel better.</b> : m.lift <= -.3 ? <b> Full lists do not make you happier. Lighter days feel better.</b> : ' How much you get done hardly changes how you feel.'}</p> : <p className="soft">Tap a face in the evening and each day gets its own weather.</p>}
    <ol className={n > 7 ? 'skies many' : 'skies'}>{m.days.map(d => { const t = `${fmt(d.k, { weekday: 'long', day: 'numeric', month: 'short' })}: ${d.mood ? FACES[d.mood - 1][1] : 'no note'}`; return <li key={d.k} title={t} aria-label={t} className={`m${d.mood ?? 0}`}><span aria-hidden="true">{d.mood ? SKY[d.mood] : '·'}</span><small>{fmt(d.k, n > 7 ? { day: 'numeric' } : { weekday: 'short' })}</small></li> })}</ol></section>
}
export function MoodNotes({ n }: { n: number }) {
  const l = moods(n).days.map(d => d.k).filter(k => day(k).note).reverse()
  return <section className="panel"><h2 className="with"><Sym n="edit" size={24} />What you wrote</h2>{l.length ? <ul className="felt">{l.map(k => { const f = day(k).mood; return <li key={k}>{f ? <Me p={FACES[f - 1][0]} /> : null}<b>{f ? FACES[f - 1][1] : '📝 A note'}</b><span>{day(k).note}</span><small className="soft">{fmt(k, { weekday: 'short', day: 'numeric', month: 'short' })}</small></li> })}</ul> : <p className="soft gapt">You can note how the day went in the last 2 hours before bed.</p>}</section>
}

/* ---------- the week in three cards ---------- */
export function WeekStory() {
  const s = weekStory(); if (!s) return null; const when = s.now ? 'this week' : 'last week'
  const cards: [Pose, string, string, string][] = [
    ['trophy', `Best day ${when}`, s.best ? fmt(s.best.k, { weekday: 'long' }) : 'Still to come', s.best ? `${s.best.done} of ${s.best.of} done.` : 'Tick one thing to start.'],
    ['plant', 'What you kept up', s.kept ? s.kept.t : `${s.done} ${s.done === 1 ? 'thing' : 'things'} done`, s.kept ? `${s.kept.done} of ${s.kept.due} days.` : 'Every one of them counts.'],
    ['detective', 'What slipped', s.slip ? s.slip.t : 'Nothing', s.slip ? `Missed ${s.slip.n === 1 ? 'once' : `${s.slip.n} times`}. The weekly report has a tip.` : 'Keep the same plan.']]
  return <section className="mstory" aria-label={`Three things about ${when}`}>{cards.map(([p, h, t, l], i) => <article key={h} className={`s${[1, 2, 0][i]}`}><Me p={p} className="face tall" /><div><h2>{h}</h2><p><b>{t}</b></p><p>{l}</p></div></article>)}</section>
}
