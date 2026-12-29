'use client'
import { clock, nowMin, span } from '@/lib/time'
import { change, cheer, prefs, say, setPrefs } from '@/lib/store'
import { accept, answer, askTime, choices, fitted, NEED, refuse, truths, type Truth } from '@/lib/honest'
import { emoji } from './Icon'
import { Me } from './Me'
import { Sym } from './Sym'

/** After something is done: how long was it really? */
export function HonestAsk({ k }: { k: string }) {
  const o = askTime(k, nowMin()); if (!o) return null; const m = o.z - o.a
  return <section className="strip"><Me p="wink" className="face" /><p><b>How long did “{o.t}” take?</b><span className="soft">You planned {span(m)}. A few answers and I know your real times.</span></p>
    <div className="row lens">{[...choices(m), m].sort((a, b) => a - b).map(x => <button key={x} onClick={() => { answer(k, o.id, x); if (x === m) cheer('Exactly as planned. You know yourself! 🎯', 'ok') }}>{x === m ? `${span(x)}, as planned` : span(x)}</button>)}<button onClick={() => answer(k, o.id, null)}>Skip</button><button onClick={() => { change(() => setPrefs({ honest: false }), 'I will not ask this again. You can switch it on under Stats, Patterns.') }}>Stop asking</button></div></section>
}
function Fix({ x }: { x: Truth }) {
  const f = fitted(x)
  const go = () => { let ok = false; change(() => { ok = accept(x) }, `${x.t} now gets ${span(x.real)}${f?.wake != null ? `, so your day starts at ${clock(f.wake)}` : ''}.`); if (!ok) say('There is no room for that. Shorten something else in your usual day first.') }
  return <><p className="soft">{!f ? 'There is no room for the longer time yet. Shorten something else in your usual day first.' : f.wake != null ? `Then your work days start at ${clock(f.wake)}, because something fixed comes after it.` : 'What comes after it moves along.'}</p><div className="row">{f && <button className="main" onClick={go}><Sym n="done" />Change it to {span(x.real)}</button>}<button className="quiet" onClick={() => change(() => refuse(x), `${x.t} stays at ${span(x.plan)}.`)}>Keep {span(x.plan)}</button></div></>
}
const Line = ({ x }: { x: Truth }) => <>You plan <b>{span(x.plan)}</b>, but it takes <b>{span(x.real)}</b></>
/** On Today: one at a time, only when it is worth changing. */
export function HonestTip() {
  const x = truths().find(t => t.off); if (!x) return null
  return <section className="strip honest"><Me p="plan" className="face tall" /><div className="grow"><p><b>{x.t}: {x.real > x.plan ? 'longer than you think' : 'quicker than you think'}</b><span><Line x={x} />.</span></p><Fix x={x} /></div></section>
}
export function HonestCard() {
  const l = truths(), top = Math.max(1, ...l.flatMap(x => [x.plan, x.real])), on = prefs().honest !== false
  return <section className="panel"><h2 className="with"><Sym n="timer" size={24} />Honest time</h2><p className="soft">How long things really take you, from the timer and your answers.</p>
    {l.length ? <ul className="truths">{l.map(x => <li key={x.t}><div className="th"><b>{emoji(x.t)} {x.t}</b><span className="soft">from {x.n} times</span></div><div className="tb"><span>Plan</span><i style={{ width: `${x.plan / top * 78}%` }} /><b>{span(x.plan)}</b></div><div className={`tb ${x.off ? 'off' : 'ok'}`}><span>Real</span><i style={{ width: `${x.real / top * 78}%` }} /><b>{span(x.real)}</b></div>{x.off && <Fix x={x} />}</li>)}</ul> : <p className="gapt">I need the same thing {NEED} times before I say anything. Use the timer, or answer when I ask how long something took.</p>}
    <label className="check gapt"><input type="checkbox" checked={on} onChange={e => setPrefs({ honest: e.target.checked })} /><span>Ask me how long things took<span className="soft">At most twice a day, and only until I know.</span></span></label></section>
}
