'use client'
import { clock, span } from '@/lib/time'
import { change, cheer, setUI } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { lay, shift, tired, type Laid } from '@/lib/late'
import { lighten } from '@/lib/quick'
import { useTick } from './hooks'
import { Me } from './Me'
import { Sym } from './Sym'

export const names = (l: string[]) => l.length < 3 ? l.join(' and ') : `${l.slice(0, 2).join(', ')} and ${l.length - 2} more`
/** What a new layout means, in one or two sentences. */
export const inWords = (r: Laid) => [r.moved.length ? `${r.moved.slice(0, 2).map(o => `${o.t} at ${clock(o.a)}`).join(', ')}${r.moved.length > 2 ? ` and ${r.moved.length - 2} more` : ''}.` : '', r.shorter.length ? `${names(r.shorter)} ${r.shorter.length > 1 ? 'get' : 'gets'} shorter.` : '', r.dropped.length ? `No room today for ${names(r.dropped.map(o => o.t))}.` : ''].filter(Boolean).join(' ')

/** After late work, a late start or a short night: offers to change the day, and changes nothing by itself. */
export function ShiftAsk() {
  useStore(); useTick(20e3)
  const s = shift(), low = s ? null : tired()
  if (s) {
    const work = s.why === 'work', close = () => setUI({ shift: null })
    return <section className="guard shiftask" role="status"><Me p={work ? 'work' : 'sleepy'} /><div><h2>{work ? 'Shall I move your evening?' : 'Shall I move your morning?'}</h2><p>{work ? `Work ran over by ${span(s.at - s.from)}.` : `You got up ${span(s.at - s.from)} later than planned.`} {inWords(s.r)}</p>
      <div className="row"><button className="main" onClick={() => { close(); change(() => lay(s.r), `Your ${work ? 'evening' : 'morning'} is rearranged.`); cheer(work ? 'New evening, same bedtime. 🌙' : 'No rush. The morning fits again. ☕', work ? 'calm' : 'coffee') }}><Sym n="done" />Yes, move it</button><button className="quiet" onClick={close}>Leave it</button></div></div></section>
  }
  if (!low) return null
  const close = () => setUI({ tired: null })
  return <section className="guard shiftask" role="status"><Me p="sleepy" /><div><h2>Only {span(low.m)} of sleep</h2><p>Shall we make today lighter? {names(low.l.map(o => o.t))} can wait. Work, meals and appointments stay.</p>
    <div className="row"><button className="main" onClick={() => { let n: string[] = []; close(); change(() => { n = lighten(low.l).moved.map(o => o.t) }, `Today is lighter by ${span(low.l.reduce((a, o) => a + o.z - o.a, 0))}.`); cheer(`${n.length ? `${names(n)} moved to another day. ` : ''}Only the essentials today. 💛`, 'love') }}><Sym n="low" />Make it lighter</button><button className="quiet" onClick={close}>I am fine</button></div></div></section>
}
