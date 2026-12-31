'use client'
import { useEffect, useRef, useState } from 'react'
import { clock, nowMin, span, today } from '@/lib/time'
import { blocks, prefs, say, setPrefs, setUI, ui } from '@/lib/store'
import { activeNap } from '@/lib/energy'
import { JOB } from '@/lib/engine'
import { chime, hush, play, volume, type Sound } from '@/lib/sound'
import { begin, endRun, extend, finish, timer, useTick } from './hooks'
import { poseFor } from '@/lib/me'
import { Buddy } from './Me'
import { Icon } from './Icon'
import { Studio, StudioChoice, studioPose } from './Studio'
import { Sym, type SymName } from './Sym'

const SOUNDS: [Sound, string, SymName][] = [['', 'Quiet', 'quiet'], ['rain', 'Rain', 'rain'], ['waves', 'Waves', 'waves'], ['hum', 'Deep hum', 'hum']]
/** One task, one clock, nothing else. The sky goes from evening to night as the time runs. */
export function Focus() {
  useTick(500)
  const ref = useRef<HTMLDivElement>(null), r = ui.run, p = prefs(), [vol, setVol] = useState(.6), sound = (p.sound ?? '') as Sound
  const now = nowMin(), cur = blocks(today()).find(o => o.a <= now && o.z > now && !o.d && !o.x), [text, setText] = useState(cur?.t ?? ''), [m, setM] = useState(25)
  const left = cur ? cur.z - now : 0, { face, over, pct } = timer(r), close = () => { if (document.fullscreenElement) void document.exitFullscreen(); setUI({ focus: false }) }
  useEffect(() => { const back = document.activeElement as HTMLElement | null; ref.current?.focus(); return () => { hush(); back?.focus?.() } }, [])
  const running = !!r && !over
  useEffect(() => { if (running) play(sound, vol); else hush() }, [running, sound]) // eslint-disable-line
  const rang = useRef(!running)
  useEffect(() => { if (running) rang.current = false; else if (r && !rang.current) { rang.current = true; if (sound) chime() } }, [running, r, sound])
  useEffect(() => { // keep the screen on while the clock runs, where the browser can
    if (!running) return
    let lock: WakeLockSentinel | null = null, gone = false
    const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(l => { if (gone) void l.release(); else lock = l }).catch(() => {}) }
    ask(); document.addEventListener('visibilitychange', ask)
    return () => { gone = true; document.removeEventListener('visibilitychange', ask); void lock?.release() }
  }, [running])
  const start = () => {
    if (activeNap()) { say('End your nap before starting focus.'); return }
    const t = text.trim() || 'Focus'
    if (cur && t === cur.t && m === 0 && !JOB.test(cur.t)) return begin(cur)
    const n = m || left || 25; setUI({ run: { k: today(), id: '', t, m: n, end: Date.now() + n * 60e3, part: true } })
  }
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && !document.fullscreenElement) return close()
    if (e.key !== 'Tab') return
    const f = [...ref.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input,select')], a = document.activeElement
    if (e.shiftKey && (a === f[0] || a === ref.current)) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
  }
  return <div id="focus" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Focus mode" onKeyDown={keys}>
    <Studio progress={r ? pct : 0} />
    <div className="top row"><button className="quiet" onClick={() => document.fullscreenElement ? void document.exitFullscreen() : void document.documentElement.requestFullscreen?.().catch(() => {})}><Sym n="full" />Full screen</button><button className="quiet" onClick={close}>{r ? 'Leave, keep timer' : 'Close'}</button></div>
    <section className="deck"><Buddy p={!r ? studioPose() : over ? r.rest ? 'work' : 'party' : r.rest ? 'coffee' : sound ? 'music' : r.t === 'Focus' ? 'study' : poseFor(r.t)} say={!r ? 'Pick one thing. I will sit with you.' : over ? undefined : r.rest ? 'Breathe.' : 'Shh. We are focusing.'} />{r ? <>
      <div className="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" /><circle cx="100" cy="100" r="92" pathLength={100} className="go" strokeDasharray={`${Math.max(0, 100 - pct)} 100`} transform="rotate(-90 100 100)" /></svg>
        <div><Icon t={r.t} size={34} /><strong role="timer">{face}</strong><b>{r.t}</b></div></div>
      <p aria-live="polite">{over ? r.rest ? 'Break over. Ready for another round?' : 'Time is up. Well done.' : r.rest ? 'Look away from the screen for a moment.' : `Only this, for ${span(r.m)}.`}</p>
      <div className="row">{r.rest ? <button className="main" onClick={() => setUI({ run: null })}>{over ? 'Next round' : 'End break'}</button> : <><button className="main" onClick={() => { finish(); close() }}><Sym n="done" />Done</button><button className="quiet" onClick={extend}><Sym n="add" />5 more min</button>
        {over ? <button className="quiet" onClick={() => { finish(); setUI({ run: { k: today(), id: '', t: 'Short break', m: 5, end: Date.now() + 3e5, part: true, rest: true } }) }}><Sym n="break" />Take a 5 min break</button> : <button className="quiet" onClick={endRun}><Sym n="stop" />Stop</button>}</>}</div></>
      : <form onSubmit={e => { e.preventDefault(); start() }}><h2><label htmlFor="f-t">What is the one thing?</label></h2><input id="f-t" value={text} maxLength={60} placeholder="Finish the report" onChange={e => setText(e.target.value)} />
        <div className="row" role="group" aria-label="How long?">{[25, 50, 90].map(x => <button key={x} type="button" className="quiet" aria-pressed={m === x} onClick={() => setM(x)}>{span(x)}</button>)}{cur && left >= 5 && <button type="button" className="quiet" aria-pressed={m === 0} onClick={() => setM(0)}>Until {clock(cur.z)}</button>}</div>
        <button className="main"><Sym n="play" />Start focus</button></form>}
      <StudioChoice />
      <div className="row snd" role="group" aria-label="Background sound">{SOUNDS.map(([id, n, i]) => <button key={id} className="quiet" aria-pressed={sound === id} onClick={() => setPrefs({ sound: id })}><Sym n={i} />{n}</button>)}</div>
      {sound && <label className="vol">Volume<input type="range" min={0} max={1} step={.05} value={vol} onChange={e => { setVol(+e.target.value); volume(sound, +e.target.value) }} /></label>}
    </section></div>
}
