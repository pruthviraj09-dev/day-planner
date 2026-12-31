'use client'
import { useState } from 'react'
import { clock, nowMin, span, SLEEP } from '@/lib/time'
import { cheer, patchDay, say, setUI } from '@/lib/store'
import { askSleep, night, scheduledSleep, setSleep, sleepFaults, sleepWeek, taskFaults, weekdayShort } from '@/lib/slipped'
import { emoji } from './Icon'
import { Me } from './Me'
import { Sym } from './Sym'
import { TimeStep } from './TimeStep'

/** Six hours or less. */
const SHORT = 360

/** In the morning: when did you really go to bed and get up? */
export function SleepAsk({ k }: { k: string }) {
  const p = scheduledSleep(k), [edit, setEdit] = useState(false), [bed, setBed] = useState((p[0] + 1440) % 1440), [up, setUp] = useState(p[1]), [face, setFace] = useState('')
  if (!askSleep(k, nowMin())) return null
  const n = night(bed % 1440, up, bed % 1440 > up), save = (v: [number, number] | null) => {
    if (!v || v[1] > nowMin()) return say('Check your sleep times. Your wake time cannot be in the future.')
    setSleep(k, v); const m = v[1] - v[0]
    // up late: the morning can move. A very short night: today can be lighter
    setUI({ shift: v[1] - p[1] >= 15 ? { k, why: 'wake', from: p[1], at: Math.ceil(v[1] / 5) * 5 } : null, tired: m <= SHORT ? { k, m } : null })
    if (m >= SLEEP - 15) cheer(`${span(m)} of sleep. Your body says thank you! 😴💙`, 'love'); else if (m >= SLEEP - 60) cheer(`${span(m)}. Nearly there. A little earlier tonight?`, 'ok'); else cheer(`Only ${span(m)}? Be kind to yourself today, and bed on time tonight.`, 'sleepy')
  }
  return <section className="strip sleepask"><Me p="sleepy" className="face tall" /><p><b>How did you sleep?</b><span className="soft">The plan was {clock((p[0] + 1440) % 1440)} to {clock(p[1])}.</span></p>
    {!edit ? <div className="row"><button className="main" onClick={() => save(p)}><Sym n="done" />Just like that</button><button className="quiet" onClick={() => setEdit(true)}><Sym n="clock" />Different times</button><button className="quiet" onClick={() => patchDay(k, { sleepSeen: true })}>Skip</button></div>
      : <form onSubmit={e => { e.preventDefault(); save(n) }}><div className="two"><TimeStep id="sl-b" label="Went to bed" value={bed} onChange={setBed} open={face === 'b'} onOpen={o => setFace(o ? 'b' : '')} /><TimeStep id="sl-u" label="Got up" value={up} onChange={setUp} open={face === 'u'} onOpen={o => setFace(o ? 'u' : '')} /></div><div className="row gapt"><button className="main"><Sym n="save" />Save{n ? `, ${span(n[1] - n[0])}` : ''}</button><button type="button" className="quiet" onClick={() => setEdit(false)}>Back</button></div></form>}</section>
}
/** In the weekly report: sleep, and what did not go as planned. */
export function Slipped({ m }: { m: string }) {
  const s = sleepWeek(m), l = [...sleepFaults(m).map(f => ({ ...f, e: f.t === 'Slept in' ? '⏰' : f.t === 'Late to bed' ? '🌙' : '😴' })), ...taskFaults(m).map(f => ({ ...f, e: emoji(f.t) }))]
  return <>{s && <div><h3 className="with"><Sym n="bed" size={20} />Sleep, {span(s.avg)} on average</h3><div className="mbars sleepbars" role="img" aria-label={s.days.map(d => `${weekdayShort(d.k)} ${d.m == null ? 'not noted' : span(d.m)}`).join(', ')}>{s.days.map(d => <div key={d.k}><small>{d.m == null ? '' : `${+(d.m / 60).toFixed(1)} h`}</small><span><i className={d.m != null && d.m < SLEEP - 45 ? 'miss' : ''} style={{ height: `${Math.min(100, (d.m ?? 0) / 6)}%` }} /><u style={{ bottom: `${SLEEP / 6}%` }} /></span><small className="soft">{weekdayShort(d.k)}</small></div>)}</div><p className="soft small2">The dashed line is 8 hours.{s.debt >= 60 ? ` You are ${span(s.debt)} short this week.` : ''}</p></div>}
    {l.length > 0 && <div><h3 className="with"><Sym n="miss" size={20} />What did not go so well</h3><ul className="faults">{l.map(f => <li key={f.t}><span aria-hidden="true">{f.e}</span><div><b>{f.t}</b><p>{f.line}</p><p className="soft">{f.tip}</p></div></li>)}</ul></div>}</>
}
