'use client'
import { useState } from 'react'
import { add, clock, date, fmt, nowMin, span, today, uid, type Block } from '@/lib/time'
import { bed, sleepLength, blocks, change, cheer, day, habitDone, habitDue, habits, holidays, isOff, later, leaves, patchDay, prefs, say, setDay, setLater, setPrefs, setUI, tickHabit, ui, wake } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { aim, good, JOB, runLate } from '@/lib/engine'
import { ended, miss, started, tick, useTick } from './hooks'
import { FACES, poseFor, type Pose } from '@/lib/me'
import { Buddy, Me, MoodSky } from './Me'
import { BuyReminder } from './Buy'
import { CatChip } from './Cat'
import { LetterAsk, LetterCard } from './Letters'
import { WaterAsk } from './Invest'
import { PayAsk } from './Payday'
import { RainAsk } from './Rain'
import { ShelfAsk } from './Shelf'
import { BillReminder, EveningSpend } from './Money'
import { MonthReady } from './MoneyReview'
import { SafeChip } from './Budget'
import { DayRail } from './DayRail'
import { level, litres, sip } from '@/lib/water'
import { emoji } from './Icon'
import { Town, useDayWeather } from './Town'
import { points } from '@/lib/levels'
import { Art } from './Art'
import { WeekReady } from './Report'
import { Quick } from './Quick'
import { QuitToday } from './Quit'
import { SleepEnergy } from './SleepEnergy'
import { SleepAsk } from './Sleep'
import { Brief } from './Brief'
import { BossCard } from './Boss'
import { BadgeNews } from './Badges'
import { HonestAsk, HonestTip } from './Honest'
import { isRep } from '@/lib/repeat'
import { catchUp, lay } from '@/lib/late'
import { inWords } from './Shift'
import { Kinds } from './Kinds'
import { RepeatAsk } from './Repeat'
import { Dump, Suggest, Waiting } from './Tasks'
import { Editor } from './Editor'
import { Tidy } from './Tidy'
import { toTidy } from '@/lib/tidy'
import { LeftAsk, WorkWarn } from './WorkLife'
import { ComicReady } from './Comic'
import { GrowAsk } from './Grow'
import { Goals, PlanReady } from './PlanWeek'
import { StoryReady } from './Story'
import { Timeline } from './Timeline'
import { Sym } from './Sym'
import { DashboardLayout, DashboardSettings, dashboardHidden, dashboardCollapsed, useSwipe, type DashboardId } from './UX'

