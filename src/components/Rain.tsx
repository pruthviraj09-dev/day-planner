'use client'
import { useEffect, useState } from 'react'
import { add, clock, sort, today } from '@/lib/time'
import { blocks, change, cheer, day, patchDay, prefs, setDay } from '@/lib/store'
import { rain } from '@/lib/rain'
import { known, sky, type Sky } from '@/lib/sky'
import { Me } from './Me'

/** He holds the umbrella when something outside is about to get wet. */
export function RainAsk() {
  const p = prefs().place, at = p?.n, [s, setS] = useState<Sky | null>(null), k = today()
  useEffect(() => { let on = true; setS(known(p)); if (p) sky(p).then(x => on && setS(x), () => {}); return () => { on = false } }, [at, k]) // eslint-disable-line react-hooks/exhaustive-deps
  const r = p ? rain(s) : null; if (!r) return null
  const { o, to } = r, seen = () => patchDay(k, { dry: [...(day(k).dry ?? []), o.id] })
  const go = () => { change(() => { seen(); const b = { ...o, a: to!.a, z: to!.a + o.z - o.a }; setDay(k, sort([...blocks(k).filter(x => x.id !== o.id), ...(to!.k === k ? [b] : [])])); if (to!.k !== k) setDay(to!.k, sort([...blocks(to!.k), b])) }, `${o.t} is now ${to!.k === k ? '' : 'tomorrow '}at ${clock(to!.a)}.`); cheer('Dry shoes, happy me. ☂️', 'umbrella') }
  return <section className="strip"><Me p="umbrella" className="face tall" /><p><b>Rain is likely at {clock(o.a)}</b><span className="soft">{r.p}% chance during {o.t}. {to ? `${to.k === add(k, 1) ? 'Tomorrow at ' : ''}${clock(to.a)} looks dry.` : 'No dry time left, so take an umbrella.'}</span></p>
    <div className="row">{to && <button className="main" onClick={go}>Move it to {to.k === k ? '' : 'tomorrow, '}{clock(to.a)}</button>}<button className={to ? 'quiet' : 'main'} onClick={() => { seen(); cheer('An umbrella it is. ☂️', 'umbrella') }}>{to ? 'Leave it' : 'I have an umbrella'}</button></div></section>
}
