'use client'
import { useEffect, useRef, useState } from 'react'
import { add, date, fmt, key, today } from '@/lib/time'
import { change, cheer } from '@/lib/store'
import { arrived, letters, onTheWay, readIt, tear, write, type Letter } from '@/lib/letters'
import { showEdit } from './Editor'
import { Me } from './Me'
import { Sym } from './Sym'

const long = (k: string) => fmt(k, { day: 'numeric', month: 'long', year: 'numeric' })
function Open({ l, close }: { l: Letter; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null); useEffect(() => showEdit(ref.current), [])
  return <dialog ref={ref} className="paper" aria-label="A letter from you" onClose={close} onClick={e => { if (e.target === ref.current) close() }}><Me p="letter" /><h2 tabIndex={-1}>Dear me,</h2><p className="ink">{l.t}</p><p className="signed">You, on {long(l.from)}</p>
    <div className="row"><button className="main" onClick={close}>Keep it</button><button className="quiet" onClick={() => { close(); change(() => tear(l.id), 'The letter is gone.') }}><Sym n="bin" />Throw it away</button></div></dialog>
}
/** On the day itself. */
export function LetterAsk() {
  const [open, setOpen] = useState<Letter | null>(null), l = arrived()[0]
  if (open) return <Open l={open} close={() => setOpen(null)} />
  return l ? <section className="strip"><Me p="letter" className="face tall" /><p><b>A letter for you 💌</b><span className="soft">You wrote it on {long(l.from)}.</span></p><div className="row"><button className="main" onClick={() => { readIt(l.id); setOpen(l) }}>Open it</button></div></section> : null
}
export function LetterCard() {
  const [on, setOn] = useState(false), n = onTheWay().length
  return <><button className="panel lettercard" onClick={() => setOn(true)}><Me p="letter" /><span><b>Write to future you</b><span className="soft">{n ? `${n} ${n === 1 ? 'letter is' : 'letters are'} on the way.` : 'I will deliver it on the day you choose.'}</span></span></button>{on && <Write close={() => setOn(false)} />}</>
}
function Write({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), t = today(), [text, setText] = useState(''), [k, setK] = useState(add(t, 30)), [open, setOpen] = useState<Letter | null>(null), old = letters().filter(l => l.read).reverse(), d = date(t)
  useEffect(() => showEdit(ref.current), [])
  const picks: [string, string][] = [['In a week', add(t, 7)], ['In a month', add(t, 30)], ['New Year', `${d.getFullYear() + 1}-01-01`], ['In a year', key(new Date(d.getFullYear() + 1, d.getMonth(), d.getDate()))]]
  if (open) return <Open l={open} close={close} />
  return <dialog ref={ref} className="edit" aria-label="Write to future you" onClose={close} onClick={e => { if (e.target === ref.current) close() }}><form onSubmit={e => { e.preventDefault(); if (!text.trim() || !(k > t)) return; close(); change(() => write(text, k), `Your letter arrives on ${long(k)}.`); cheer('Sealed. I will not peek. 💌', 'letter') }}>
    <header><Me p="letter" className="face tall" /><div><h2 tabIndex={-1}>Dear future me</h2><p className="soft">I keep it closed until the day.</p></div><button type="button" className="x" aria-label="Close" onClick={close}><Sym n="x" size={18} /></button></header>
    <div className="ebody"><label>Your letter<textarea rows={6} maxLength={2000} value={text} placeholder="I hope the trip to Goa was worth it…" onChange={e => setText(e.target.value)} /></label>
      <label>Deliver on<input type="date" required min={add(t, 1)} value={k} onChange={e => setK(e.target.value)} /></label><div className="row lens" role="group" aria-label="Quick choices">{picks.map(([n, x]) => <button key={n} type="button" aria-pressed={k === x} onClick={() => setK(x)}>{n}</button>)}</div>
      {onTheWay().length > 0 && <div><p className="soft">On the way</p><ul className="plain">{onTheWay().map(l => <li key={l.id}><span>{long(l.k)}</span><button type="button" className="x" aria-label={`Throw away the letter for ${long(l.k)}`} title="Throw away" onClick={() => change(() => tear(l.id), 'The letter is gone.')}><Sym n="x" size={18} /></button></li>)}</ul></div>}
      {old.length > 0 && <details><summary>Letters you opened ({old.length})</summary><ul className="plain">{old.map(l => <li key={l.id}><button type="button" className="linky" onClick={() => setOpen(l)}>From {long(l.from)}</button></li>)}</ul></details>}</div>
    <footer><button className="main" disabled={!text.trim() || !(k > t)}><Sym n="save" />Seal it</button></footer></form></dialog>
}
