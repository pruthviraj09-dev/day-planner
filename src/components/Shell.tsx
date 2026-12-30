'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { clock, nowMin, span, today } from '@/lib/time'
import { edition, blocks, plan, roll, setUI, ui, undo, useStore } from '@/lib/store'
import { JOB } from '@/lib/engine'
import { begin, endRun, extend, finish, timer, useTick } from './hooks'
import { Capture } from './Capture'
import { Album, Room } from './Collection'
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
import { EarlyAsk } from './Early'
import { FixSheet } from './Fix'
import { ShiftAsk } from './Shift'
import { shift, tired } from '@/lib/late'
import { early } from '@/lib/early'
import { Instead } from './Instead'
import { Splurge } from './Splurge'
import { Thief } from './Thief'
import { Smash } from './Piggy'
import { piggy, settlePig } from '@/lib/piggy'
import { poseFor, type Pose } from '@/lib/me'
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
function rewind() {
  undo()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  document.querySelector('main')?.animate([
    { opacity: .72, translate: '.45rem 0' },
    { opacity: 1, translate: '0 0' }
  ], { duration: 220, easing: 'ease-out' })
}

/** Once a day he asks whether to break the full piggy bank. */
const pigFull = () => { const p = piggy(); return p.full && p.seen !== today() }
function Ready({ children }: { children: React.ReactNode }) {
  useStore(); useTick(20e3)
  const path = usePathname(), t = today(), has = !!plan()
  const minute = nowMin()
  const period = minute < 330 || minute >= 1170 ? 'night' : minute < 480 ? 'dawn' : minute >= 1020 ? 'dusk' : 'day'
  const [seen, setSeen] = useState(t)
  useEffect(() => { if (has && cloud.ready) roll() }, [t, has, cloud.ready]) // first see what other devices did
  useEffect(() => { if (t !== seen) { if (ui.sel === seen) setUI({ sel: t }); setSeen(t) } }, [t, seen])
  const v = edition(); useEffect(() => { if (!has || !cloud.ready || cloud.choose) return; const id = setTimeout(() => { wakeBoss(); award(); settlePig() }, 800); return () => clearTimeout(id) }, [v, t, has, cloud.ready, cloud.choose])
  const router = useRouter()
  const toast = ui.toast && <div id="toast" role="status"><span>{ui.toast.m}</span>{ui.toast.ask && <button onClick={() => { setUI({ ask: ui.toast!.ask!, toast: null }); if (location.pathname !== '/') router.push('/') }}>Find a new time</button>}{ui.toast.undo && <button onClick={rewind}>Undo</button>}</div>
  if (!has) return <><Welcome /><AccountWindows />{toast}</>
  return <>
    <Navigation path={path} />
    <main data-page={path} data-period={period}>{children}</main>
    <RunBar show={path === '/' && ui.sel === t} />
    {ui.focus && <Focus />}
    {ui.fix && !ui.focus && !ui.splurge && <FixSheet key={ui.fix.kind + ui.fix.id + ui.fix.m} {...ui.fix} />}
    {cloud.choose || cloud.recover || cloud.open ? <AccountWindows /> : ui.focus ? null : ui.splurge ? <Splurge key={ui.splurge.t + ui.splurge.p} {...ui.splurge} /> : ui.thief ? <Thief key={ui.thief.t + ui.thief.a} {...ui.thief} /> : ui.smash || pigFull() ? <Smash key="smash" /> : levelUp() ? <LevelUp /> : (shift() || tired()) && !ui.open && !ui.instead ? <ShiftAsk /> : early() && !ui.open && !ui.instead ? <EarlyAsk /> : <Guard />}
    {ui.week && <PlanWeek />}
    {ui.instead && <Instead key={ui.instead.k + ui.instead.id} />}
    {toast}
  </>
}
function RunBar({ show }: { show: boolean }) {
  useTick(1000)
  const r = ui.run, now = nowMin(), cur = blocks(today()).find(x => x.a <= now && x.z > now && !x.d && !x.x)
  const { left, over, face, pct } = timer(r)
  const title = r ? `${face} ${r.t}` : 'My day planner'
  useEffect(() => { document.title = title }, [title])
  if (ui.focus) return null
  if (r) return <Bar name={r.t} face={face} pct={pct} note={r.rest ? 'A short break.' : over ? 'Time is up! Finished, or a little more?' : left < r.m * 2e4 ? 'Last stretch. Finish strong.' : `Only ${span(r.m)} for this. You can do it.`}>
    <button className="main" onClick={finish}><Sym n="done" />Done</button>
    <button className="quiet" onClick={extend}><Sym n="add" />5 more min</button>
    <button className="quiet" onClick={() => setUI({ focus: true })}><Sym n="focus" />Focus</button>
    <button className="quiet" onClick={endRun}><Sym n="stop" />Stop</button></Bar>
  if (!show || !cur) return null
  return <Bar name={cur.t} face={span(cur.z - now)} pct={(now - cur.a) / (cur.z - cur.a) * 100} note={JOB.test(cur.t) ? `left until ${clock(cur.z)}. Steady does it.` : `is all you need. Finish by ${clock(cur.z)}.`}>
    <button className="main" onClick={() => begin(cur)}><Sym n="timer" />Start timer</button></Bar>
}
const Bar = ({ name, note, face, pct, children }: { name: string; note: string; face: string; pct: number; children: React.ReactNode }) =>
  <section id="run" aria-label="Right now"><i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} /><div className="w"><Me p={poseFor(name)} className="runner" /><p><b>{name}</b>{note}</p><strong>{face}</strong><div className="row">{children}</div></div></section>

