'use client'
import { useState } from 'react'
import { add, date, fmt, key, today } from '@/lib/time'
import { blocks, day, habits, holidays, isOff, leaves, patchDay, prefs, setPrefs, stored } from '@/lib/store'
import { month, spends, bills, settled } from '@/lib/money'
import { buys } from '@/lib/buy'
import { FACES, poseFor, type Pose } from '@/lib/me'
import { words } from '@/lib/sky'
import { monday } from '@/lib/report'
import { goalsOf } from '@/lib/week'
import { Landscape } from './Landscape'
import { LevelCard } from './Levels'
import { Me } from './Me'
import { Standing } from './Walker'
import { Pig } from './Piggy'
import { piggy } from '@/lib/piggy'
import { shelf } from '@/lib/shelf'
import { holdings } from '@/lib/invest'
import { RoomCat } from './Cat'
import { TreePic } from './Tree'
import { Art } from './Art'

export function Room() {
  const { roomHidden = [], wall = 'Sea glass' } = prefs()
  const [activity, setActivity] = useState<Pose>('coffee')
  const keys = stored().filter(k => k <= today()).sort()
  const history = keys.map(day)
  const checked = new Set(history.flatMap(d => d.h ?? []))
  const done = [
    ...history.flatMap(d => [...(d.b ?? []).filter(o => o.d), ...(d.did ?? [])]),
    ...habits().filter(h => checked.has(h.id))
  ]
  const focus = keys.filter(k => day(k).focus?.length)
  const streak = focus.some((k,i) => focus[i + 1] === add(k, 1))
  const spendingMonths = new Set([
    ...spends().map(s => s.k.slice(0,7)),
    ...bills().flatMap(b => settled(b).map(payment => payment.d.slice(0,7))),
    ...buys().flatMap(item => item.d ? [item.d.slice(0,7)] : [])
  ])
  const savings = [...spendingMonths].some(m => {
    if (m >= today().slice(0, 7)) return false
    const { spent, budget } = month(m)
    return spent > 0 && spent < budget
  })
  const goal = keys.some(k => goalsOf(monday(k)).some(g => day(k).b?.some(b => b.id === g.b && b.d)))
  const seasonOf = (k: string) => Math.floor((date(k).getMonth() + 1) % 12 / 3)
  const pig = piggy(), cooling = shelf()
  const seasons = ['Snow globe','Blossom','Sunshine','Maple']
  const collection = new Set(keys.filter(recorded).map(seasonOf))
  const season = seasonOf(today())
  collection.add(season)
  const print = prefs().print ?? season
  const displayed = collection.has(print) ? print : season
  const items: [string,string,boolean,string][] = [
    ['Books','read',done.some(o => /read|book/i.test(o.t)), 'Finish a reading session'],
    ['Weights','gym',done.some(o => /gym|workout|fitness|run\b/i.test(o.t)), 'Finish a workout'],
    ['Armchair','relax',savings,'Finish a budgeted month with spending below budget'],
    ['Quilt','sleep',history.filter(d => d.slept && d.slept[1] - d.slept[0] >= 480).length >= 3,'Log three nights of eight hours'],
    ['Monitor','work',streak,'Focus two days in a row'],
    ['Fern','plant',goal,'Complete a weekly goal'],
    [seasons[displayed], 'holiday', true, 'Seasonal print']
  ]
  const visible = (name: string) => items.some(([n,,ok]) => n === name && ok && !roomHidden.includes(name))
  return <div className="stack">
    <div className="room" data-wall={wall} aria-label="Your room">
      <div className="window"><Landscape t={new Date().getHours() * 60} scene={prefs().scene} /></div>
      <div className="rug" />
      <div className="desk">{visible('Monitor') && <i />}</div>
      {pig.on && <div className="roompig"><Pig part={pig.goal ? pig.part : .3} /></div>}
      <div className="cot" data-quilt={visible('Quilt')} />
      <button className="room-buddy" aria-label="Change your character’s pose" onClick={() => {
        const poses: Pose[] = ['coffee', 'hi', 'game', 'music', 'adore', 'sleepy']
        setActivity(poses[(poses.indexOf(activity) + 1) % poses.length])
      }}><Standing key={activity} p={activity} /></button>
      <RoomCat />
      {holdings().length > 0 && <div className="roomtree"><TreePic /></div>}
      {cooling.length > 0 && <div className="coolshelf" aria-label={`Cooling off: ${cooling.map(x => x.t).join(', ')}`}>{cooling.slice(0, 3).map(x => <span key={x.id}>📦</span>)}</div>}
      {visible('Books') && <div className="shelf" />}
      {visible('Weights') && <div className="weights" />}
      {visible('Armchair') && <div className="chair" />}
      {visible('Fern') && <div className="fern">🪴</div>}
      {visible(seasons[displayed]) && <div className="framed">{['❄','🌸','☀','🍁'][displayed]}</div>}
    </div>
    <div className="row">{['Sea glass','Apricot','Lavender'].map(color =>
      <button key={color} className="quiet" aria-pressed={wall === color} onClick={() => setPrefs({ wall: color })}>{color}</button>)}</div>
    <h2>Seasonal prints</h2>
    <div className="row">{seasons.map((name, i) => <button className="quiet" key={name}
      disabled={!collection.has(i)} aria-pressed={displayed === i && visible(name)}
      onClick={() => setPrefs({ print:i, roomHidden:roomHidden.filter(n => n !== name) })}>{name}</button>)}</div>
    <h2>Decorations</h2>
    <div className="furnish">{items.map(([name, art, earned, condition]) =>
      <button key={name} disabled={!earned} aria-pressed={visible(name)} onClick={() => {
        setActivity(visible(name) ? 'wink' : art === 'holiday' ? 'holiday' : poseFor(art))
        setPrefs({ roomHidden: visible(name) ? [...roomHidden, name] : roomHidden.filter(n => n !== name) })
      }}>
        <Art t={art} /><span><b>{name}</b><small>{earned ? visible(name) ? 'On display' : 'Display' : condition}</small></span>
      </button>)}</div>
    <LevelCard />
  </div>
}

