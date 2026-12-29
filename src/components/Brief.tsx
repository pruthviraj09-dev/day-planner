'use client'
import { useEffect, useState } from 'react'
import { clock, fmt, nowMin, span } from '@/lib/time'
import { blocks, patchDay, prefs, setPrefs } from '@/lib/store'
import { billLine, brief, briefTime, outside, sleepLine } from '@/lib/brief'
import { boss, nameOf } from '@/lib/boss'
import { advice, known, places, sky, words, type Place, type Sky } from '@/lib/sky'
import { emoji } from './Icon'
import { Me } from './Me'
import { Sym } from './Sym'

const Row = ({ e, t, children }: { e: string; t: string; children: React.ReactNode }) => <li><span aria-hidden="true">{e}</span><div><small>{t}</small>{children}</div></li>
function Weather({ out }: { out: boolean }) {
  const p = prefs().place, [s, setS] = useState<Sky | null>(() => known(p)), [bad, setBad] = useState(false), [open, setOpen] = useState(false), [q, setQ] = useState(''), [l, setL] = useState<Place[] | null>(null), [busy, setBusy] = useState(false), at = p?.n
  useEffect(() => { let on = true; setS(known(p)); setBad(false); if (p) sky(p).then(x => on && setS(x), () => on && setBad(true)); return () => { on = false } }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
  const find = async (e: React.FormEvent) => { e.preventDefault(); if (q.trim().length < 2) return; setBusy(true); setBad(false); try { setL(await places(q)) } catch { setBad(true); setL(null) } setBusy(false) }
  const w = s && words(s.code)
  return <Row e={w ? w[0] : '🌤️'} t="Weather">{open ? <form onSubmit={find}><label className="city"><span>Your city</span><input value={q} maxLength={60} autoFocus onChange={e => setQ(e.target.value)} placeholder="London" /></label><div className="row"><button className="main" disabled={busy}><Sym n="find" />{busy ? 'Looking…' : 'Find it'}</button><button type="button" className="quiet" onClick={() => setOpen(false)}>Close</button></div>
      {l && (l.length ? <div className="row lens">{l.map(x => <button type="button" key={x.n + x.la} onClick={() => { setPrefs({ place: x }); setOpen(false); setL(null) }}>{x.n}</button>)}</div> : <p>I could not find that one. Try the nearest big city.</p>)}{bad && <p>No connection to the weather right now.</p>}</form>
    : !p ? <p><button className="linky" onClick={() => setOpen(true)}>Choose your city</button></p>
      : <><p><b>{s ? `${w![1]}, ${s.lo}° to ${s.hi}°` : bad ? 'No weather right now' : 'Looking outside…'}</b>{s && s.rain >= 20 ? ` ${s.rain}% chance of rain.` : ''} {s ? advice(s, out) : ''}</p><p className="credit"><button className="linky" onClick={() => setOpen(true)}>{p.n.split(',')[0]}</button>, from <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></p></>}</Row>
}
/** One card in the morning with all there is to know. */
export function Brief({ k }: { k: string }) {
  const now = nowMin(); if (!briefTime(k, now)) return null
  const x = brief(k), b = boss()
  return <section className="brief1" aria-label="Morning brief"><Me p="coffee" /><div className="bh"><p>{fmt(k, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h2>Good morning!</h2></div>
    <ul>{x.first && <Row e={emoji(x.first.t)} t="First up"><p><b>{x.first.t}</b> at {clock(x.first.a)}, {span(x.first.z - x.first.a)}</p></Row>}
      <Row e="🎯" t="Main goal"><p>{x.goal ? <><b>{x.goal.t}</b> {x.goal.when}</> : 'Not chosen yet. What would make today a good day?'}</p></Row>
      <Weather out={outside(blocks(k))} />
      <Row e="🧾" t="Bills"><p>{x.due.length ? <b>{billLine(x.due)}</b> : 'Nothing due in the next 3 days.'}</p></Row>
      <Row e="😴" t="Your sleep"><p>{x.slept != null ? <b>{sleepLine(x.slept)}</b> : 'Tell me how you slept.'}</p></Row>
      {x.holiday ? <Row e="🎈" t="Holiday"><p><b>{x.holiday}</b>, no work today</p></Row> : b && b.left > 0 ? <Row e="👾" t="Weekly boss"><p><b>{nameOf(b.b)}</b> needs {b.left} more {b.left === 1 ? 'hit' : 'hits'}: {b.b.t}</p></Row> : x.extra.length > 0 && <Row e="📌" t="Also today"><p>{x.extra.slice(0, 3).map(o => `${o.t}, ${clock(o.a)}`).join('. ')}</p></Row>}</ul>
    <button className="main" onClick={() => patchDay(k, { brief: true })}><Sym n="done" />Let’s go</button></section>
}
