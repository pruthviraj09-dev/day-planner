'use client'
import { PushSwitch } from './PlannerScenes'
import { useState } from 'react'
import { date, fmt, readHoliday, today } from '@/lib/time'
import { change, holidays, prefs, say, setHolidays, setPrefs, setUI } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { stretch } from '@/lib/engine'
import { Art } from './Art'
import { allowTell } from './Guard'
import { AccountCard } from './Account'
import { cloud } from '@/lib/cloud'
import { Hero, Me } from './Me'
import { UsualDay } from './UsualDay'
import { Reminders } from './Reminders'
import { Sym } from './Sym'

const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export function Settings() {
  useStore()
  const p = prefs(), hol = holidays(), [text, setText] = useState(''), [bad, setBad] = useState<string[]>([])
  const [holidayDate, setHolidayDate] = useState('')
  const [holidayName, setHolidayName] = useState('')
  const existingHoliday = hol[holidayDate]
  const addHoliday = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const name = holidayName.trim()
    if (!name || !holidayDate || holidayDate < today() || holidays()[holidayDate]) return
    change(() => setHolidays({ ...holidays(), [holidayDate]: name }),
      `${name} added for ${fmt(holidayDate, { month: 'long', day: 'numeric', year: 'numeric' })}.`)
    setHolidayDate('')
    setHolidayName('')
  }
  const addAll = (e: React.FormEvent) => {
    e.preventDefault(); const got: Record<string, string> = {}, miss: string[] = []
    text.split('\n').filter(l => l.trim()).forEach(l => { const h = readHoliday(l); if (h) got[h.k] = h.t; else miss.push(l) })
    const n = Object.keys(got).length
    if (n) change(() => setHolidays({ ...hol, ...got }), `${n} ${n === 1 ? 'holiday' : 'holidays'} added. Work is cleared from ${n === 1 ? 'that day' : 'those days'}.`)
    else say('I could not find a date there. Try "26 Jan Republic Day".')
    setText(miss.join('\n')); setBad(miss)
  }
  const soon = Object.keys(hol).filter(k => k >= today()).sort(), left = (k: string) => { const n = Math.round((+date(k) - +date(today())) / 864e5); return !n ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days` }
  return <div className="w page"><Hero p="fix" say="Tell me how you like it. I will adjust the rest."><h1>Set it up <em>your way.</em></h1><p className="soft">{cloud.email ? 'Everything is saved in your account.' : 'Everything is saved in this browser.'}</p></Hero>
    <div className="setup"><nav className="setnav" aria-label="Settings">{([['s-look', 'Appearance and privacy', 'settings'], ['s-work', 'Work week', 'work'], ['s-hol', 'Holidays', 'holiday'], ['s-you', 'Energy and reminders', 'bolt'], ['s-day', 'Your usual day', 'today'], ['s-acc', 'Account and backup', 'user']] as const).map(([id, n, i]) => <a key={id} href={'#' + id}><Sym n={i} />{n}</a>)}</nav><div className="sets">
      <section className="panel stack" id="s-look"><h2>Appearance and privacy</h2>
        <div><h3>Theme</h3><div className="theme-choices gapt" role="group" aria-label="Theme">{([['system','System'],['light','Light'],['dark','Dark'],['amoled','AMOLED']] as const).map(([theme,label]) => <button className="quiet" key={theme} aria-pressed={(p.theme ?? 'system') === theme} onClick={() => setPrefs({ theme })}><span className="theme-sample" data-preview={theme} aria-hidden="true"><i /><i /><i /></span>{label}</button>)}</div></div>
        <div><h3>Display density</h3><Pick name="Display density" v={p.density ?? 'comfortable'} all={[['comfortable', 'Comfortable'], ['compact', 'Compact']]} set={density => setPrefs({ density })} /></div>
        <label className="check push-label"><input type="checkbox" checked={!!p.reduceMotion} onChange={e => setPrefs({ reduceMotion: e.target.checked })} /><PushSwitch /><span>Reduce motion<span className="soft">Also respects your device accessibility settings.</span></span></label>
        <label className="check push-label"><input type="checkbox" checked={!!p.privateMoney} onChange={e => { setPrefs({ privateMoney: e.target.checked }); if (e.target.checked) setUI({ cheer: null, toast: null, fix: null, splurge: null, smash: null }) }} /><PushSwitch /><span>Hide financial amounts<span className="soft">For shared screens, not account security.</span></span></label>
      </section>
      <section className="panel q" id="s-work"><Art t="Work" /><div><h2>Work week</h2><p className="soft">{p.work.length} work days. The others follow your day off.</p><div className="dots big gapt" role="group" aria-label="Work days">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} aria-label={D[d]} aria-pressed={p.work.includes(d)} onClick={() => change(() => setPrefs({ work: p.work.includes(d) ? p.work.filter(x => x !== d) : [...p.work, d] }), 'Work days updated.')}>{D[d].slice(0, 2)}</button>)}</div></div></section>
      <section className="panel q" id="s-hol"><Art t="Holiday" /><div><h2>Company holidays</h2><p className="soft">The planner treats these dates as days off.</p>
        <form className="holiday-form gapt" onSubmit={addHoliday}>
          <label>Date<input type="date" required min={today()} value={holidayDate} onChange={e => setHolidayDate(e.target.value)} /></label>
          <label>Holiday name<input required maxLength={80} value={holidayName} onChange={e => setHolidayName(e.target.value)} placeholder="Company shutdown" /></label>
          <button className="main" disabled={!holidayDate || !holidayName.trim() || !!existingHoliday}><Sym n="add" />Add holiday</button>
        </form>
        <div role="status">{existingHoliday && <p className="soft gapt">{existingHoliday} is already saved for this date.</p>}</div>
        {soon.length > 0 && <ul className="hols">{soon.map(k => <li key={k}><time dateTime={k}><b>{fmt(k, { day: 'numeric' })}</b>{fmt(k, { month: 'short' })}</time><span><b>{hol[k]}</b><span className="soft">{fmt(k, { weekday: 'long' })}, {left(k).replace(/^[IT]/, c => c.toLowerCase())}</span>{stretch(k) && <small>{stretch(k)}</small>}</span><button className="x" aria-label={`Remove ${hol[k]}`} onClick={() => change(() => { const { [k]: _, ...rest } = hol; setHolidays(rest) }, 'Holiday removed.')}><Sym n="x" size={18} /></button></li>)}</ul>}
        <details className="gapt">
          <summary>Paste a holiday list</summary>
          <form className="gapt" onSubmit={addAll}><textarea id="hols" rows={3} aria-label="Company holidays, one per line" value={text} onChange={e => setText(e.target.value)} placeholder={'26 Jan Republic Day\nDec 25 Christmas\n14/01/2027 Pongal'} />{bad.length > 0 && <p className="hot gapt">No date found in: {bad.join(', ')}</p>}<button className="main gapt"><Sym n="add" />Add holidays</button></form>
        </details></div></section>
      <section className="panel q" id="s-you"><Art t="Coffee" /><div className="stack"><div><h2>When do you feel freshest?</h2><p className="soft">Hard tasks are suggested then.</p><Pick name="When do you feel freshest?" v={p.peak} all={[['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']]} set={peak => setPrefs({ peak })} /></div>
        <div><h2>How strict should I be?</h2><p className="soft">{['I will not check on you.', 'I ask once, kindly.', 'I ask 10 minutes in, and get stricter if you ignore me. Find the check-ins in Notifications.', 'I ask after 5 minutes and every hour in Notifications.'][p.strict ?? 2]} Meals, travel and free time are left alone.</p><Pick name="How strict should I be?" v={p.strict ?? 2} all={[[0, 'Off'], [1, 'Gentle'], [2, 'Strict'], [3, 'Very strict']]} set={strict => setPrefs({ strict })} />
          <label className="check gapt push-label"><input type="checkbox" checked={!!p.tell} onChange={async e => { if (!e.target.checked) setPrefs({ tell: false }); else if (!await allowTell()) say('Your browser is blocking notifications for this page. Allow them next to the address bar.') }} /><PushSwitch /><span>Call me when I am in another tab<span className="soft">For the check-ins. They only work while the planner is open.</span></span></label></div>
        <Reminders />
        <div><h2>Break reminders at work</h2><p className="soft">Water and stretching, while this page is open.</p><Pick name="Break reminders at work" v={p.nudge} all={[[0, 'Off'], [30, '30 min'], [60, '1 h'], [90, '1 h 30 min'], [120, '2 h']]} set={nudge => setPrefs({ nudge })} /></div>
        <div><h2>Water goal for a day</h2><p className="soft">Counted in 1 L bottles.</p><Pick name="Water goal for a day" v={p.bottles ?? 5} all={[2, 3, 4, 5, 6].map(v => [v, `${v} L`])} set={bottles => setPrefs({ bottles })} /></div>
        <div><h2>Bill reminder</h2><p className="soft">Before a bill is due or a subscription renews.</p><Pick name="Bill reminder" v={p.billDays ?? 3} all={[[-1, 'Off'], [0, 'On the day'], [1, '1 day before'], [3, '3 days before'], [7, '7 days before']]} set={billDays => setPrefs({ billDays })} /></div>
        <div><h2>Buying reminder</h2><p className="soft">In Notifications, when the month is nearly over and something is not bought yet.</p><Pick name="Buying reminder" v={p.buyDays ?? 7} all={[[0, 'Off'], [3, 'Last 3 days'], [7, 'Last 7 days'], [10, 'Last 10 days']]} set={buyDays => setPrefs({ buyDays })} /></div></div></section>
      <section className="panel" id="s-day"><h2>Your usual day</h2><p className="soft">Changes apply from today. Anything you added to a day stays. Sleep is always 8 hours, counted back from the next morning’s first thing.</p><UsualDay /></section>
      <section className="panel q" id="s-acc"><Me p="happy" /><AccountCard /></section></div></div>
  </div>
}
function Pick<T extends string | number>({ name, v, all, set }: { name: string; v: T; all: [T, string][]; set: (v: T) => void }) {
  return <div className="row lens gapt" role="group" aria-label={name}>{all.map(([x, l]) => <button key={x} aria-pressed={x === v} onClick={() => set(x)}>{l}</button>)}</div>
}
