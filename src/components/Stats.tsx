'use client'
import { useEffect, useState } from 'react'
import { add, fmt, span, today } from '@/lib/time'
import { blocks, habits, plan, prefs, setPrefs } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { cat, CATS, good, type Cat } from '@/lib/engine'
import { goodDays, moods, ring } from '@/lib/glance'
import { level } from '@/lib/levels'
import { ChartClimb } from './PlannerScenes'
import { Hero } from './Me'
import { Art } from './Art'
import { streak } from '@/lib/streak'
import { Landscape, SCENES } from './Landscape'
import { Reports } from './Report'
import { PatternCard } from './Patterns'
import { HonestCard } from './Honest'
import { BadgeCard } from './Badges'
import { BossList } from './Boss'
import { LevelCard } from './Levels'
import { Months } from './Month'
import { StoryCard } from './Story'
import { Versus, Year } from './Year'
import { WorkCard } from './WorkLife'
import { DayRing, MoodNotes, MoodSkyCard, Pointer, WeekStory, type StatTab } from './StatsViews'
import { Fold } from './Fold'
import { useTabSwipe, useTabs } from './hooks'
import { Sym } from './Sym'

/** A picture for each kind of activity. */
const PIC: Record<Cat, string> = { work: 'Work', travel: 'Commute', food: 'Dinner', health: 'Workout', chill: 'TV', home: 'Laundry', other: 'Task' }
const TABS = [['now', 'Now', 'stats'], ['time', 'Time', 'clock'], ['feel', 'Feelings', 'mood'], ['views', 'Rewards', 'trophy'], ['back', 'Look back', 'calendar']] as const
const FEEL = ['Rough', 'Okay', 'Good', 'Great']
export function Stats() {
  useStore()
  const [n, setN] = useState(7), [tab, setTab] = useState<StatTab>('now'), [rep, setRep] = useState<'week' | 'month' | 'year'>('week'), t = today(), days = Array.from({ length: n }, (_, i) => add(t, i - n + 1)), from = plan()!.from
  useTabs(tab)
  const go = (x: StatTab) => { setTab(x); scrollTo({ top: 0 }) }, swipe = useTabSwipe(TABS.map(x => x[0]), tab, go)
  useEffect(() => { if (new URLSearchParams(location.search).get('see') !== 'work') return; setTab('time'); const f = setTimeout(() => document.getElementById('work')?.scrollIntoView({ block: 'start' }), 350); return () => clearTimeout(f) }, [])
  const rows = days.map(k => { const b = blocks(k), d = b.filter(x => x.d); const x = b.filter(o => o.x).length; return { k, b, d, x, lost: b.length ? Math.round(x / b.length * 100) : 0, pct: b.length ? Math.round(d.length / b.length * 100) : 0, on: k >= from } })
  const climb = rows.findLastIndex((r, i) => i > 0 && rows[i - 1].on && rows[i - 1].b.length > 0 && r.pct > rows[i - 1].pct)
  let run = good(blocks(t)) ? 1 : 0; for (let k = add(t, -1); good(blocks(k)); k = add(k, -1)) run++
  const by = new Map<Cat, number>(); rows.forEach(r => r.d.forEach(x => by.set(cat(x.t), (by.get(cat(x.t)) ?? 0) + x.z - x.a)))
  const cats = [...by].sort((a, b) => b[1] - a[1]), top = cats[0]?.[1] ?? 1, total = goodDays(), wear = prefs().scene
  const best = habits().map(h => [h, streak(h)] as const).sort((a, b) => b[1] - a[1])[0]
  const lost = rows.reduce((s, r) => s + r.x, 0), ticked = rows.reduce((s, r) => s + r.d.length, 0)
  const marked = lost + ticked, share = marked ? Math.round(ticked / marked * 100) : 0, busy = rows.filter(r => r.d.length).length
  const avg = tab === 'time' ? ring(n) : null, mood = tab === 'feel' ? moods(n) : null, lv = level(), far = n === 7 ? 'this week' : 'in 30 days', free = avg?.cats.find(x => x.c === 'chill')?.m ?? 0
  const [big, small, line]: [string, string, string] = tab === 'time' ? avg ? [span(free), 'for yourself.', 'That is your me time on an average day.'] : ['Your hours,', 'in one ring.', 'See what a day of yours is made of.']
    : tab === 'feel' ? mood!.avg ? [`Mostly ${FEEL[Math.round(mood!.avg) - 1].toLowerCase()}`, `${far}.`, 'How your days felt, and what goes with the good ones.'] : ['How are you', 'really?', 'Note how a day felt and it shows up here.']
    : tab === 'views' ? [`Level ${lv.n},`, `${lv.name}.`, 'What you earned, and what comes next.'] : tab === 'back' ? ['Your days,', 'looking back.', 'The short story first, then every number.']
    : [...(run > 1 ? [`${run} good days`, 'in a row.'] : ticked ? [`${ticked} ${ticked === 1 ? 'thing' : 'things'} done`, `${far}.`] : ['Your record', 'starts today.']), 'A good day means at least 60% of your list is done.'] as [string, string, string]
  const range = <div className="row lens which" role="group" aria-label="How far back">{[7, 30].map(x => <button key={x} aria-pressed={n === x} onClick={() => setN(x)}>{x} days</button>)}</div>
  const pose = tab === 'views' ? 'holiday' : tab === 'feel' ? 'love' : tab === 'time' ? 'coffee' : tab === 'back' ? 'study' : !marked ? 'wink' : share >= 60 ? 'trophy' : 'gym'
  const say = tab === 'views' ? 'Every level gets me something new to wear.' : tab === 'feel' ? 'I have been watching. In a nice way.' : tab === 'time' ? 'Everyone gets 24. Let us see yours.' : tab === 'back' ? 'I wrote it all down for you.' : !marked ? 'Mark a few things and I will do the maths.' : share >= 60 ? `You kept ${share}% of your plans. That is yours.` : 'Tough stretch. We train, we come back.'
  return <div className="w page statpage" {...swipe}><Hero p={pose} say={say}><h1>{big} <em>{small}</em></h1>
    <p className="soft">{line}</p>
    <div className="tabs" role="group" aria-label="Choose what to see">{TABS.map(([id, name, sym]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}><Sym n={sym} />{name}</button>)}</div></Hero>
    {tab === 'now' && <><Pointer go={go} />
      <div className="tiles"><div><b>{ticked}</b>things done</div><div><b>{share}%</b>of what you marked</div><div><b>{lost}</b>missed</div><div><b>{best?.[1] ?? 0}</b>{best ? `${best[0].t} in a row` : 'habits yet'}</div></div>
      <section className="panel"><div className="head"><h2>Day by day</h2><div className="ampm" role="group" aria-label="How far back">{[7, 30].map(x => <button key={x} aria-pressed={n === x} onClick={() => setN(x)}>{x} days</button>)}</div></div>
        <div className={`bars ${n > 7 ? 'many' : ''}`} role="img" aria-label={rows.map(r => `${fmt(r.k, { weekday: 'short', day: 'numeric' })}: ${r.pct}% done, ${r.lost}% missed`).join(', ')}>{rows.map((r, i) => <div key={r.k} title={`${fmt(r.k, { weekday: 'long', day: 'numeric', month: 'short' })}: ${r.pct}%`}><span>{r.pct > 0 && n === 7 ? `${r.pct}%` : ''}</span>{r.lost > 0 && <i className="miss" style={{ height: `${r.lost * .72}%` }} />}<i className={good(r.b) ? 'good' : ''} style={{ height: `${Math.max(r.on ? 2 : 0, r.pct) * .72}%` }}>{i === climb && <ChartClimb key={n + ':' + r.pct} />}</i><small className="soft">{n === 7 ? fmt(r.k, { weekday: 'short' }) : i % 5 === 4 ? fmt(r.k, { day: 'numeric' }) : ''}</small></div>)}</div>
        <div className="legend soft"><span><i className="a" />Good day</span><span><i className="b" />Below 60%</span><span><i className="c" />Missed</span></div></section>
      <Versus /></>}
    {tab === 'time' && <>{range}<div className="cols even"><DayRing n={n} /><section className="panel"><h2 className="with"><Sym n="stats" size={24} />What you ticked, {far}</h2>{cats.length ? <ul className="spent">{cats.map(([c, m]) => <li key={c}><Art t={PIC[c]} /><div><span><b>{CATS[c][0]}</b>{span(m)}</span><i style={{ width: `${m / top * 100}%`, background: CATS[c][1] }} /></div></li>)}</ul> : <p className="soft gapt">Tick things on Today and they will add up here.</p>}</section></div><WorkCard /><Fold always n="timer" t="Honest time" line="Planned next to real"><HonestCard /></Fold></>}
    {tab === 'feel' && <>{range}<MoodSkyCard n={n} /><MoodNotes n={n} /><PatternCard /></>}
    {tab === 'back' && <><WeekStory /><div className="row lens which" role="group" aria-label="Which report">{([['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Whole year']] as const).map(([id, x]) => <button key={id} aria-pressed={rep === id} onClick={() => setRep(id)}>{x}</button>)}</div>{rep === 'week' ? <Reports /> : rep === 'month' ? <Months /> : <><StoryCard /><Year /></>}</>}
    {tab === 'views' && <><LevelCard /><BadgeCard /><Fold always n="hills" t="Views for your Today page" line={`${SCENES.filter(o => total >= o.need).length} of ${SCENES.length}`}><section className="panel"><h2>Views for your Today page</h2><p className="soft">Good days unlock new ones. You have {total} so far{busy ? '' : ', and today can be the first'}.</p>
      <div className="ward">{SCENES.map(o => { const ok = total >= o.need; return <button key={o.id} disabled={!ok} aria-pressed={wear === o.id} onClick={() => setPrefs({ scene: o.id })}><Landscape t={600} scene={o.id} /><b>{o.name}</b><span className="soft">{ok ? wear === o.id ? 'In use' : 'Use this' : `${Math.min(total, o.need)} of ${o.need} good ${o.need === 1 ? 'day' : 'days'}`}</span></button> })}</div></section></Fold><Fold always n="race" t="Weekly bosses" line="Monsters you beat"><BossList /></Fold></>}
  </div>
}
