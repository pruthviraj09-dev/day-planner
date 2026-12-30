'use client'
import { useState } from 'react'
import { uid } from '@/lib/time'
import { cheer } from '@/lib/store'
import { setSteps, steps } from '@/lib/tasks'
import { Sym } from './Sym'

/** A task in small steps. Saved at once, also inside another form. */
export function Steps({ t, id: taskId }: { t: string; id: string }) {
  const l = steps(t, taskId), [x, setX] = useState('')
  const add = () => { const n = x.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean); if (!n.length) return; setSteps(t, [...l, ...n.map(s => ({ id: uid(), t: s }))], taskId); setX('') }
  const flip = (id: string) => { const n = l.map(s => s.id === id ? { ...s, d: !s.d } : s); setSteps(t, n, taskId); if (n.every(s => s.d)) cheer(`Every step of “${t}” is done. 🧩`, 'trophy') }
  return <div className="substeps" role="group" aria-label={`Steps of ${t}`}><p><b>Small steps</b>{l.length > 0 && <span className="soft">{l.filter(s => s.d).length} of {l.length}</span>}</p>
    {l.length > 0 && <ul>{l.map(s => <li key={s.id}><label className="check"><input type="checkbox" checked={!!s.d} onChange={() => flip(s.id)} /><span className={s.d ? 'got' : ''}>{s.t}</span></label><button type="button" className="x" aria-label={`Remove step ${s.t}`} onClick={() => setSteps(t, l.filter(o => o.id !== s.id), taskId)}><Sym n="x" size={16} /></button></li>)}</ul>}
    <div className="stepadd"><input aria-label="Add a step" value={x} maxLength={120} placeholder={l.length ? 'Next step' : 'Book train, book hotel, pack'} onChange={e => setX(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} /><button type="button" className="quiet" disabled={!x.trim()} onClick={add}><Sym n="add" />Add</button></div></div>
}
