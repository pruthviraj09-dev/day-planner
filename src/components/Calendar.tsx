'use client'
import { Walker } from './Walker'
import { positionCarry } from './carry'
import { CalendarPull, EmptyScene } from './PlannerScenes'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { add, clock, date, fmt, key, nowMin, readTask, span, today, type Block } from '@/lib/time'
import { prefs, bed, blocks, day, change, holidays, isOff, leaves, say, setHolidays, setUI, ui, wake } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { cat, CATS, good, stretch } from '@/lib/engine'
import { addTo, comingUp, monthFacts, moveDay } from '@/lib/dates'
import { useTick, useUnit } from './hooks'
import { poseFor, type Pose } from '@/lib/me'
import { Buddy, Me } from './Me'
import { inMonth, lastDay, monthOf } from '@/lib/buy'
import { dueOn, money, pic } from '@/lib/money'
import { BuyList } from './Buy'
import { Art } from './Art'
import { emoji } from './Icon'
import { LeaveCard } from './Leave'
import { readRep } from './Repeat'
import { addRep, rhythm } from '@/lib/repeat'
import { balance, costs, leave, takeLeave } from '@/lib/leave'
import { PlanButton } from './PlanWeek'
import { learned } from '@/lib/honest'
import { tooLate } from '@/lib/thief'
import { Sym } from './Sym'
import { useSwipe } from './UX'

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], monday = (x: string) => add(x, -((date(x).getDay() + 6) % 7))
const away = (k: string) => { const n = Math.round((+date(k) - +date(today())) / 864e5); return !n ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 0 ? `In ${n} days` : `${-n} days ago` }