export function Today() {
  useStore(); useTick(20e3)
  const k = ui.sel, b = blocks(k), isT = k === today(), now = nowMin(), done = b.filter(x => x.d).length, lost = b.filter(x => x.x).length, d = day(k)
  useDayWeather(k)
  const hol = holidays()[k] ?? (k in leaves() ? 'Your leave' : undefined)
  const mon = add(k, -((date(k).getDay() + 6) % 7)), go = (sel: string) => { setReveal(null); setUI({ sel, open: null, ask: ui.ask?.skip ? null : ui.ask }) }
  const cur = isT ? b.find(o => o.a <= now && o.z > now && !o.d && !o.x) : undefined
  const prints = !!prefs().prints
  const railKey = prints ? JSON.stringify([k, wake(k), bed(k), sleepLength(k), ...b.map(o => [o.id, o.a, o.z])]) : null
  const upcoming = b.filter(o => !o.d && !o.x && (!isT || o.a > now)).slice(0, 3)
  const swipe = useSwipe(n => go(add(k, n * 7)))
  const [reveal, setReveal] = useState<string | null>(null)
  const revealSchedule = () => { setReveal(k); requestAnimationFrame(() => document.getElementById('full-day')?.scrollIntoView({ block: 'start' })) }
  const sections: Record<DashboardId, React.ReactNode> = {
    scene: prints ? <section className="sheet flat"><Headline k={k} b={b} now={now} />
      {b.length > 0 && <DayRail key={railKey} b={b} wake={wake(k)} night={bed(k)} sleepMinutes={sleepLength(k)} now={isT ? now : -1} started={o => started(k, o)} onOpen={o => setUI({ open: o.id })} onDone={o => tick(k, o.id, true)} onMiss={o => miss(k, o, true)} />}
      </section> : <Town key={`town-${k}`} k={k} b={b} now={now} />,
    overview: <div className="overview">
        <section className="panel pulse">
          <div className="head">
            <div><small>{isT ? 'Right now' : 'Day summary'}</small>
              {cur ? <h2>{cur.t}</h2> : isT ? <h2>{now >= bed(k) || now < wake(k) ? 'Sleep' : 'Free time'}</h2> : <h2>{done} of {b.length} done</h2>}
              {cur && <p className="soft">{clock(cur.a)} – {clock(cur.z)} · {span(cur.z - now)} left</p>}
            </div>
            {cur && <Art t={cur.t} />}
          </div>
          {cur && <progress aria-label="Elapsed time" max={cur.z - cur.a} value={now - cur.a} />}
          {isT && <div className="row gapt">
            <button className="main" onClick={() => setUI({ focus: true })}><Sym n="focus" />Focus</button><Late />
          </div>}
          {isT && !cur && <GrowAsk />}
        </section>
        <section className="panel stops">
          <div className="head"><h2>{isT ? 'Up next' : 'Schedule'}</h2><button className="quiet" onClick={revealSchedule}>See all</button></div>
          {upcoming.map(o => <button key={o.id} onClick={() => setUI({ open: o.id })}>
            <span>{clock(o.a)}</span><b>{emoji(o.t)} {o.t}</b><span>{span(o.z - o.a)}</span>
          </button>)}
          {!upcoming.length && <p className="soft gapt">Bedtime · {clock(bed(k))}</p>}
        </section>
      </div>,
    companion: <div className="head companion">
        <Buddy key={`buddy-${k}`} id="say" mood={d.mood} p={pose(k, b, now)} say={message(k, b, now)} />
        <div className="row"><span>💧 {litres(d)} L</span><span>✓ {done}/{b.length}</span><span>★ {points()} pts</span>{!prefs().privateMoney && <SafeChip />}<CatChip /></div>
      </div>,
    energy: <SleepEnergy key={k} k={k} />,
    planning: <><Dump />{isT && <Quick key={`quick-${k}`} b={b} />}<Kinds key={`kinds-${k}`} k={k} /></>,
    schedule: <section id="full-day" className="panel"><div className="head"><h2 className="with"><Ring n={b.length ? done / b.length : 0} />{b.length ? `${done} of ${b.length} done${lost ? `, ${lost} missed` : ''}` : 'Nothing planned'}</h2><span className="soft small">Drag to move, tap to edit</span></div><Timeline key={k} b={b} wake={wake(k)} night={bed(k)} sleepMinutes={sleepLength(k)} now={isT ? now : -1} onOpen={o => setUI({ open: o.id })} onTick={(o, on) => tick(k, o.id, on)} onMiss={(o, on) => miss(k, o, on)} started={o => started(k, o)} ended={o => ended(k, o)} aim={(o, a, z) => aim(k, o.id, a, z)} onMove={(o, a, z) => {
          const to = aim(k, o.id, a, z)
          if (to) change(() => setDay(k, to.b), `${o.t} is now ${clock(to.a)} to ${clock(to.z)}.`)
          else if (z > bed(k) && k >= today()) setUI({ thief: { k, id: o.id, t: o.t, a, z } })
          else say(z > bed(k) ? 'That would cut into your planned sleep.' : 'Something fixed is in the way there. Try a free spot.')
        }} /></section>,
    tracking: <aside>
          {isT && <Moments key={`moments-${k}`} k={k} b={b} now={now} />}
          <Waiting />{isT && <Goals />}{isT && <BossCard />}{isT && <Water key={`water-${k}`} k={k} />}<HabitsToday k={k} />{isT && <QuitToday />}{isT && <LetterCard />}
        </aside>
  }
  return <>
    <div className="w living">
      <header className="head">
        <div><h1>{fmt(k, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
          {hol && <p>{hol}</p>}</div>
        <div className="row">
          {!isT && <button className="quiet" onClick={() => go(today())}>Today</button>}
          <button className="quiet" onClick={() => setPrefs({ prints: !prints })}>{prints ? 'Show town' : 'Show cards'}</button>
        </div>
      </header>
      <div id="week" {...swipe} role="group" aria-label="Choose a day" onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const next = add(k, e.key === 'ArrowLeft' ? -1 : 1); go(next); requestAnimationFrame(() => document.querySelector<HTMLElement>('#week [aria-pressed=true]')?.focus()) } }}><button aria-label="Week before" onClick={() => go(add(k, -7))}><Sym n="prev" /></button>
        {Array.from({ length: 7 }, (_, i) => { const x = add(mon, i), q = blocks(x), n = q.filter(o => o.d).length
          return <button key={x} className={x === today() ? 't' : ''} aria-pressed={x === k} aria-label={`${fmt(x, { weekday: 'long', day: 'numeric', month: 'long' })}, ${n} of ${q.length} done${x in holidays() ? ', holiday' : ''}`} onClick={() => go(x)}>
            {fmt(x, { weekday: 'short' })}<b className={isOff(x) ? 'offday' : ''}>{date(x).getDate()}</b><u><i style={{ width: `${q.length ? n / q.length * 100 : 0}%` }} /></u></button> })}
        <button aria-label="Week after" onClick={() => go(add(k, 7))}><Sym n="next" /></button></div>
      <DashboardSettings />
      {!isT && toTidy() !== k && <CheckIn k={k} b={b} />}
      {(d.note || d.memory || d.big) && <section id="day-notes" className="panel"><h2>Day notes</h2>{d.big && <p><b>Priority:</b> {d.big}</p>}{d.note && <p>{d.note}</p>}{d.memory && <p>{d.memory}</p>}</section>}
      {!!d.did?.length && <section id="day-done" className="panel"><h2>Completed without a time</h2><ul className="plain">{d.did.map(o => <li key={o.id} id={'did-'+k+'-'+o.id}><span>{o.t}</span><span className="soft">{span(o.m)}</span></li>)}</ul></section>}
      <RepeatAsk /><Suggest />
      {reveal === k && (dashboardHidden('schedule') || dashboardCollapsed('schedule')) && <p className="row soft schedule-preview">Showing the schedule temporarily. <button className="quiet" onClick={() => setReveal(null)}>Restore layout</button></p>}
      <DashboardLayout sections={sections} revealed={reveal === k && (dashboardHidden('schedule') || dashboardCollapsed('schedule')) ? 'schedule' : undefined} />
    </div>
    {ui.open && b.some(x => x.id === ui.open) && <Editor key={k + "/" + ui.open} k={k} o={b.find(x => x.id === ui.open)!} />}
  </>
}

