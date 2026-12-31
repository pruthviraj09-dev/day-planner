'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { add, clock, dayName, hhmm, nowMin, span, today } from '@/lib/time'
import { bed, blocks, change, day, isOff, patchDay, prefs, setDay, setUI, wake } from '@/lib/store'
import { night, planned, recordedSleep, scheduledSleep, setSleep, sleepWeek } from '@/lib/slipped'
import { activeNap, applyEnergy, estimate, isNap, levels, preview, startPlannedNap, type Adjustment, type Scope } from '@/lib/energy'
import { chime } from '@/lib/sound'
import { rings } from '@/lib/ring'
import { push } from '@/lib/push'
import { Standing } from './Walker'
import { Me } from './Me'
import { useTick } from './hooks'

type Mode = Adjustment['kind']
const labels: Record<Mode, string> = { wake: 'I just woke up', bed: 'Going to bed now', nap: 'Take a nap', energy: 'Adjust energy', recover: 'Recovery plan' }
const minute = (s: string) => /^\d{2}:\d{2}$/.test(s) ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : NaN
const time = (m: number) => clock((m + 1440) % 1440)

export function SleepEnergy({ k }: { k: string }) {
  const [mode, setMode] = useState<Mode | null>(null)
  const d = day(k), now = nowMin(), live = k === today(), tomorrow = add(k, 1)
  const sleep = recordedSleep(k), total = sleep && sleep[1] - sleep[0]
  const level = d.energy ?? estimate(k)
  const late = !!sleep && sleep[1] > planned(k)[1] + 14
  const pending = live && d.sleepStart != null && !sleep ? k : live && day(tomorrow).sleepStart != null ? tomorrow : d.sleepStart != null && !sleep ? k : null
  const napState = live ? activeNap() : null, napActive = !!napState, napOver = !!napState && napState.nap.end <= Date.now()
  const plannedNap = live && blocks(k).find(o => isNap(o) && !o.d && !o.x && o.a <= now && now < o.z)
  const dark = live && (napActive || !!pending && (pending === tomorrow || now < wake(k)) || mode === 'bed' || now >= bed(k) - 30 || now < wake(k) && !sleep)
  const week = sleepWeek(add(k, -6)), trend = week && (week.bed.n >= 2 || week.short >= 2)
  const naps = blocks(k).filter(o => o.id.startsWith('rest-nap-') && o.d)
  const resting = napActive || !!pending && dark
  const tired = level != null && level < 2
  const pose = dark ? 'night' : tired ? 'tired' : late ? 'late' : level === 3 ? 'stretch' : 'awake'
  const line = napActive ? napOver ? 'Your nap is over. Confirm when you are awake.' : 'Taking a break. Your nap timer is running.' : pending ? pending === k ? 'Bedtime saved. Confirm when you got up.' : 'Bedtime saved. Confirm your wake time in the morning.'
    : dark ? 'Pillow ready. Shall we wrap up?' : level != null && level < 2 ? 'A lighter day is an option.'
    : late ? 'Coffee first? We can still rearrange the morning.' : level === 3 ? 'Ready for a stretch!' : 'How are you feeling?'
  return <div className="panel sleep-energy" data-night={dark}>
    <div className="energy-head">
      <div className="energy-sky" aria-hidden="true" data-pose={pose}>
        {dark && <i className="pillow-clock" />}
        {resting ? <Me p="bed" /> : <Standing stretch={pose === 'stretch'} p={dark ? 'pjsleepy' : tired ? 'sleepy' : late ? 'coffee' : level === 3 ? 'happy' : 'hi'} />}
      </div>
      <div><h2>{total != null ? span(total) + ' asleep' : pending ? resting ? 'Resting' : 'Confirm wake time' : live ? 'Last night' : 'Sleep & Energy'}</h2>
        <p className="soft">{sleep ? time(sleep[0]) + ' – ' + clock(sleep[1]) : pending ? 'Bedtime logged · ' + time(day(pending).sleepStart!) + ' · scheduled wake ' + clock(wake(pending)) : 'Planned · ' + time(scheduledSleep(k)[0]) + ' – ' + clock(wake(k))}</p>
        {!!naps.length && <p className="small">Naps · {span(naps.reduce((n, o) => n + o.z - o.a, 0))}</p>}
      </div>
      <div className="energy-meter" data-level={level}>
        <b>{level == null ? 'Energy unknown' : levels[level] + ' energy'}</b>
        <div aria-hidden="true">{[0,1,2,3].map(i => <i key={i} data-lit={level != null && i <= level} />)}</div>
        <small>{d.energy != null ? 'Your check-in' : sleep ? 'Based on last night' : 'No check-in yet'}</small>
      </div>
    </div>
    {live && <>
      <p>{line}</p>
      {plannedNap && !napActive && <button className="main" onClick={() => startPlannedNap(k)}>Start planned nap · until {clock(plannedNap.z)}</button>}
      {pending && sleep && <p className="soft small">Next bedtime logged · {time(day(pending).sleepStart!)} · scheduled wake {clock(wake(pending))}</p>}
      {pending && <button className="tell" onClick={() => { change(() => patchDay(pending, { sleepStart: undefined }), 'Bedtime check-in cleared. Schedule unchanged.'); setMode(null) }}>Clear pending bedtime check-in</button>}
      <div className="row energy-actions">{(Object.keys(labels) as Mode[]).map(id =>
        <button key={id} className={mode === id ? 'main' : 'quiet'} aria-expanded={mode === id}
          onClick={() => setMode(mode === id ? null : id)}>{id === 'wake' && sleep ? 'Edit sleep' : id === 'bed' && pending ? 'Edit bedtime' : labels[id]}</button>)}</div>
      {week && trend && !mode && <p className="small soft">In the past week, {week.bed.n} late bedtimes and {week.short} short nights. Try a recovery plan to free up your evening.</p>}
      {mode && <EnergyEditor key={k + mode} mode={mode} k={k} close={() => setMode(null)} />}
    </>}
    {!live && pending && <button className="tell" onClick={() => change(() => patchDay(pending, { sleepStart: undefined }), 'Bedtime check-in cleared. Schedule unchanged.')}>Clear unconfirmed bedtime</button>}
  </div>
}