export function Calendar() {
  useStore(); useTick(60e3)
  const router = useRouter(), [view, setView] = useState<'month' | 'week'>('month'), [k, setK] = useState(today())
  const target = ui.calendarTarget
  useEffect(() => { if (target && k !== target) setK(target) }, [target, k])
  useEffect(() => {
    if (!target || target !== k) return
    const el = document.getElementById('calendar-preview')
    el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: 'center' })
    setUI({ calendarTarget: null })
  }, [target, k])
  const d = date(k), first = key(new Date(d.getFullYear(), d.getMonth(), 1)), days = Array.from({ length: 7 }, (_, i) => add(monday(k), i))
  const shift = (n: number) => setK(view === 'week' ? add(k, n * 7) : key(new Date(d.getFullYear(), d.getMonth() + n, 1)))
  const swipe = useSwipe(shift)
  const open = (x: string, id: string | null = null) => { setUI({ sel: x, open: id, ask: null }); router.push('/') }
  // things you added can be dragged to another day
  const held = useRef<{ o: Block; k: string } | null>(null), [over, setOver] = useState<string | null>(null)
  const carrier = useRef<HTMLDivElement>(null)
  const release = () => {
    held.current = null
    setOver(null)
    if (carrier.current) { carrier.current.style.visibility = 'hidden'; carrier.current.dataset.active = 'false' }
  }
  useEffect(() => {
    const follow = (e: DragEvent) => {
      if (held.current && carrier.current && carrier.current.dataset.active === 'true') positionCarry(carrier.current, e.clientX, e.clientY)
    }
    document.addEventListener('dragover', follow)
    window.addEventListener('dragend', release)
    window.addEventListener('drop', release)
    window.addEventListener('blur', release)
    return () => {
      document.removeEventListener('dragover', follow)
      window.removeEventListener('dragend', release)
      window.removeEventListener('drop', release)
      window.removeEventListener('blur', release)
    }
  }, [])
  const lift = (o: Block, from: string) => o.n && !o.d && from >= today() ? { draggable: true, onDragStart: (e: React.DragEvent) => { e.stopPropagation(); e.dataTransfer.setData('text/plain', o.t); e.dataTransfer.effectAllowed = 'move'; held.current = { o, k: from }
    const el = carrier.current
    if (!el) return
    el.dataset.active = String(!prefs().reduceMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    if (el.dataset.active === 'true') {
      el.querySelector('span')!.textContent = emoji(o.t) + ' ' + o.t
      const blank = document.createElement('canvas')
      blank.width = blank.height = 1
      e.dataTransfer.setDragImage(blank, 0, 0)
      positionCarry(el, e.clientX, e.clientY)
    }
  }, onDragEnd: release } : {}
  const land = (x: string) => ({
    onDragOver: (e: React.DragEvent) => { if (held.current && x >= today()) { e.preventDefault(); if (over !== x) setOver(x) } }, onDragLeave: () => setOver(v => v === x ? null : v),
    onDrop: (e: React.DragEvent) => {
      const h = held.current; e.preventDefault(); release(); if (!h || h.k === x) return
      let s: ReturnType<typeof moveDay> = null; change(() => { s = moveDay(h.o, h.k, x) }, '')
      const at = s as ReturnType<typeof moveDay>; if (at) { say(`${h.o.t} moved to ${fmt(x, { weekday: 'long' })} at ${clock(at.a)}.`, true); setK(x) } else say(`No free time for ${h.o.t} on ${fmt(x, { weekday: 'long' })}.`)
    } })
  const strip = useRef<HTMLDivElement>(null), month = d.getMonth()
  useEffect(() => { const el = strip.current, c = el?.children[month] as HTMLElement | undefined; if (el && c) el.scrollLeft = c.offsetLeft - (el.clientWidth - c.offsetWidth) / 2 }, [month])
  const f = monthFacts(k), ahead = comingUp()
  return <div className="w page cal">
    <div ref={carrier} className="carried calendar-carrier" aria-hidden="true"><Walker action="carry" /><span /></div>
    <div className="calhead" {...swipe}><h1><CalendarPull month={k.slice(0, 7)} />{view === 'month' ? <>{fmt(k, { month: 'long' })} <em>{d.getFullYear()}</em></> : <>{fmt(days[0], { day: 'numeric', month: 'short' })} <em>to {fmt(days[6], { day: 'numeric', month: 'short' })}</em></>}</h1>
      <div className="row"><div className="ampm" role="group" aria-label="View"><button aria-pressed={view === 'month'} onClick={() => setView('month')}>Month</button><button aria-pressed={view === 'week'} onClick={() => setView('week')}>Week</button></div>
        <button className="quiet" aria-label="Earlier" onClick={() => shift(-1)}><Sym n="prev" /></button><button className="quiet" onClick={() => setK(today())}><Sym n="today" />Today</button><button className="quiet" aria-label="Later" onClick={() => shift(1)}><Sym n="next" /></button><PlanButton /></div></div>
    <p className="soft">{f.work} work days and {f.off} days off{f.holidays ? `, with ${f.holidays} ${f.holidays === 1 ? 'holiday' : 'holidays'}` : ''}.{f.best.n >= 3 ? ` Longest break: ${f.best.n} days from ${fmt(f.best.from, { weekday: 'long', day: 'numeric', month: 'short' })}.` : ''}</p>
    <div className="months" ref={strip} role="group" aria-label="Jump to a month">{Array.from({ length: 12 }, (_, i) => { const x = key(new Date(d.getFullYear(), i, 1)); return <button key={i} aria-pressed={i === d.getMonth()} onClick={() => setK(x.slice(0, 7) === today().slice(0, 7) ? today() : x)}>{fmt(x, { month: 'short' })}</button> })}</div>
    <div className={view}><div className="calmain">{view === 'month' ? <Month k={k} first={first} set={setK} open={open} lift={lift} land={land} over={over} /> : <Week days={days} k={k} set={setK} open={open} lift={lift} land={land} over={over} />}<BuyList key={k.slice(0, 7)} m={k.slice(0, 7)} /></div>
      <Preview key={k} k={k} open={open} /></div>
    <LeaveCard show={x => { setK(x); scrollTo({ top: 0, behavior: prefs().reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) }} />
    <section className="sheet flat"><div className="lede"><h2>Coming up</h2></div>
      {ahead.length ? <ol className="prints">{ahead.slice(0, 14).map((c, i) => <li key={c.k + (c.o?.id ?? i)}><button className="print" onClick={() => { setK(c.k); scrollTo({ top: 0, behavior: prefs().reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) }}><Art t={c.o ? c.t : 'Holiday'} /><em>{away(c.k)}</em><b>{c.t}</b><span>{fmt(c.k, { weekday: 'short', day: 'numeric', month: 'short' })}{c.o ? `, ${clock(c.o.a)}` : ''}</span></button></li>)}</ol>
        : <EmptyScene pose="pjsleepy">Holidays and anything you add to a day will show up here.</EmptyScene>}</section>
  </div>
}
type Tools = { set: (k: string) => void; open: (k: string, id?: string | null) => void; lift: (o: Block, k: string) => object; land: (k: string) => object; over: string | null }

/** Past days fill up with what got done; coming days only show what is different about them. */
function Month({ k, first, set, open, lift, land, over }: Tools & { k: string; first: string }) {
  const start = monday(first), rows = Math.ceil((Math.round((+date(first) - +date(start)) / 864e5) + new Date(date(first).getFullYear(), date(first).getMonth() + 1, 0).getDate()) / 7), t = today(), hol = holidays(), away2 = leaves()
  const keys = (e: React.KeyboardEvent) => { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!n) return; e.preventDefault(); const x = add(k, n); set(x); requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-cell="${x}"]`)?.focus()) }
  return <div className="mgrid" onKeyDown={keys}>{WD.map(x => <span key={x} className="wd">{x}</span>)}
    {Array.from({ length: rows * 7 }, (_, i) => add(start, i)).map(x => { const b = blocks(x), mine = b.filter(o => o.n), n = b.filter(o => o.d).length, pct = x <= t && b.length ? n / b.length : 0, buy = x >= t && x === lastDay(monthOf(x)) ? inMonth(monthOf(x)).filter(o => !o.d).length : 0, pays = dueOn(x)
      return <button key={x} data-cell={x} tabIndex={x === k ? 0 : -1} aria-pressed={x === k} {...land(x)} onClick={() => set(x)} onDoubleClick={() => open(x)}
        className={`cell ${x.slice(0, 7) !== k.slice(0, 7) ? 'dim' : ''} ${x in hol ? 'hol' : isOff(x) ? 'off' : ''} ${x === t ? 'now' : ''} ${over === x ? 'over' : ''}`}
        aria-label={`${fmt(x, { weekday: 'long', day: 'numeric', month: 'long' })}${hol[x] ? `, ${hol[x]}` : x in away2 ? ', leave' : ''}${mine.length ? `, ${mine.map(o => o.t).join(', ')}` : ''}${pays.map(c => `, ${c.b.t} due`).join('')}${buy ? `, ${buy} to buy by now` : ''}${n ? `, ${n} of ${b.length} done` : ''}`}>
        {pct > 0 && <i className={`fill ${pct >= .6 ? 'good' : ''}`} style={{ height: `${pct * 100}%` }} />}{x in hol && <Art t="Holiday" />}{x === t && !(x in hol) && <Me p="happy" className="here" />}
        <b>{date(x).getDate()}</b>{(hol[x] || x in away2) && <small className="hname">{hol[x] ?? 'Leave'}</small>}
        {mine.slice(0, 2).map(o => <small key={o.id} className="chip" style={{ background: CATS[cat(o.t)][1] }} {...lift(o, x)}>{emoji(o.t)} <span>{o.t}</span></small>)}{pays.slice(0, 2).map(c => <small key={c.b.id} className="chip paychip">{pic(c.b.t, c.b.sub)} <span>{c.b.t}</span></small>)}{buy > 0 && <small className="chip buychip">🛍️ <span>{buy} to buy</span></small>}{mine.length > 2 && <small className="more">{mine.length - 2} more</small>}
        {pct > 0 && <small className="pct">{Math.round(pct * 100)}%</small>}</button> })}</div>
}

function Week({ days, k, set, open, lift, land, over }: Tools & { days: string[]; k: string }) {
  const u = useUnit(), PX = .68 * u, ref = useRef<HTMLDivElement>(null), t = today(), now = nowMin(), hol = holidays(), all = days.map(x => blocks(x))
  const from = Math.floor(Math.min(...days.map(wake), ...all.flat().map(o => o.a)) / 60) * 60, to = 1440, hours = Array.from({ length: Math.ceil((to - from) / 120) }, (_, i) => from + i * 120)
  useEffect(() => { const el = ref.current, c = el?.querySelector<HTMLElement>('[data-sel=true]'); if (el && c) el.scrollLeft = c.offsetLeft - 48 * u }, [k])
  return <div className="wgrid" ref={ref}><div className="axis" style={{ height: (to - from) * PX }}>{hours.map(h => <span key={h} style={{ top: (h - from) * PX }}>{clock(h).replace(':00', '')}</span>)}</div>
    {days.map((x, i) => <div key={x} data-sel={x === k} className={`wcol ${x in hol ? 'hol' : isOff(x) ? 'off' : ''} ${over === x ? 'over' : ''}`} {...land(x)}>
      <button className={`whead ${x === t ? 'now' : ''}`} aria-pressed={x === k} onClick={() => set(x)}><span>{WD[i]}</span><b>{date(x).getDate()}</b><small>{hol[x] ?? (x in leaves() ? 'Leave' : isOff(x) ? 'Day off' : '')}</small></button>
      <div className="wday" style={{ height: (to - from) * PX, backgroundSize: `100% ${120 * PX}px` }}>
        {all[i].map(o => { const h = (o.z - o.a) * PX; return <button key={o.id} title={`${o.t}, ${clock(o.a)} to ${clock(o.z)}`} aria-label={`${o.t}, ${clock(o.a)} to ${clock(o.z)}`} className={`wblk ${o.d ? 'done' : o.x ? 'missed' : ''}`} style={{ top: (o.a - from) * PX, height: Math.max(6, h - 2), background: CATS[cat(o.t)][1] }} onClick={() => open(x, o.id)} {...lift(o, x)}>{h >= 20 * u && <>{emoji(o.t)} <span>{o.t}</span></>}</button> })}
        {bed(x) < to && <i className="wzz" style={{ top: (bed(x) - from) * PX, height: (to - bed(x)) * PX }}>{(to - bed(x)) * PX >= 20 * u ? '😴' : ''}</i>}{x === t && now >= from && <i className="wnow" style={{ top: (now - from) * PX }} />}</div></div>)}</div>
}

/** What the character thinks of a day. */
function mood(k: string): [Pose, string] {
  const b = blocks(k), h = holidays()[k] ?? (k in leaves() ? 'Your leave' : undefined), t = today(), mine = b.find(o => o.n && !o.d && !o.x), n = b.filter(o => o.d).length
  if (h) return ['holiday', `${h}! No work for us.`]
  if (k < t) return !b.length ? ['calmface', 'I have nothing written down here.'] : good(b) ? ['trophy', 'That was a good day.'] : n ? ['ok', `${n} ${n === 1 ? 'thing' : 'things'} done. That counts.`] : ['calmface', 'A quiet one.']
  if (mine) return [poseFor(mine.t), `Do not forget: ${mine.t} at ${clock(mine.a)}.`]
  return k === t ? ['hi', 'You are here!'] : isOff(k) ? ['tv', 'A day off. I will bring the popcorn.'] : ['plan', 'Anything to add to this day?']
}
function Preview({ k, open }: { k: string; open: Tools['open'] }) {
  const [text, setText] = useState(''), [name, setName] = useState<string | null>(null), hol = holidays(), b = blocks(k), t = today(), free = Math.min(1440, bed(k)) - wake(k) - b.reduce((s, x) => s + x.z - x.a, 0), n = b.filter(o => o.d).length, extra = isOff(k) && k >= t ? stretch(k) : ''
  const put = (e: React.FormEvent) => {
    e.preventDefault(); if (!text.trim()) return
    const back = readRep(text, k); if (back) { const { sure: _, ...r } = back; change(() => addRep(r), `${r.t}: ${rhythm(r).replace(/^E/, 'e')}. You can change it on the Tasks page.`); return setText('') }
    const task = readTask(text, learned), thief = tooLate(task, k); if (thief) { setText(''); return setUI({ thief }) }
    let o: ReturnType<typeof addTo> = null; change(() => { o = addTo(k, task, text) }, ''); const at = o as ReturnType<typeof addTo>
    say(at ? `${task.t} is on ${fmt(at.k, { weekday: 'long', day: 'numeric', month: 'short' })} at ${clock(at.a)}.` : `No free time for ${task.t} then. It is on your Tasks page.`, true); setText('')
  }
  const [p, line] = mood(k)
  return <aside id="calendar-preview" tabIndex={-1} className="peek"><Buddy p={p} say={line} mood={day(k).mood} /><section className="panel">
    <div className="head"><div><p className="when">{away(k)}</p><h2>{fmt(k, { weekday: 'long', day: 'numeric', month: 'long' })}</h2></div></div>
    {hol[k] && <div className="holcard"><Art t="Holiday" /><p><b>{hol[k]}</b>Company holiday, no work.</p></div>}
    {k in leaves() && !hol[k] && <div className="holcard"><Art t="Holiday" /><p><b>Your leave</b>No work that day.</p></div>}
    {extra && <p className="tip"><b className="with"><Sym n="holiday" />A longer break</b>{extra}</p>}
    <p>{!b.length ? 'Nothing recorded.' : k < t ? `${n} of ${b.length} done.` : `${b.length} things, about ${span(Math.max(0, free))} free, bed at ${clock(bed(k))}.`}</p>
    {dueOn(k).map(c => <p key={c.b.id} className="paycard"><span>{pic(c.b.t, c.b.sub)} {c.b.t} {c.b.sub ? 'renews' : 'is due'}</span><b>{money(c.p)}</b></p>)}
    {b.length > 0 && <ul className="peeks">{b.map(o => <li key={o.id} className={o.d ? 'done' : o.x ? 'missed' : ''}><button onClick={() => open(k, o.id)}><Art t={o.t} /><span><b>{o.t}</b>{clock(o.a)}, {o.x && o.i ? `did instead: ${o.i}` : span(o.z - o.a)}</span>{o.d ? <Sym n="done" /> : o.x ? <Sym n="miss" /> : null}</button></li>)}</ul>}
    {k >= t && <form className="own" onSubmit={put}><label htmlFor="cadd">Add to this day</label><input id="cadd" value={text} maxLength={80} placeholder="Haircut 7pm" onChange={e => setText(e.target.value)} /><button className="main"><Sym n="add" />Add</button></form>}
    <div className="row"><button className={k >= t ? 'quiet' : 'main'} onClick={() => open(k)}><Sym n="go" />Open this day</button>
      {hol[k] ? <button className="quiet" onClick={() => change(() => { const { [k]: _, ...rest } = hol; setHolidays(rest) }, 'Back to a normal day.')}>Not a holiday</button> : k >= t && name == null && <button className="quiet" onClick={() => setName('')}><Sym n="holiday" />Make it a holiday</button>}
      {costs(k) && !!leave()?.total && (k in leaves() ? <button className="quiet" onClick={() => change(() => takeLeave([k], false), 'Leave cancelled. It is a normal day again.')}>Cancel leave</button> : <button className="quiet" onClick={() => { change(() => takeLeave([k]), ''); const n = balance(k).left; say(`${fmt(k, { weekday: 'long', day: 'numeric', month: 'long' })} is a day of leave. ${n < 0 ? 'That is more than you have.' : `${n} left.`}`, true) }}><Sym n="holiday" />{k < t ? 'I was on leave' : 'Take leave'}</button>)}</div>
    {name != null && !hol[k] && <form className="own" onSubmit={e => { e.preventDefault(); change(() => setHolidays({ ...hol, [k]: name.trim() || 'Holiday' }), 'Marked as a holiday. Work is cleared from that day.'); setName(null) }}><label htmlFor="hname">Holiday name</label><input id="hname" autoFocus maxLength={40} value={name} placeholder="Republic Day" onChange={e => setName(e.target.value)} /><button className="main">Save</button></form>}
  </section></aside>
}
