'use client'
import { useRouter } from 'next/navigation'
import { clock, fmt, nowMin, span, today } from '@/lib/time'
import { cheer, prefs, setPrefs, setUI } from '@/lib/store'
import { askLeft, LATE, lateWeek, meter, setLeft, skipLeft, stillAtIt, warn, warned, type State } from '@/lib/worklife'
import type { Pose } from '@/lib/me'
import { Me } from './Me'
import { Sym } from './Sym'

const DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'], times = (n: number) => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`
const LOOK: Record<State, [string, string, Pose]> = {
  new: ['Getting to know your evenings', 'After work I ask when you really finished. After three work days the needle starts to move.', 'wink'],
  good: ['Work stays at work', 'Your evenings are your own. Keep it like this.', 'tv'],
  watch: ['Work is creeping in', 'Not a habit yet, but it is worth watching.', 'smirk'],
  habit: ['This is becoming a habit', 'Work takes your evenings more often than not.', 'shocked'] }
/** After work, or the next morning. */
export function LeftAsk() {
  const q = askLeft(); if (!q) return null
  const now = q.k === today(), gone = now ? nowMin() - q.end : 999, opts = [30, 60, 120, 180].filter(m => m <= gone + 10)
  const set = (by: number) => { setLeft(q.k, q.end + by); if (now && by >= LATE) setUI({ shift: { k: q.k, why: 'work', from: q.end, at: q.end + by } }); cheer(by < LATE ? 'On time. The evening is all yours. 🌇' : by < 120 ? 'Noted. Now close the laptop, please. 💛' : 'That was a long one. Be good to yourself tonight. 💛', by < LATE ? 'happy' : 'sleepy') }
  return <section className="strip"><Me p="work" className="face tall" /><p><b>{now ? 'When did you finish work?' : 'When did you finish work yesterday?'}</b><span className="soft">The plan was {clock(q.end)}.</span></p>
    <div className="row"><button className="main" onClick={() => set(0)}><Sym n="done" />On time</button>{opts.map(m => <button key={m} className="quiet" onClick={() => set(m)}>{span(m)} later{m === 180 ? ' or more' : ''}</button>)}{now && <button className="quiet" onClick={() => { stillAtIt(q.k); cheer('Okay. I will ask again in 45 minutes. ⏰', 'smirk') }}>Still working</button>}<button className="quiet" onClick={() => skipLeft(q.k)}>Skip</button></div></section>
}
/** Said once a week when late evenings have become a habit. */
export function WorkWarn() {
  const router = useRouter(); if (!warn()) return null; const m = meter()
  return <section className="strip wlwarn"><Me p="angry" className="face tall" /><p><b>Late work is becoming a habit</b><span className="soft">{m.five} of your last {m.of} work days ran late.{m.on != null ? ` Mostly ${DAYS[m.on]}.` : ''} Shall we protect one evening this week?</span></p><div className="row"><button className="main" onClick={() => { warned(); router.push('/stats?see=work') }}><Sym n="stats" />Show me</button><button className="quiet" onClick={warned}>I know</button></div></section>
}
/** In Stats: the needle and the last two weeks. */
export function WorkCard() {
  const m = meter(), [title, line, pose] = LOOK[m.state], l = m.known.slice(-14), top = Math.max(120, ...l.map(x => x.by)), turn = -90 + m.level * 180
  return <section className="panel wl" id="work"><h2 className="with"><Sym n="work" size={24} />Work-life meter</h2>
    <div className="wltop"><div className="gauge" role="img" aria-label={`${title}. ${m.five} of the last ${m.of} work days ran late.`}><svg viewBox="0 0 200 118"><path d="M18 100A82 82 0 0 1 59 29" stroke="#7ccf9a" /><path d="M64 26.200A82 82 0 0 1 136 26.200" stroke="#ffc22e" /><path d="M141 29A82 82 0 0 1 182 100" stroke="#ff6847" />{m.state !== 'new' && <g className="needle" style={{ transform: `rotate(${turn}deg)` }}><path d="M100 100V40" /></g>}<circle cx="100" cy="100" r="9" /></svg><span className="soft">Balanced</span><span className="soft">Too much</span></div>
      <div className="wlsay"><Me p={pose} /><div><b>{title}</b><p>{line}</p></div></div></div>
    {l.length > 0 && <><h3>Your last {l.length} work {l.length === 1 ? 'day' : 'days'}</h3><div className="wlbars" role="img" aria-label={l.map(x => `${fmt(x.k, { weekday: 'short', day: 'numeric' })}: ${x.by ? span(x.by) + ' late' : 'on time'}`).join(', ')}>{l.map(x => <div key={x.k} title={`${fmt(x.k, { weekday: 'long', day: 'numeric', month: 'short' })}: ${x.by ? span(x.by) + ' late' : 'on time'}`}><span><i className={x.by >= LATE ? 'over' : ''} style={{ height: `${Math.max(4, Math.min(100, x.by / top * 100))}%` }} /></span><small className="soft">{fmt(x.k, { weekday: 'narrow' })}</small></div>)}</div>
      <ul className="plain"><li><span>Late evenings in 4 weeks</span><b>{m.late} of {m.known.length}</b></li><li><span>Extra time worked</span><b>{m.extra ? span(m.extra) : 'None'}</b></li>{m.on != null && <li><span>Mostly on</span><b>{DAYS[m.on]}</b></li>}{m.free.length > 0 && <li><span>Worked on a day off</span><b>{times(m.free.length)}</b></li>}{m.lost.map(([t, n]) => <li key={t}><span>It cost you “{t}”</span><b>{times(n)}</b></li>)}</ul></>}
    {m.state === 'habit' || m.state === 'watch' ? <p className="tip"><b className="with"><Sym n="tip" size={22} />Try this</b>{m.on != null ? `Plan something nice right after work on ${DAYS[m.on]}, so there is a reason to leave.` : 'Pick one evening this week and leave on time, whatever is still open.'}</p> : null}
    <label className="check gapt"><input type="checkbox" checked={prefs().leaving !== false} onChange={e => setPrefs({ leaving: e.target.checked })} /><span>Ask me when I finished work<span className="soft">Once a day, after work. {LATE} minutes past the end counts as late.</span></span></label></section>
}
/** One line in the weekly report. */
export function LateLine({ m }: { m: string }) { const w = lateWeek(m); return w.known ? <p className="lateline"><Sym n="work" />{w.late ? <span><b>{w.late} late {w.late === 1 ? 'evening' : 'evenings'} at work</b>, {span(w.extra)} extra in total.</span> : <span><b>You left work on time</b> every day I know of.</span>}</p> : null }
