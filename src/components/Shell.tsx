'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { clock, nowMin, span, today } from '@/lib/time'
import { edition, blocks, plan, roll, setUI, ui, undo, useStore } from '@/lib/store'
import { JOB } from '@/lib/engine'
import { begin, endRun, extend, finish, timer, useTick } from './hooks'
import { Welcome } from './Welcome'
import { Focus } from './Focus'
import { AccountWindows } from './Account'
import { cloud, start } from '@/lib/cloud'
import { award } from '@/lib/badges'
import { wakeBoss } from '@/lib/boss'
import { levelUp } from '@/lib/levels'
import { LevelUp } from './Levels'
import { PlanWeek } from './PlanWeek'
import { Guard } from './Guard'
import { Instead } from './Instead'
import { poseFor } from '@/lib/me'
import { Me } from './Me'
import { Sym, type SymName } from './Sym'

const PAGES: [string, string, SymName][] = [['/', 'Today', 'today'], ['/tasks', 'Tasks', 'list'], ['/calendar', 'Calendar', 'calendar'], ['/habits', 'Habits', 'habits'], ['/money', 'Money', 'money'], ['/stats', 'Stats', 'stats']]

export function Shell({ children }: { children: React.ReactNode }) {
  // Everything is drawn from this browser's saved data and clock, so the server only sends the loading line.
  const [on, setOn] = useState(false)
  useEffect(() => { setOn(true); start(); if (process.env.NODE_ENV === 'production') navigator.serviceWorker?.register('/sw.js').catch(() => {}) }, [])
  if (!on) return <p className="opening"><Me p="hi" look="" />Opening your planner…</p>
  return <Ready>{children}</Ready>
}
function Ready({ children }: { children: React.ReactNode }) {
  useStore(); useTick(20e3)
  const path = usePathname(), t = today(), has = !!plan()
  const [seen, setSeen] = useState(t)
  useEffect(() => { if (has && cloud.ready) roll() }, [t, has, cloud.ready]) // first see what other devices did
  useEffect(() => { if (t !== seen) { if (ui.sel === seen) setUI({ sel: t }); setSeen(t) } }, [t, seen])
  const v = edition(); useEffect(() => { if (!has || !cloud.ready || cloud.choose) return; const id = setTimeout(() => { wakeBoss(); award() }, 800); return () => clearTimeout(id) }, [v, t, has, cloud.ready, cloud.choose])
  const router = useRouter()
  const toast = ui.toast && <div id="toast" role="status"><span>{ui.toast.m}</span>{ui.toast.ask && <button onClick={() => { setUI({ ask: ui.toast!.ask!, toast: null }); if (location.pathname !== '/') router.push('/') }}>Find a new time</button>}{ui.toast.undo && <button onClick={undo}>Undo</button>}</div>
  if (!has) return <><Welcome /><AccountWindows />{toast}</>
  return <>
    <nav className="top"><div className="w"><Link href="/settings" className="mine" aria-label="Settings" title="Settings and account" aria-current={path === '/settings' ? 'page' : undefined}><Me p="happy" className="brand" /><Sym n="settings" size={15} /></Link>{PAGES.map(([h, n, d]) => <Link key={h} href={h} aria-current={path === h ? 'page' : undefined} onClick={() => h === '/' && setUI({ sel: t })}><Sym n={d} size={22} solid={path === h} />{n}</Link>)}</div></nav>
    <main>{children}</main>
    <RunBar show={path === '/' && ui.sel === t} />
    {ui.focus && <Focus />}
    {cloud.choose || cloud.recover || cloud.open ? <AccountWindows /> : ui.focus ? null : levelUp() ? <LevelUp /> : <Guard />}
    {ui.week && <PlanWeek />}
    {ui.instead && <Instead key={ui.instead.k + ui.instead.id} />}
    {toast}
  </>
}
function RunBar({ show }: { show: boolean }) {
  useTick(1000)
  const r = ui.run, now = nowMin(), cur = blocks(today()).filter(x => x.a <= now && x.z > now).pop()
  const { left, over, face, pct } = timer(r)
  const title = r ? `${face} ${r.t}` : 'My day planner'
  useEffect(() => { document.title = title }, [title])
  if (ui.focus) return null
  if (r) return <Bar name={r.t} face={face} pct={pct} note={r.rest ? 'A short break.' : over ? 'Time is up! Finished, or a little more?' : left < r.m * 2e4 ? 'Last stretch. Finish strong.' : `Only ${span(r.m)} for this. You can do it.`}>
    <button className="main" onClick={finish}><Sym n="done" />Done</button>
    <button className="quiet" onClick={extend}><Sym n="add" />5 more min</button>
    <button className="quiet" onClick={() => setUI({ focus: true })}><Sym n="focus" />Focus</button>
    <button className="quiet" onClick={endRun}><Sym n="stop" />Stop</button></Bar>
  if (!show || !cur || cur.d || cur.x) return null
  return <Bar name={cur.t} face={span(cur.z - now)} pct={(now - cur.a) / (cur.z - cur.a) * 100} note={JOB.test(cur.t) ? `left until ${clock(cur.z)}. Steady does it.` : `is all you need. Finish by ${clock(cur.z)}.`}>
    <button className="main" onClick={() => begin(cur)}><Sym n="timer" />Start timer</button></Bar>
}
const Bar = ({ name, note, face, pct, children }: { name: string; note: string; face: string; pct: number; children: React.ReactNode }) =>
  <section id="run" aria-label="Right now"><i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} /><div className="w"><Me p={poseFor(name)} className="runner" /><p><b>{name}</b>{note}</p><strong>{face}</strong><div className="row">{children}</div></div></section>
