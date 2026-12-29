'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { add, date, fmt, key, span, today } from '@/lib/time'
import { blocks, day, plan, setUI, stored } from '@/lib/store'
import { versus } from '@/lib/report'
import { Sym } from './Sym'

const FEEL = ['No note', 'Rough', 'Okay', 'Good', 'Great'], SHARE = ['Nothing marked', 'A start', 'Getting there', 'Good day', 'Nearly all']
const level = (n: number) => n <= 0 ? 0 : n < .3 ? 1 : n < .6 ? 2 : n < .9 ? 3 : 4
/** A square for every day: months down, days across. */
export function Year() {
  const t = today(), from = plan()!.from, first = [from, ...stored()].sort()[0], router = useRouter()
  const [y, setY] = useState(+t.slice(0, 4)), [mood, setMood] = useState(false), [sel, setSel] = useState(t)
  const cells = Array.from({ length: 12 }, (_, m) => Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, d) => { const k = key(new Date(y, m, d + 1)), on = k >= first && k <= t, b = on ? blocks(k) : []
    return { k, on, l: !on ? -1 : mood ? day(k).mood ?? 0 : level(b.length ? b.filter(o => o.d).length / b.length : 0) } }))
  const b = blocks(sel), n = b.filter(o => o.d).length, x = b.filter(o => o.x).length, f = day(sel).mood, inYear = +sel.slice(0, 4) === y
  const pick = (k: string) => { if (k > t || +k.slice(0, 4) !== y) return; setSel(k); requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-day="${k}"]`)?.focus()) }
  const keys = (e: React.KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key], up = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!by && !up) return
    e.preventDefault(); const d = date(sel); pick(by ? add(sel, by) : key(new Date(y, d.getMonth() + up!, Math.min(d.getDate(), new Date(y, d.getMonth() + up! + 1, 0).getDate()))))
  }
  const stop = inYear ? sel : `${y}-01-01`
  return <section className="panel year"><div className="head"><h2 className="with"><Sym n="colour" size={24} />{y} in colour</h2><div className="row"><button className="quiet" aria-pressed={!mood} onClick={() => setMood(false)}><Sym n="done" />Done</button><button className="quiet" aria-pressed={mood} onClick={() => setMood(true)}><Sym n="mood" />Mood</button>
    <button className="quiet" aria-label="Year before" disabled={y <= +first.slice(0, 4)} onClick={() => setY(y - 1)}><Sym n="prev" /></button><button className="quiet" aria-label="Year after" disabled={y >= +t.slice(0, 4)} onClick={() => setY(y + 1)}><Sym n="next" /></button></div></div>
    <div className={`pixels ${mood ? 'mood' : ''}`} onKeyDown={keys}>{cells.map((c, m) => <div key={m}><span className="soft">{fmt(c[0].k, { month: 'short' })}</span>{c.map(q => <button key={q.k} data-day={q.k} className={`l${q.l}`} disabled={!q.on} tabIndex={q.k === stop ? 0 : -1} aria-pressed={q.k === sel} title={fmt(q.k, { weekday: 'short', day: 'numeric', month: 'short' })} aria-label={`${fmt(q.k, { day: 'numeric', month: 'long' })}: ${(mood ? FEEL : SHARE)[Math.max(0, q.l)]}`} onClick={() => setSel(q.k)} />)}</div>)}</div>
    <div className={`key pixels ${mood ? 'mood' : ''}`} aria-hidden="true">{(mood ? FEEL : SHARE).map((s, i) => <span key={s}><i className={`l${i}`} />{s}</span>)}</div>
    {inYear && <div className="head gapt"><p><b>{fmt(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</b>: {b.length ? `${n} of ${b.length} done${x ? `, ${x} missed` : ''}` : 'nothing recorded'}{f ? `, felt ${FEEL[f].toLowerCase()}` : ''}{day(sel).low ? ', a low energy day' : ''}.</p><button className="quiet" onClick={() => { setUI({ sel, open: null, ask: null }); router.push('/') }}><Sym n="go" />Open this day</button></div>}</section>
}

export function Versus() {
  const v = versus(), rows = v.rows.filter(r => r.now || r.was), show = (r: typeof rows[number], n: number) => r.time ? span(n) : n
  if (!v.any) return <section className="panel"><h2 className="with"><Sym n="race" size={24} />You against last week</h2><p className="soft gapt">There is no last week to compare with yet. This one sets the mark to beat.</p></section>
  const up = rows.filter(r => r.low ? r.now < r.was : r.now > r.was).length, same = rows.filter(r => r.now === r.was).length, down = rows.length - up - same
  return <section className="panel"><h2 className="with"><Sym n="race" size={24} />You against last week</h2><p className="soft">Both weeks up to {fmt(today(), { weekday: 'long' })} at this time. {up > down ? `You are ahead on ${up} of ${rows.length}. 🚀` : up === down ? 'Neck and neck so far. 🤝' : 'Last week is ahead for now. One good day can change that. 💪'}</p>
    <ul className="vs">{rows.map(r => { const top = Math.max(r.now, r.was, 1), d = r.now - r.was, better = r.low ? d < 0 : d > 0
      return <li key={r.name}><b>{r.name}</b><div><span><i style={{ width: `${r.now / top * 100}%` }} /></span><em>{show(r, r.now)} this week</em></div><div className="old"><span><i style={{ width: `${r.was / top * 100}%` }} /></span><em>{show(r, r.was)} last week</em></div><small className={better ? 'up' : 'soft'}>{!d ? 'Same as last week' : `${show(r, Math.abs(d))} ${d > 0 ? 'more' : 'less'}${better ? ', better' : ''}`}</small></li> })}</ul></section>
}