function recorded(k: string) {
  const d = day(k)
  return d.memory || d.note || d.mood || d.slept || d.b?.some(o => o.d || o.x) || d.h?.length ||
    d.focus?.length || d.did?.length || d.litres || d.water || d.tidy || d.bigD || d.tpl?.rest
}

function star(k: string) {
  if (k in holidays() || k in leaves()) return '#ffaba1'
  if (day(k).focus?.length) return '#c5acff'
  return isOff(k) ? '#8aebd5' : '#ffda7a'
}

function Constellation({ days, select }: { days: string[]; select: (k: string) => void }) {
  const offset = days.length ? (date(days[0].slice(0, 8) + '01').getDay() + 6) % 7 : 0
  const dots = days.map(k => {
    const n = offset + date(k).getDate() - 1
    return { k, x: 9 + n % 7 * 13.5, y: 9 + Math.floor(n / 7) * 16.4 + Math.sin(n * 2.5) * 2 }
  })
  return <div className="constellation">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {dots.slice(1).map(({ k, x, y }, i) => monday(k) === monday(dots[i].k) &&
        <line key={k} x1={dots[i].x} y1={dots[i].y} x2={x} y2={y} stroke="#c6e2ff80" strokeWidth=".4" />)}
    </svg>
    {dots.map(({ k, x, y }) => <button key={k} aria-label={k} title={k} onClick={() => select(k)}
      style={{ left: x + '%', top: y + '%', color: star(k) }}>✦<small>{date(k).getDate()}</small></button>)}
    {!days.length && <div className="quiet-sky"><Me p="sleepy" /><p>No stars this month yet.</p></div>}
  </div>
}

export function Album({ initial, visit }: { initial: string; visit: (k: string) => void }) {
  const [k, select] = useState(initial > today() ? today() : initial)
  const d = day(k)
  const year = date(k).getFullYear()
  const monthIndex = date(k).getMonth()
  const history = stored().filter(x => x <= today() && recorded(x)).sort()
  const days = history.filter(x => x.startsWith(year + '-'))
  const done = [
    ...blocks(k).filter(o => o.d).map(o => ({ id: 'block-' + o.id, t: o.t })),
    ...(d.did ?? []).map(o => ({ id: 'extra-' + o.id, t: o.t }))
  ]
  const face = d.mood ? FACES[d.mood - 1] : undefined
  const openStar = (dayKey: string) => {
    select(dayKey)
    document.querySelector('.drawer')?.scrollTo({ top: 0 })
  }
  const turn = (n: number) => {
    const first = key(new Date(year, n, 1))
    const monthDays = history.filter(x => x.startsWith(first.slice(0, 7)))
    openStar(monthDays.at(-1) ?? first)
  }
  return <div className="stack">
    <div className="head"><button className="quiet" onClick={() => turn(monthIndex - 1)}>‹ Month</button>
      <h2>{fmt(k, { month: 'long', year: 'numeric' })}</h2>
      <button className="quiet" disabled={k.slice(0,7) === today().slice(0,7)} onClick={() => turn(monthIndex + 1)}>Month ›</button></div>
    <article className="postcard" key={k}>
      <Landscape scene={prefs().scene} t={d.focus?.length ? 1100 : 550}>
        <Standing p={face?.[0] ?? (done.length ? poseFor(done[done.length - 1].t) : isOff(k) ? 'holiday' : 'hi')} />
        <strong>{fmt(k, { weekday: 'long', day: 'numeric', month: 'short' })}</strong>
        <p>{face?.[1]} {d.weatherCode != null && words(d.weatherCode).join(' ')}</p>
      </Landscape>
      <div className="souvenirs">{done.map(o => <span key={o.id}><Art t={o.t} />{o.t}</span>)}</div>
      {d.note && <p>{d.note}</p>}
      <label>One thing to remember
        <textarea rows={2} maxLength={300} value={d.memory ?? ''} onChange={e => patchDay(k, { memory: e.target.value })} />
      </label>
    </article>
    <div className="head"><button className="quiet" onClick={() => select(add(k,-1))}>‹ Day</button>
      <button className="main" onClick={() => visit(k)}>Open this day</button>
      <button className="quiet" disabled={k >= today()} onClick={() => select(add(k,1))}>Day ›</button></div>
    <div className="star-heading">
      <span className="stargazer" aria-hidden="true"><Me p="adore" /><i>★</i></span>
      <h2>{year} · {days.length} {days.length === 1 ? 'star' : 'stars'}</h2>
    </div>
    <div className="months-sky">{Array.from({ length: 12 }, (_, n) => {
      const first = key(new Date(year,n,1))
      const stars = days.filter(x => date(x).getMonth() === n)
      return <button key={n} disabled={first > today()} aria-pressed={monthIndex === n} onClick={() => turn(n)}>
        {fmt(first,{ month: 'short' })}<span>{stars.map(x => <i key={x} style={{background: star(x)}} />)}</span>
      </button>
    })}</div>
    <Constellation days={days.filter(x => date(x).getMonth() === monthIndex)} select={openStar} />
    <p className="small soft">Gold for workdays, mint for days off, violet for focus and coral for holidays. Tap a star to open its postcard.</p>
  </div>
}
