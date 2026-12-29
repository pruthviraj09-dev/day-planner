'use client'
import { useEffect, useRef, useState } from 'react'
import { clock } from '@/lib/time'
import { blocks, change, insteads, say, setInstead, setUI, ui } from '@/lib/store'
import { emoji } from './Icon'
import { Me } from './Me'
import { Sym } from './Sym'

/** Right after something is marked as missed: what filled that time? It can be skipped. */
export function Instead() {
  const ref = useRef<HTMLDialogElement>(null), q = ui.instead!, o = blocks(q.k).find(b => b.id === q.id), [text, setText] = useState(o?.i ?? '')
  useEffect(() => { ref.current?.showModal() }, [])
  if (!o) return null
  const shut = () => { setUI({ instead: null }); say(`${o.t} marked as missed.`, true, q.ask) }
  const save = (t: string) => { setUI({ instead: null }); change(() => { setInstead(q.k, o.id, t) }, `Saved: ${t.trim()} instead of ${o.t}.`, q.ask) }
  return <dialog ref={ref} onCancel={e => { e.preventDefault(); shut() }} onClick={e => { if (e.target === ref.current) shut() }}><form onSubmit={e => { e.preventDefault(); if (text.trim()) save(text); else shut() }}>
    <div className="missed-top"><Me key={text.trim() ? 'w' : 's'} p={text.trim() ? 'wink' : 'sad'} /><div><p className="hot">Missed: {o.t}</p><h2>What did you do instead?</h2><p className="soft">{clock(o.a)} to {clock(o.z)}. No judgement, it only helps you see where the time went.</p></div></div>
    <input id="instead" autoFocus maxLength={80} aria-label="What did you do instead?" placeholder="Stayed late at work" value={text} onChange={e => setText(e.target.value)} />
    <div className="row lens" role="group" aria-label="Quick answers">{insteads().map(t => <button key={t} type="button" onClick={() => save(t)}>{emoji(t)} {t}</button>)}</div>
    <div className="row"><button className="main" disabled={!text.trim()}><Sym n="save" />Save</button><button type="button" className="quiet" onClick={shut}>Skip</button></div></form></dialog>
}
