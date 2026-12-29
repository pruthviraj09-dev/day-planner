'use client'
import { useState } from 'react'
import { clock, today } from '@/lib/time'
import { change, cheer, insteads, patchDay } from '@/lib/store'
import { open, tidy, toTidy, type Fix } from '@/lib/tidy'
import { emoji } from './Icon'
import { Me } from './Me'
import { Sym } from './Sym'

/** The whole day in one go: everything counts as done, and only what was different is changed. */
export function Tidy() {
  const k = toTidy(), [fix, setFix] = useState<Fix>({}); if (!k) return null
  const l = open(k), bad = l.filter(o => o.id in fix).length, now = k === today()
  const flip = (id: string) => { const { [id]: was, ...rest } = fix; setFix(was == null ? { ...fix, [id]: '' } : rest) }
  const save = () => {
    change(() => tidy(k, l, Object.fromEntries(Object.entries(fix).filter(([id]) => l.some(o => o.id === id)))), bad ? `${l.length - bad} done, ${bad} missed. Saved.` : `All ${l.length} marked as done.`)
    cheer(bad ? 'Honest and done. Tomorrow is a new page. 💛' : 'All as planned. What a day! 🎉', bad ? 'ok' : 'party'); setFix({})
  }
  return <section className="panel tidy"><div className="thead"><Me p="clean" className="face tall" /><div><h2>{now ? 'All as planned?' : 'Yesterday, all as planned?'}</h2><p className="soft">Tap only what did not happen. The rest counts as done.</p></div></div>
    <ul>{l.map(o => { const x = o.id in fix; return <li key={o.id} className={x ? 'missed' : ''}><button className="titem" aria-pressed={!x} aria-label={`${o.t}, ${x ? 'missed' : 'done'}`} onClick={() => flip(o.id)}><Sym n={x ? 'miss' : 'done'} size={24} solid /><span><b>{emoji(o.t)} {o.t}</b><span className="soft">{clock(o.a)} to {clock(o.z)}</span></span></button>
      {x && <label className="instead2">What happened instead?<input list="insteads" value={fix[o.id]} maxLength={80} placeholder="You can leave this empty" onChange={e => setFix({ ...fix, [o.id]: e.target.value })} /></label>}</li> })}</ul>
    <datalist id="insteads">{insteads().map(i => <option key={i} value={i} />)}</datalist>
    <div className="row gapt"><button className="main" onClick={save}><Sym n="done" />{bad ? `Save, ${bad} missed` : 'Yes, all of it'}</button><button className="quiet" onClick={() => patchDay(k, { tidy: true })}>Not now</button></div></section>
}