function Navigation({ path }: { path: string }) {
  const [view, open] = useState('')
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => open('')
  useEffect(() => {
    if (view) {
      if (!dialog.current?.open) dialog.current?.showModal()
      dialog.current?.querySelector<HTMLInputElement>('.capture input')?.focus()
      dialog.current?.scrollTo(0, 0)
    }
  }, [view])
  useEffect(() => close(), [path])
  const portraits: Record<string, Pose> = {
    '/tasks': 'study', '/calendar': 'plan', '/habits': 'plant', '/money': 'money', '/stats': 'trophy'
  }
  const link = ([href, title, icon]: typeof PAGES[number], portrait = false) =>
    <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} onClick={() => {
      if (href === '/') setUI({ sel: today() })
      close()
    }}>{portrait ? <Me p={portraits[href]} /> : <Sym n={icon} size={21} solid={path === href} />}{title}</Link>
  const settings = <Link href="/settings" onClick={close}><Sym n="settings" />Settings</Link>
  return <>
    <nav className="top dock" aria-label="Planner"><div className="w">
      {link(PAGES[0])}
      <div className="desktop-links">{PAGES.slice(1).map(page => link(page))}{settings}</div>
      <button className="mobile-link" aria-pressed={['/calendar','/tasks'].includes(path)} onClick={() => open('Plan')}><Sym n="calendar" />Plan</button>
      <button className="capture-button" aria-label="Quick add" onClick={() => open('Quick add')}><Sym n="add" size={26} /></button>
      <button className="mobile-link" aria-pressed={['/habits','/money','/stats'].includes(path)} onClick={() => open('Life')}><Sym n="habits" />Life</button>
      <button className="my-space" aria-pressed={path === '/settings'} onClick={() => open('Me')}><Me p={view === 'Me' ? 'wink' : ui.cheer ? ui.face : 'happy'} />Me</button>
    </div></nav>
    {view && <dialog className="drawer" ref={dialog} aria-label={view} onCancel={close}
      onClick={e => { if (e.target === dialog.current) {
        const box = e.currentTarget.getBoundingClientRect()
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close()
      } }}>
      <div className="head">
        {['My room','Scrapbook'].includes(view) && <button className="quiet" onClick={() => open('Me')}>‹ Me</button>}
        <h2>{view}</h2><button className="quiet" onClick={close}>Close</button>
      </div>
      {view === 'Quick add' && <Capture view={path === '/' && ui.sel > today() ? ui.sel : today()} close={close} />}
      {view === 'My room' && <Room />}
      {view === 'Scrapbook' && <Album initial={path === '/' ? ui.sel : today()} visit={sel => {
        setUI({ sel, open: null, ask: null })
        close()
        if (path === '/') window.scrollTo(0, 0)
        else router.push('/')
      }} />}
      {view === 'Me' && <div className="drawer-links">
        <button onClick={() => open('My room')}><Me p="coffee" />My room</button>
        <button onClick={() => open('Scrapbook')}><Me p="read" />Scrapbook</button>
        <Link href="/settings" onClick={close}><Me p="fix" />Settings</Link>
      </div>}
      {view === 'Plan' && <div className="drawer-links">{PAGES.slice(1,3).map(page => link(page, true))}</div>}
      {view === 'Life' && <div className="drawer-links">{PAGES.slice(3).map(page => link(page, true))}</div>}
    </dialog>}
  </>
}
