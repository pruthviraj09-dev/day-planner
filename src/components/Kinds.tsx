'use client'
import { useState } from 'react'
import { dayName, fmt, today, type Block } from '@/lib/time'
import { blocks, change, cheer, setUI, ui } from '@/lib/store'
import { dropKind, keepable, kindOf, kinds, mine, saveKind, switchTo, type Kind } from '@/lib/kinds'
import type { Pose } from '@/lib/me'
import { emoji } from './Icon'
import { Sym } from './Sym'

const SAY: Record<string, [string, Pose]> = { wfh: ['No commute today. That time is yours. 🏠', 'coffee'], travel: ['Safe travels! I packed the plan for you. ✈️', 'ride'], sick: ['Rest is the whole plan today. Get well soon. 💛', 'bed'] }
/** Switch a day to another kind with one tap, and save a day to use again. */
export function Kinds({ k }: { k: string }) {
  const [save, setSave] = useState(false), cur = kindOf(k), all = kinds()
  if (k < today() || !all.length) return null
  const go = (x: Kind | null) => {
    if (x ? cur?.id === x.id : !cur) return
    change(() => switchTo(k, x), `${dayName(k) === 'Today' ? 'Today' : fmt(k, { weekday: 'long' })} is ${x ? `now “${x.t}”` : 'back to your usual day'}. What you added stays.`)
    if (ui.run?.k === k && !blocks(k).some(o => o.id === ui.run!.id)) setUI({ run: null })
    const [m, f] = x ? SAY[x.id] ?? [`A “${x.t}” day it is. 👌`, 'ok' as Pose] : ['Back to normal. I like normal. 🙂', 'ok' as Pose]; cheer(m, f)
  }
  return <section className="kinds2" aria-label="What kind of day is it?"><h2>What kind of day is it?</h2>
    <div className="kindrow" role="group" aria-label="Kind of day"><button className="quiet" aria-pressed={!cur} onClick={() => go(null)}>📅 Usual</button>{all.map(x => <button key={x.id} className="quiet" aria-pressed={cur?.id === x.id} onClick={() => go(x)}>{x.e ?? emoji(x.t)} {x.t}</button>)}
      <button className="quiet addkind" aria-expanded={save} onClick={() => setSave(!save)}><Sym n="save" />Save this day</button></div>
    {save && <Save k={k} close={() => setSave(false)} />}</section>
}
function Save({ k, close }: { k: string; close: () => void }) {
  const all = keepable(blocks(k)), [t, setT] = useState(''), [out, setOut] = useState<string[]>([]), b = all.filter(o => !out.includes(o.id)), own = mine()
  const same = kinds().find(x => x.t.toLowerCase() === t.trim().toLowerCase()), flip = (o: Block) => setOut(out.includes(o.id) ? out.filter(i => i !== o.id) : [...out, o.id])
  return <div className="card gapt"><form onSubmit={e => { e.preventDefault(); if (!t.trim() || !b.length) return; change(() => saveKind(t, b), `“${t.trim()}” is saved. Tap it on any day to use it.`); close() }}>
    <h3>Save this day to use again</h3><p className="soft">Make the day look right first, then give it a name. Tap anything that does not belong in it.</p>
    <div className="row gapt">{all.map(o => <button key={o.id} type="button" className="quiet pickme" aria-pressed={!out.includes(o.id)} onClick={() => flip(o)}>{emoji(o.t)} {o.t}</button>)}</div>
    <div className="pair3 gapt"><label>Name<input value={t} maxLength={30} autoFocus placeholder="Office party day" onChange={e => setT(e.target.value)} /></label><button className="main" disabled={!t.trim() || !b.length}><Sym n="save" />{same ? 'Replace it' : 'Save'}</button><button type="button" className="quiet" onClick={close}>Close</button></div>
    {same && <p className="soft">There is already a “{same.t}”. Saving replaces it.</p>}</form>
    {own.length > 0 && <><h3 className="gapt">Your saved days</h3><ul className="plain">{own.map(x => <li key={x.id}><span>{emoji(x.t)} {x.t}</span><button className="x" aria-label={`Delete ${x.t}`} onClick={() => change(() => dropKind(x.id), `“${x.t}” is deleted. Days that use it stay as they are.`)}><Sym n="x" size={18} /></button></li>)}</ul></>}</div>
}
