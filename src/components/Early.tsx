'use client'
import { clock, span } from '@/lib/time'
import { say, change, cheer, setUI } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { early, moveUp } from '@/lib/early'
import { startPick } from '@/lib/quick'
import { begin, useTick } from './hooks'
import { Me } from './Me'
import { Sym } from './Sym'

/** Done before time: asks what to do with the minutes that are left. */
export function EarlyAsk() {
  useStore(); useTick(20e3)
  const e = early(); if (!e) return null
  const { up, pick, next, gap, spare } = e, close = () => setUI({ early: null }), first = up?.moved[0], more = (up?.moved.length ?? 0) - 1
  const go = () => { if (!up || !first) return; close(); change(() => moveUp(up), `${first.t}${more ? ` and ${more} more` : ''} moved up by ${span(up.by)}.`); cheer(up.free >= 5 ? `You just won ${span(up.free)}${up.then ? ` before ${up.then.t}` : ' for tonight'}. 🏆` : 'Straight on to the next one. 💪', 'trophy') }
  const fill = () => { if (!pick) return; let o: ReturnType<typeof startPick> | null = null; close(); change(() => { o = startPick(pick, e.o.id) }, `${pick.t} added from now.`); if (o) begin(o); else say('That time is no longer free.') }
  const rest = () => { close(); cheer('You earned it. Enjoy the break. 😌', 'coffee') }
  return <section className="guard earlyask" role="status"><Me p="trophy" /><div><h2>Nice, {span(spare)} to spare!</h2>
    <p>{up && first ? `Start ${first.t} now?${more ? ` ${more === 1 ? up.moved[1].t : `${more} more`} would move up too.` : ''}${up.free >= 5 ? ` Then you are free from ${clock(up.moved[more].z)}${up.then ? ` until ${up.then.t} at ${clock(up.then.a)}` : ''}.` : ''}` : next ? `${next.t} stays at ${clock(next.a)}, so you have ${span(gap)}.` : 'Nothing else is planned. The rest of the day is yours.'}</p>
    <div className="row">{up && <button className="main" onClick={go}><Sym n="play" />Start it now</button>}{pick && <button className={up ? 'quiet' : 'main'} onClick={fill}>{pick.t}, {span(pick.m)}</button>}<button className={up || pick ? 'quiet' : 'main'} onClick={rest}>Keep it free</button></div></div></section>
}
