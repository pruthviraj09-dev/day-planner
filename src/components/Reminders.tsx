'use client'
import { useEffect, useState } from 'react'
import { say, setPrefs } from '@/lib/store'
import { cloud, explain, online, remindHere, setCloud, testReminder } from '@/lib/cloud'
import { look, push } from '@/lib/push'
import { lead, RINGS, rings, setRing } from '@/lib/ring'
import { Sym } from './Sym'

/** Reminders that arrive on this device even when the planner is closed. */
export function Reminders() {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), s = push.state, on = rings()
  useEffect(() => { void look().catch(() => {}) }, [])
  const flip = async (v: boolean) => { setBusy(true); setErr(''); try { await remindHere(v); if (v && push.state === 'on') say('Reminders are on for this device.') } catch (e) { setErr(explain(e)) } setBusy(false) }
  const test = async () => { setErr(''); try { await testReminder(); say('On its way. It arrives within about a minute, so you can lock your phone now.') } catch (e) { setErr(explain(e)) } }
  const ready = online && cloud.email
  return <div><h2>Reminders on this device</h2><p className="soft">They arrive even when the planner is closed.</p>
    {!online || s === 'unset' ? <p className="tip gapt">These need your own Supabase and Vercel first. The README has the steps, under “Phone reminders”.</p>
      : !ready ? <><p className="gapt">Sign in first, so your account knows this device.</p><button className="main gapt" onClick={() => setCloud({ open: true })}><Sym n="user" />Sign in</button></>
        : s === 'home' ? <p className="tip gapt">On an iPhone or iPad this only works from the home screen. In Safari tap Share, then “Add to Home Screen”, and open the planner from there.</p>
          : s === 'unable' ? <p className="tip gapt">This browser cannot receive reminders. Chrome, Edge and Firefox can.</p>
            : s === 'blocked' ? <p className="tip gapt">Notifications are blocked for this page. Allow them in your browser’s settings for this site, then reload.</p>
              : <div className="row gapt">{s === 'on' ? <><button className="quiet" onClick={test}><Sym n="bell" />Send a test</button><button className="quiet" disabled={busy} onClick={() => flip(false)}>Turn off here</button></> : <button className="main" disabled={busy || s === 'wait'} onClick={() => flip(true)}><Sym n="bell" />{busy ? 'One moment…' : 'Turn on reminders'}</button>}</div>}
    {(err || cloud.reminderError) && <p className="hot gapt" role="alert">{err || `Reminders could not be scheduled: ${cloud.reminderError}`}</p>}{ready && s === 'on' && cloud.reminderUntil && <p className="soft gapt">Reminders scheduled through {new Date(cloud.reminderUntil).toLocaleDateString()}.</p>}
    {ready && s === 'on' && <><fieldset className="kinds"><legend>What should I remind you of?</legend>{RINGS.map(([id, n, how]) => <label key={id} className="check"><input type="checkbox" checked={on.includes(id)} onChange={e => setRing(id, e.target.checked)} /><span>{n}<span className="soft">{how}</span></span></label>)}</fieldset>
      {on.includes('tasks') && <div className="row lens gapt" role="group" aria-label="How long before an activity">{[0, 5, 10, 15, 30].map(v => <button key={v} aria-pressed={lead() === v} onClick={() => setPrefs({ lead: v })}>{v ? `${v} min before` : 'On time'}</button>)}</div>}</>}
  </div>
}