/** Current-day prompts are shared by every page through the notification center. */
const noticeNames: Record<string, string> = {
  brief: 'Daily briefing', badges: 'Badges', plan: 'Planning', comic: 'Comic', story: 'Story', work: 'Work reminder', week: 'Weekly review', month: 'Monthly review',
  sleep: 'Sleep check-in', left: 'Unfinished tasks', tidy: 'Day review', pay: 'Payment reminder', rain: 'Rain reminder', shelf: 'Savings', letter: 'Letter', water: 'Water reminder',
  check: 'Task check-in', break: 'Work break', honest: 'Reflection', bill: 'Bill reminder', buy: 'Shopping reminder', tip: 'Daily tip'
}
const noticeType = (id: string) => id.split(':')[0]
const noticeAllowed = (id: string) => !prefs().privateMoney || !['month','pay','shelf','water','bill','buy'].includes(noticeType(id))
export function deferredNotices() {
  return Object.entries(prefs().noticeMuted ?? {}).filter(([id, until]) => noticeAllowed(id) && until > Date.now()).sort((a, b) => a[1] - b[1])
}
export function TodayNotices({ tab = 'active' }: { tab?: 'active' | 'deferred' }) {
  useStore(); useTick(20e3)
  const k = today(), b = blocks(k), now = Date.now(), muted = prefs().noticeMuted ?? {}, deferred = deferredNotices()
  const breakN = breakNumber(b, nowMin()), breakId = 'break:'+k+':'+breakN
  const checkBlocks = b.filter(o => !(muted['check:'+k+':'+o.id] > now)), check = checkBlocks.filter(o => !o.d && !o.x && ended(k, o)).at(-1)
  const items: [string, React.ReactNode][] = [
    ['brief', <Brief k={k} />], ['badges', <BadgeNews />], ['plan', <PlanReady />], ['comic', <ComicReady />], ['story', <StoryReady />], ['work', <WorkWarn />], ['week', <WeekReady />], ['month', <MonthReady />],
    [breakId, <BreakNotice k={k} n={breakN} />], ['sleep', <SleepAsk k={k} />], ['left', <LeftAsk />], ['tidy', <Tidy />], ['pay', <PayAsk />], ['rain', <RainAsk />], ['shelf', <ShelfAsk />], ['letter', <LetterAsk />], ['water', <WaterAsk />],
    [check ? 'check:'+k+':'+check.id : 'check', toTidy() !== k && <CheckIn k={k} b={checkBlocks} />], ['honest', <HonestAsk k={k} />], ['bill', <BillReminder />], ['buy', <BuyReminder />], ['tip', <HonestTip />]
  ]
  const snooze = (id: string, until: number) => setPrefs({ noticeMuted: { ...Object.fromEntries(Object.entries(prefs().noticeMuted ?? {}).filter(([, t]) => t > Date.now())), [id]: until } })
  const restore = (ids: string[]) => setPrefs({ noticeMuted: Object.fromEntries(Object.entries(prefs().noticeMuted ?? {}).filter(([id, until]) => until > Date.now() && !ids.includes(id))) })
  return <>
    <div className="notice-list" hidden={tab !== 'active'}>
      {items.filter(([id]) => !(muted[id] > now || muted[noticeType(id)] > now) && noticeAllowed(id)).map(([id, content]) => <div key={id} className="notice-item"><div className="notice-content">{content}</div><div className="row notice-actions" role="group" aria-label={'Manage '+(noticeNames[noticeType(id)] ?? 'notice')}><span className="soft small">Snooze:</span><button className="quiet" onClick={() => snooze(id, Date.now() + 900000)}>15 min</button><button className="quiet" onClick={() => snooze(id, Date.now() + 3600000)}>1 hour</button><button className="quiet" onClick={() => snooze(id, +date(add(k, 1)))}>Dismiss today</button></div></div>)}
      <p className="notice-empty soft">You’re all caught up.</p>
    </div>
    {tab === 'deferred' && <div className="stack gapt">
      {!deferred.length ? <p className="soft">No snoozed or dismissed notices.</p> : <><p className="soft">These notices can return at the listed time if they are still relevant.</p>
        <ul className="plain deferred-notices">{deferred.map(([id, until]) => <li key={id}><div><b>{noticeNames[noticeType(id)] ?? 'Reminder'}{noticeType(id) === 'check' && id.startsWith('check:'+k+':') && b.find(o => o.id === id.slice(('check:'+k+':').length)) ? ': '+b.find(o => o.id === id.slice(('check:'+k+':').length))!.t : ''}</b><p className="soft small">Returns {new Date(until).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p></div><button className="quiet" onClick={() => restore([id])}>Restore</button></li>)}</ul>
        <button className="quiet" onClick={() => restore(deferred.map(([id]) => id))}>Restore all</button></>}
    </div>}
  </>
}

const Ring = ({ n }: { n: number }) => <span className="day" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" /><circle cx="24" cy="24" r="20" pathLength={100} className="go" strokeDasharray={`${n * 100} 100`} transform="rotate(-90 24 24)" /></svg><small>{Math.round(n * 100)}%</small></span>

/* ---------- the landscape and a line of encouragement ---------- */
const hourly = (a: string[]) => a[(new Date().getHours() + new Date().getDate()) % a.length]
function message(k: string, b: Block[], now: number): string {
  const done = b.filter(x => x.d).length, night = bed(k), cur = b.find(x => x.a <= now && x.z > now && !x.d && !x.x), next = b.find(x => x.a > now && !x.d && !x.x)
  if (ui.cheer) return ui.cheer
  if (k !== today()) return k in holidays() ? 'A holiday. Keep some of it just for you. 🎈' : k < today() ? done ? `You got ${done} ${done === 1 ? 'thing' : 'things'} done that day. Well done. 👏` : 'Every day is a fresh start. 🌱' : 'A little planning now makes that day lighter. 🗓️'
  if (now >= night || now < wake(k)) return 'Time to rest. Sleep well. 😴'
  if (day(k).low && now < night - 45) return 'A lighter day today. The essentials are enough. 🔋'
  if (b.length && done === b.length) return 'Everything is done. The rest of the day is yours. 🎉'
  if (night - now <= 45) return 'Almost bedtime. Let the rest wait for tomorrow. 🌙'
  if (cur && /\blunch\b/i.test(cur.t)) return 'Lunch. Step away from the screen for a while. 🍱'
  if (cur && JOB.test(cur.t)) return cur.z - now <= 60 && !b.some(x => x.a >= cur.z && JOB.test(x.t)) ? 'Last hour of work. Finish one thing well. 🏁' : hourly(['One thing at a time. You are doing great. ✨', 'Steady and calm wins the work day. ☕', 'You have got this, one task at a time. 💪'])
  if (!cur) { // free time: is something waiting that would fit?
    const free = (next?.a ?? night) - now, fit = later().find(i => i.m <= free)
    if (fit && free >= 10) return `You have ${span(free)} free. "${fit.t}" would fit. 💡`
  }
  if (k in holidays()) return 'No work today. Enjoy your holiday. 🏖️'
  return now < 720 ? hourly(['Good morning. Start small and keep going. ☀️', 'A new day. Begin with what matters most. 🎯']) : hourly(['This time is yours. Enjoy it. 🎧', 'A little progress still counts. 🌱', 'You showed up today. That matters. 💛'])
}
/** The character does what you are doing now, and reacts to what just happened. */
function pose(k: string, b: Block[], now: number): Pose {
  if (ui.cheer) return ui.face
  if (k !== today()) return k in holidays() || k in leaves() ? 'holiday' : k > today() ? 'plan' : good(b) ? 'trophy' : b.some(o => o.d) ? 'ok' : 'calmface'
  if (now >= bed(k) || now < wake(k)) return 'bed'
  if (b.length && b.every(o => o.d)) return 'party'
  const cur = b.find(o => o.a <= now && o.z > now && !o.d && !o.x)
  return cur ? poseFor(cur.t) : k in holidays() || k in leaves() ? 'holiday' : now < 720 ? 'hi' : 'music'
}
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']
function Headline({ k, b, now }: { k: string; b: Block[]; now: number }) {
  const t = today(), n = k === t ? b.filter(o => !o.d && !o.x && o.z > now).length : k < t ? b.filter(o => o.d).length : b.length, things = `${COUNT[n] ?? n} ${n === 1 ? 'thing' : 'things'}`
  const [a, z] = !b.length ? ['Nothing planned', 'for this day.'] : k < t ? [things, 'done that day.'] : k > t ? [things, 'waiting for you.'] : n ? [`${things} left`, 'before bed.'] : ['That is the day.', 'Sleep well.']
  return <div className="lede"><h1>{a} <em>{z}</em></h1></div>
}

/** Asks about whatever is over and has no mark yet, newest first. */
function CheckIn({ k, b }: { k: string; b: Block[] }) {
  const open = b.filter(o => !o.d && !o.x && ended(k, o)), o = open[open.length - 1]
  if (!o) return null
  return <section className="strip"><Me p="smirk" className="face" /><p><b>Did you do this? {o.t}</b><span className="soft">{clock(o.a)} to {clock(o.z)}{open.length > 1 ? `, and ${open.length - 1} more to check` : ''}</span></p>
    <div className="row"><button className="main" onClick={() => tick(k, o.id, true)}><Sym n="done" />Did it</button><button className="quiet" onClick={() => miss(k, o, true)}><Sym n="miss" />Missed it</button>
      {open.length > 1 && <button className="quiet" onClick={() => change(() => setDay(k, blocks(k).map(x => open.some(y => y.id === x.id) ? { ...x, d: true } : x)), `${open.length} marked as done.`)}>Did all {open.length}</button>}</div></section>
}

function Late() {
  const [open, setOpen] = useState(false), k = today()
  const go = (by: number) => {
    setOpen(false); const lim = Math.min(1440, bed(k)), r = runLate(blocks(k), nowMin(), by, lim), mine = r.dropped.filter(x => x.n || isRep(x.id))
    change(() => { setDay(k, r.b); if (mine.length) setLater([...later(), ...mine.map(x => ({ id: uid(), taskId: x.taskId ?? (x.n ? x.id : `${k}:${x.id}`), t: x.t, m: x.z - x.a }))]) },
      `Day moved by ${span(by)}.${r.shorter.length ? ` ${r.shorter.join(', ')} got shorter.` : ''}${r.dropped.length ? ` No room today for ${r.dropped.map(x => x.t).join(', ')}.` : ''}`)
    cheer('It happens. The day is rearranged and your sleep is untouched. 👌')
  }
  const now = open ? catchUp(blocks(k), nowMin(), Math.min(1440, bed(k))) : null
  const from = () => { if (!now) return; setOpen(false); change(() => lay(now), `${now.first.t} starts now. ${inWords({ ...now, moved: [] })}`.trim()); cheer('Back on track. Your sleep is untouched. 👌') }
  return open ? <div className="row" role="group" aria-label="How late are you running?">{now ? <><button className="main" onClick={from}><Sym n="play" />Start {now.first.t} now</button><span className="soft">or move the day by</span></> : <span className="soft">How late?</span>}{[15, 30, 60].map(m => <button key={m} className="quiet" onClick={() => go(m)}>{span(m)}</button>)}<button className="quiet" onClick={() => setOpen(false)}>Cancel</button></div>
    : <button className="quiet" onClick={() => setOpen(true)}><Sym n="late" />I’m running late</button>
}

/* ---------- morning, breaks and evening ---------- */
/** One 1 L bottle for each litre of the day's goal. */
function Water({ k }: { k: string }) {
  const [splash, setSplash] = useState(-1)
  const l = litres(day(k)), goal = prefs().bottles ?? 5
  const tap = (i: number) => { setSplash(i); const n = sip(l, i); patchDay(k, { litres: n }); if (n >= goal && l < goal) cheer(`${goal} L of water. That is your goal for today. 💧`, 'water') }
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="water" size={24} />Water</h2><span className="soft">{l} of {goal} L</span></div>
    <div className="bottles">{Array.from({ length: goal }, (_, i) => { const f = level(l, i), y = 148 - f * 104
      return <button key={i} aria-label={`Bottle ${i + 1}, 1 litre, ${Math.round(f * 100)}% drunk`} onClick={() => tap(i)}>{splash === i && <i key={l} aria-hidden="true" className="droplets" />}<svg viewBox="0 0 80 156" aria-hidden="true">
        <defs><clipPath id={`bt${i}`}><path d={BOTTLE} /></clipPath></defs><path d={BOTTLE} className="empty" />
        <g clipPath={`url(#bt${i})`}><g className="fluid" style={{ transform: `translateY(${y}px)` }}><path d="M-20 4q12-8 25 0t25 0 25 0 25 0 25 0V170H-20z" /></g></g>
        <path d={BOTTLE} className="edge" /><path d="M54 70h10M58 96h6M54 122h10" className="edge thin" /><rect x="25" y="4" width="30" height="15" rx="4" className="cap" /></svg><span>1 L</span></button> })}</div>
    <p className="soft">Tap for half a bottle, tap again when it is finished.</p></section>
}
function HabitsToday({ k }: { k: string }) {
  const due = habits().filter(h => habitDue(h, k))
  if (!due.length || k > today()) return null
  return <section className="panel"><div className="head"><h2 className="with"><Sym n="habits" size={24} />Habits</h2><span className="soft">{due.filter(h => habitDone(h.id, k)).length} of {due.length}</span></div>
    <div className="row gapt">{due.map(h => <button key={h.id} className="quiet" aria-pressed={habitDone(h.id, k)} onClick={() => { if (!habitDone(h.id, k)) cheer(`${h.t}, done. Keep the streak going. 🔥`, 'plant'); tickHabit(h.id, k) }}>{emoji(h.t)} {h.t}</button>)}</div></section>
}
const BOTTLE = 'M30 19h20v10c0 8 18 12 18 28v82a11 11 0 0 1-11 11H23a11 11 0 0 1-11-11V57c0-16 18-20 18-28z'
const BREAKS = [['Water break', 'A few sips and back to it.'], ['Stretch time', 'Stand up, roll your shoulders, touch the ceiling.'], ['Rest your eyes', 'Look at something far away for 20 seconds.'], ['Short walk', 'Two minutes on your feet clears the head.']]
function breakNumber(b: Block[], now: number) {
  const jobs = b.filter(x => JOB.test(x.t)), nudge = prefs().nudge
  return nudge && jobs.some(x => x.a <= now && x.z > now) ? Math.floor((now - jobs[0].a) / nudge) : 0
}
function BreakNotice({ k, n }: { k: string; n: number }) {
  const id = `${k}-${n}`, key = 'break:'+k+':'+n
  if (!n || ui.ack === id || (prefs().noticeMuted?.[key] ?? 0) > Date.now()) return null
  return <section className="card"><h2 className="with"><Sym n="bell" size={24} />{BREAKS[n % 4][0]}</h2><p>{BREAKS[n % 4][1]}</p><div className="row gapt"><button className="main" onClick={() => { setUI({ ack: id }); if (n % 4 === 0) { const l = litres(day(k)); patchDay(k, { litres: Math.max(l, Math.min(prefs().bottles ?? 5, l + .25)) }) } cheer('Good. Short breaks keep you sharp. ⚡') }}><Sym n="done" />Did it</button><button className="quiet" onClick={() => setUI({ ack: id })}>Skip</button></div></section>
}
function Moments({ k, b, now }: { k: string; b: Block[]; now: number }) {
  const d = day(k), [big, setBig] = useState(''), night = bed(k), p = prefs()
  const n = breakNumber(b, now), left = b.filter(x => x.n && !x.d && x.z <= now)
  return <>
    {d.big ? <section className="card"><label className="check"><input type="checkbox" checked={!!d.bigD} onChange={e => { patchDay(k, { bigD: e.target.checked }); if (e.target.checked) cheer('Your main thing is done. Everything else is a bonus. 🏆', 'trophy') }} /><span><span className="soft">Most important today</span><b>{d.big}</b></span></label></section>
      : !d.seen && now < night - 120 && <section className="card"><form onSubmit={e => { e.preventDefault(); if (big.trim()) { patchDay(k, { big: big.trim() }); cheer('Good choice. Give it your best hour. 🎯') } }}>
        <h2 className="with"><Sym n="target" size={24} /><label htmlFor="big">What matters most today?</label></h2><input id="big" value={big} maxLength={80} onChange={e => setBig(e.target.value)} placeholder="If only this gets done, today was good" />
        <div className="row gapt"><button className="main"><Sym n="target" />Set it</button><button type="button" className="quiet" onClick={() => patchDay(k, { seen: true })}>Not today</button></div></form></section>}
    <BreakNotice k={k} n={n} />
    {now >= night - 120 && now < night && <section className="card"><h2 className="with"><Sym n="mood" size={24} />How was today?</h2>
      <div className="moods" role="group" aria-label="How was today?">{FACES.map(([f, m], i) => <button key={m} aria-pressed={d.mood === i + 1} onClick={() => { patchDay(k, { mood: i + 1 }); cheer(i ? 'Noted. Rest well. 🌙' : 'Tough days pass. Tomorrow is a clean start. 💛', i ? f : 'love') }}><MoodSky mood={i + 1} /><Me p={f} />{m}</button>)}</div>
      <label className="gapt" style={{ display: 'block' }}>One good thing from today<input id="note" maxLength={140} value={d.note ?? ''} onChange={e => patchDay(k, { note: e.target.value })} /></label>
      {left.length > 0 && <button className="quiet gapt" onClick={() => change(() => { setDay(k, blocks(k).filter(x => !left.some(l => l.id === x.id))); setLater([...later(), ...left.map(x => ({ id: uid(), taskId: x.taskId ?? (x.n ? x.id : `${k}:${x.id}`), t: x.t, m: x.z - x.a }))]) }, 'Moved to your waiting list.')}>Save {left.length} unfinished for another day</button>}</section>}
    {!p.privateMoney && now >= night - 120 && now < night && <EveningSpend k={k} />}
  </>
}
