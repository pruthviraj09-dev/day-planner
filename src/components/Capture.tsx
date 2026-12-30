'use client'
import { useState } from 'react'
import { clock, dayName, readTask, span, today, uid, type Task } from '@/lib/time'
import { change, day, later, patchDay, setLater, setUI } from '@/lib/store'
import { money } from '@/lib/money'
import { addBuy, monthOf, nextMonth } from '@/lib/buy'
import { litres } from '@/lib/water'
import { learned } from '@/lib/honest'
import { tooLate } from '@/lib/thief'
import { suggest } from '@/lib/engine'
import { Me } from './Me'
import { FACES, poseFor, type Pose } from '@/lib/me'
import { readRep, RepForm } from './Repeat'
import { scheduleOption } from './Tasks'
import { spendBig } from './Splurge'

function recognize(text: string): { pose: Pose; label: string; save: () => void } | undefined {
  const k = today()
  const expense = text.match(/^spent\s+[$₹€£]?(\d+)\s+(?:on\s+)?(.+)$/i)
  if (expense && Number.isSafeInteger(+expense[1]) && +expense[1] > 0) {
    const [, amount, item] = expense
    return { pose: 'money', label: 'Log ' + money(+amount) + ' · ' + item, save: () => spendBig(item, +amount, k) }
  }
  const buy = text.match(/^buy\s+(.+?)\s+(this|next) month$/i)
  if (buy) {
    const m = buy[2].toLowerCase() === 'next' ? nextMonth(monthOf(k)) : monthOf(k)
    return { pose: 'shop', label: 'Shopping list · ' + m + ' · ' + buy[1], save: () => addBuy(buy[1], m) }
  }
  const water = text.match(/^(?:drink|drank)\s+(?:(\d+)\s*ml\s+)?water$/i)
  if (water && +(water[1] ?? 250) > 0 && +(water[1] ?? 250) <= 5000) {
    const ml = +(water[1] ?? 250)
    return { pose: 'water', label: 'Water · +' + ml + ' ml', save: () => patchDay(k, { litres: Math.round(litres(day(k)) * 1000 + ml) / 1000 }) }
  }
  const feeling = text.match(/^feeling (tired|rough|sad|okay|good|great|happy)(?: today)?$/i)
  if (feeling) {
    const mood = ['tired','rough','sad','okay','good','great','happy'].indexOf(feeling[1].toLowerCase())
    const value = [1,1,1,2,3,4,3][mood]
    return { pose: FACES[value - 1][0], label: 'Today’s mood · ' + FACES[value - 1][1], save: () => patchDay(k, { mood: value }) }
  }
}

export function Capture({ view, close }: { view: string; close: () => void }) {
  const [input, setInput] = useState('')
  const [once, setOnce] = useState<Task | null>(null)
  const text = input.trim()
  const action = recognize(text)
  const title = text.replace(/^remind me to\s+/i, '')
  const repeat = text && !action && !once ? readRep(title, view) : null
  const task = once ?? readTask(title, learned)
  const options = text && !action && !repeat ? suggest(task, undefined, view) : []
  const late = text && !action && !repeat ? tooLate(task, view) : null
  const pose = action?.pose ?? (repeat ? 'plan' : text ? poseFor(task.t) : 'wink')
  return <div className="stack capture">
    <div className="capture-guide" aria-hidden="true">
      <Me key={pose} p={pose} />
      {!text && <span className="paper-plane" />}
    </div>
    <input autoFocus aria-label="Quick add" maxLength={140} value={input} onChange={e => { setOnce(null); setInput(e.target.value) }} placeholder="Gym tomorrow 7pm" />
    {!text ? <div className="row">{['Spent 250 on lunch','Drink water','Buy headphones next month','Remind me to call Mom on Sunday','Feeling tired today'].map(example =>
      <button className="quiet" key={example} onClick={() => setInput(example)}>{example}</button>)}</div>
    : action ? <button className="main" onClick={() => { change(action.save, action.label); close() }}>{action.label}</button>
    : repeat ? <RepForm key={text} d={repeat} close={close} onOnce={setOnce} />
    : <>
      <h2>{task.t} · {span(task.m)}</h2>
      {task.start != null && !options.some(x => x.k === (task.k ?? view) && x.a === task.start) && (late ? <button className="main" onClick={() => { close(); setUI({ thief: late }) }}>{clock(late.a)} is past your bedtime. See what it costs</button> : <p>That time is unavailable.</p>)}
      <div className="picks">{options.map(option =>
        <button key={option.k + option.a + option.why} onClick={() => {
          if (scheduleOption(option, { task, text: once ? task.t : title })) close()
        }}><b>{dayName(option.k)} · {clock(option.a)} – {clock(option.a + task.m)}</b>
          <span className="soft">{option.why}</span></button>)}</div>
      {!options.length && <p>No open time found.</p>}
      <button className="quiet" onClick={() => {
        change(() => setLater([...later(), { id: uid(), text: once ? task.t : title, t: task.t, m: task.m, timing: task }]), 'Saved for later.')
        close()
      }}>Keep for later</button>
    </>}
  </div>
}