function EnergyEditor({ mode, k, close }: { mode: Mode; k: string; close: () => void }) {
  const [at] = useState(nowMin), now = nowMin(), tomorrow = add(k, 1)
  const [target, setTarget] = useState(mode !== 'bed' ? k : day(tomorrow).sleepStart != null ? tomorrow :
    day(k).sleepStart != null || at < 720 && !recordedSleep(k) ? k : tomorrow)
  const data = day(target), goal = planned(target)[1]
  const [scope, setScope] = useState<Scope>('one')
  const initialBed = mode === 'bed' ? data.sleepStart ?? (target === k ? at : at - 1440)
    : data.sleepStart ?? recordedSleep(k)?.[0] ?? scheduledSleep(k)[0]
  const [previous, setPrevious] = useState(initialBed < 0)
  const [start, setStart] = useState(hhmm((initialBed + 1440) % 1440))
  const [up, setUp] = useState(hhmm(mode === 'bed' ? wake(target) : recordedSleep(k)?.[1] ?? at))
  const [duration, setDuration] = useState('30')
  const [level, setLevel] = useState(data.energy ?? estimate(k) ?? 2)
  const [choice, setChoice] = useState(data.sleepStart == null ? 'eight' : 'custom')
  const bedtime = minute(start), offset = previous ? bedtime - 1440 : bedtime
  const end = mode !== 'bed' || choice === 'custom' ? minute(up) : choice === 'eight' ? offset + 480 : goal
  const record = night(bedtime, end, previous)
  const m = Number(duration)
  const week = sleepWeek(add(k, -6))
  const [reserve, setReserve] = useState(week && (week.bed.n >= 2 || week.short >= 2) ? 30 : 15)
  const waking = mode === 'wake' || mode === 'bed'
  const action: Adjustment = mode === 'nap' ? { kind: mode, minutes: m }
    : mode === 'recover' ? { kind: mode, minutes: reserve }
    : mode === 'energy' ? { kind: mode, level }
    : mode === 'bed' ? { kind: mode, up: end, start: offset, morning: target }
    : { kind: 'wake', up: end, sleep: record ?? [0, 0] }
  const otherPending = mode === 'bed' && day(target === k ? tomorrow : k).sleepStart != null && !recordedSleep(target === k ? tomorrow : k)
  const error = mode === 'bed' && otherPending ? 'Confirm or clear the other pending bedtime first.'
    : mode === 'bed' && target === tomorrow && recordedSleep(k) && bedtime < recordedSleep(k)![1] ? 'Bedtime is before today’s recorded wake time.'
    : mode === 'nap' && (!Number.isInteger(m) || m < 1 || m > 180) ? 'Choose a nap from 1 to 180 minutes.'
    : waking && (!record || end < 0 || end >= 1440) ? 'Check your times. Sleep must be between 30 minutes and 16 hours.'
    : mode === 'wake' && end > now ? 'Your actual wake time is still ahead.'
    : mode === 'bed' && target === tomorrow && !previous ? 'To wake tomorrow, select bedtime today.'
    : mode === 'bed' && (target === tomorrow ? bedtime > now : !previous && bedtime > now || end <= now) ? 'Choose a bedtime that has passed and a wake time still ahead.'
    : mode === 'bed' && recordedSleep(target) ? 'This morning already has sleep recorded. Edit sleep to correct it.'
    : ''
  const view = error ? null : preview(action, scope, now)
  const blocked = !view || view.days.some(d => d.errors.length)
  const save = () => {
    if (k !== today() || !view || blocked || !applyEnergy(view)) return
    if (waking) setUI({ shift: null, tired: null })
    else if (mode === 'energy') setUI({ tired: null })
    close()
  }
  const logOnly = () => {
    if (k !== today() || error || (waking && !record)) return
    change(() => {
      if (mode === 'wake' && record) setSleep(k, record)
      if (mode === 'bed') patchDay(target, { sleepStart: offset, sleepGoal: goal })
      if (mode === 'energy') patchDay(k, { energy: level })
    }, 'Check-in saved. Schedule unchanged.')
    if (waking) setUI({ shift: null, tired: null })
    else if (mode === 'energy') setUI({ tired: null })
    close()
  }
  return <div className="energy-edit">
    {waking && <>
      {mode === 'bed' && <div className="row lens" role="group" aria-label="Wake-up day">
        {[k, tomorrow].map(key => <button key={key} aria-pressed={target === key} onClick={() => {
          const d = day(key), a = d.sleepStart ?? (key === k ? now : now - 1440)
          setTarget(key); setPrevious(a < 0); setStart(hhmm((a + 1440) % 1440)); setUp(hhmm(wake(key))); setChoice(d.sleepStart == null ? 'eight' : 'custom')
        }}>Wake {key === k ? 'today' : 'tomorrow'}</button>)}
      </div>}
      <div className="row">
        <label>Bedtime day<select value={previous ? 'previous' : 'same'} onChange={e => setPrevious(e.target.value === 'previous')}>
          <option value="previous">{target === tomorrow ? 'Today' : 'Yesterday'}</option>
          <option value="same" disabled={mode === 'bed' && target === tomorrow}>{target === tomorrow ? 'Tomorrow' : 'Today'}</option>
        </select></label>
        <label>Went to bed<input type="time" value={start} onChange={e => setStart(e.target.value)} /></label>
        {mode === 'bed' && <div className="row lens" role="group" aria-label="Wake time">
          {(['eight', 'usual', 'custom'] as const).map(v => <button key={v} aria-pressed={choice === v} onClick={() => setChoice(v)}>
            {v === 'eight' ? '8 hours' + (Number.isFinite(offset) && offset + 480 >= 0 ? ' · ' + time(offset + 480) : '') : v === 'usual' ? 'Usual · ' + clock(goal) : 'Custom'}</button>)}
        </div>}
        {(mode === 'wake' || choice === 'custom') && <label>{mode === 'wake' ? 'Got up' : 'Wake at'}<input type="time" value={up} onChange={e => setUp(e.target.value)} /></label>}
      </div>
      {!error && record && <p>{dayName(target)} · {clock(end)} · {span(end - record[0])} {mode === 'wake' ? 'logged on save' : 'planned'}{end > goal ? ' · ' + span(end - goal) + ' later than usual' : end < goal ? ' · ' + span(goal - end) + ' earlier than usual' : ''}</p>}
      {mode === 'bed' && <p className="small soft">Confirm actual sleep when you wake. Set a separate alarm for the morning.</p>}
    </>}
    {mode === 'nap' && <>
      <div className="row lens">{[15,30,45,60].map(n => <button key={n} aria-pressed={n === m} onClick={() => setDuration(String(n))}>{n} min</button>)}
        <label>Custom minutes<input type="number" min="1" max="180" value={duration} onChange={e => setDuration(e.target.value)} /></label></div>
      <p className="small soft">A one-minute schedule buffer keeps the full timer clear of the next activity. Keep the planner open for the wake-up reminder. {push.state === 'on' && rings().includes('nap') ? 'Phone reminders are enabled.' : 'Use a device alarm if the browser might sleep.'}</p>
    </>}
    {mode === 'energy' && <>
      <div className="row lens">{levels.map((v, i) => <button key={v} aria-pressed={level === i} onClick={() => setLevel(i)}>{v}</button>)}</div>
      <p>{['Keep essentials and defer flexible tasks.', 'Defer half the flexible tasks, longest first.', 'Free up one flexible block.', 'Keep your current schedule.'][level]}</p>
      {data.energyApplied != null && level >= data.energyApplied && <p className="small soft">A lighter schedule is already applied. Raising your energy check-in does not automatically restore deferred activities.</p>}
      {data.energy != null && <button className="tell" onClick={() => { change(() => patchDay(k, { energy: undefined }), 'Energy estimate restored.'); close() }}>Use sleep estimate</button>}
    </>}
    {mode === 'recover' && <>
      <p>{week ? `${week.n} nights logged · ${span(week.avg)} average · ${span(week.debt)} below your 8-hour target in total.` : 'Log sleep to see your seven-day pattern.'}</p>
      <p>Reserve time before your scheduled bedtime without changing your wake time. {week && week.bed.n >= 2 && scope === 'two' && 'Tomorrow’s wind-down gets 15 extra minutes.'} Flexible activities will move if possible.</p>
      <div className="row lens">{[15,30,45,60].map(n => <button key={n} aria-pressed={reserve === n} onClick={() => setReserve(n)}>{n} min</button>)}</div>
    </>}
    <div className="row lens" role="group" aria-label="Apply changes to">{(['one','two','routine'] as const).map(v =>
      <button key={v} aria-pressed={scope === v} onClick={() => setScope(v)}>{v === 'one' ? target === k ? 'Just today' : 'Tonight + tomorrow' : v === 'two' ? target === k ? 'Today and tomorrow' : 'Tonight + next two mornings' : 'Update my usual routine'}</button>)}</div>
    {mode === 'nap' && scope !== 'one' && <p className="small soft">Only today's timer starts. Future nap blocks are scheduled at the same clock time; start them on the day.</p>}
    {scope === 'routine' && <p className="small">Also changes the template for {isOff(target) ? 'days off' : 'work days'}. Already scheduled future days keep their own blocks.</p>}
    {mode === 'bed' && <p className="small soft">Log bedtime only leaves your scheduled wake time unchanged.</p>}
    {error && <p role="alert">{error}</p>}
    {view && <div className="energy-preview" aria-live="polite">
      <h3>Schedule preview</h3>
      {view.days.map(r => <div key={r.template ? 'routine' : r.k}><b>{r.template ? 'Usual routine' : dayName(r.k)}</b>
        {!r.changes.length && !r.errors.length && <p>No activities move.</p>}
        {r.changes.map((s, i) => <p key={i}>{s}</p>)}
        {r.warnings.map((s, i) => <p key={'w'+i}>{s}</p>)}
        {r.errors.map((s, i) => <p role="alert" key={'e'+i}>{s}</p>)}
      </div>)}
    </div>}
    <div className="row">
      <button className="main" disabled={blocked} onClick={save}>{mode === 'nap' ? 'Start nap' : 'Save and apply'}</button>
      {(waking || mode === 'energy') && <button className="quiet" disabled={!!error} onClick={logOnly}>{mode === 'bed' ? 'Log bedtime only' : 'Log only'}</button>}
      <button className="quiet" onClick={close}>Cancel</button>
    </div>
  </div>
}

/** Mounted in the shell so switching pages or collapsing the card doesn't stop a nap. */
export function NapReminder() {
  const active = activeNap()
  return active ? <NapTimer key={active.k + active.nap.id} k={active.k} nap={active.nap} /> : null
}

function NapTimer({ k, nap }: { k: string; nap: NonNullable<ReturnType<typeof day>['nap']> }) {
  useTick(1000)
  const left = Math.max(0, Math.ceil((nap.end - Date.now()) / 1000))
  const over = left === 0
  const notified = useRef(false), ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => document.documentElement.style.setProperty('--nap-height', el.getBoundingClientRect().height + 'px')
    measure()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(el)
    return () => { observer?.disconnect(); document.documentElement.style.removeProperty('--nap-height') }
  }, [])
  useEffect(() => {
    if (!over || notified.current || Date.now() - nap.end > 60000) return
    notified.current = true
    try { chime() } catch { /* Browser audio may be unavailable. */ }
    if (!document.hidden || !prefs().tell || (push.state === 'on' && rings().includes('nap'))) return
    try {
      const notice = new Notification('Time to wake up', { body: 'Your nap is over.', tag: nap.id, icon: '/me/wake.webp' })
      notice.onclick = () => { window.focus(); notice.close() }
    } catch { /* The in-app reminder stays visible. */ }
  }, [over, nap.id, nap.end])
  const finish = () => {
    if (day(k).nap?.id !== nap.id) return
    const b = blocks(k), o = b.find(o => o.id === nap.id && isNap(o) && !o.d && !o.x)
    const started = o ? Math.max(o.a, Math.min(o.z, nap.from ?? o.z - Math.ceil((nap.end - nap.start) / 60000))) : 0
    const elapsed = o ? Math.min(o.z - started, Math.max(0, Math.round((Math.min(Date.now(), nap.end) - nap.start) / 60000))) : 0
    change(() => {
      if (o) {
        setDay(k, b.flatMap(x => x.id !== o.id ? [x] : !elapsed ? [] : [{ ...x, a: started, z: started + elapsed, d: true, x: false }]))
      }
      patchDay(k, { nap: undefined })
    }, elapsed ? span(elapsed) + ' nap recorded.' : 'Nap stopped.')
  }
  return <aside ref={ref} className="nap-clock" data-over={over}>
    <Me p={over ? 'wake' : 'pjsleepy'} />
    {over ? <b role="alert">Time to wake up!</b> : <b role="timer">Nap · {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>}
    <button className="main" onClick={finish}>{over ? 'I’m awake' : 'End nap'}</button>
  </aside>
}
