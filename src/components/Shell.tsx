'use client'
import { CardParkour } from './CompanionActions'
import { PageCrossing, Photobomb, PlannerLoading } from './PlannerScenes'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { clock, fmt, nowMin, span, today } from '@/lib/time'
import { edition, prefs, blocks, day, later, patchDay, plan, repairLegacy, retryStorage, storageRecovery, storageReadProblem, replaceUnreadableStorage, roll, setLater, setUI, storageProblem, stored, ui, undo, redo, canRedo, canUndo, change } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { JOB } from '@/lib/engine'
import { begin, endRun, extend, finish, timer, useTick } from './hooks'
import { download } from '@/lib/backup'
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
import { TodayNotices, deferredNotices } from './Today'
import { UniversalSearch } from './UniversalSearch'
import { unsaved } from '@/lib/sync'
import { EarlyAsk } from './Early'
import { FixSheet } from './Fix'
import { NapReminder } from './SleepEnergy'
import { activeNap, isNap } from '@/lib/energy'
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
  // Everything is drawn from this browser's saved data and clock, so the server only sends the loading scene.
  const [on, setOn] = useState(false)
  useLayoutEffect(() => { applyAppearance() }, [])
  useEffect(() => { setOn(true); start(); if (process.env.NODE_ENV === 'production') navigator.serviceWorker?.register('/sw.js').catch(() => {}) }, [])
  if (!on) return <PlannerLoading opening />
  return <Ready>{children}</Ready>
}
function applyAppearance() {
  const p = prefs(), root = document.documentElement, theme = p.theme ?? 'system'
  root.dataset.theme = theme; root.dataset.density = p.density ?? 'comfortable'; root.dataset.motion = p.reduceMotion ? 'reduced' : 'system'
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = theme === 'amoled' ? '#000000' : theme === 'dark' ? '#17293a' : theme === 'light' ? '#fbf3e0' : meta.media.includes('dark') ? '#17293a' : '#fbf3e0'
  }
}
function measure(el: HTMLElement | null, variable: string) {
  const root = document.documentElement
  const update = () => root.style.setProperty(variable, (el?.getBoundingClientRect().height ?? 0) + 'px')
  update()
  const observer = el && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
  if (el) observer?.observe(el)
  return () => { observer?.disconnect(); root.style.removeProperty(variable) }
}
function rewind() {
  undo()
  if (prefs().reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches) return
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
  useLayoutEffect(() => {
    const root = document.documentElement.style
    function updateLight() {
      const angle = (nowMin() / 60 - 6) * Math.PI / 12
      const daylight = Math.max(0, Math.sin(angle))
      const x = Math.cos(angle) * (2 + 5 * Math.min(1, daylight * 4))
      const y = 2 + daylight * 2
      const shadow = (offset: number) => `drop-shadow(${offset.toFixed(2)}px ${y.toFixed(2)}px 3px rgb(29 20 49 / ${(0.16 + daylight * 0.11).toFixed(2)}))`
      root.setProperty('--pfp-shadow', shadow(x))
      root.setProperty('--pfp-mirrored', shadow(-x))
    }
    updateLight()
    document.addEventListener('visibilitychange', updateLight)
    window.addEventListener('pageshow', updateLight)
    return () => {
      document.removeEventListener('visibilitychange', updateLight)
      window.removeEventListener('pageshow', updateLight)
      root.removeProperty('--pfp-shadow')
      root.removeProperty('--pfp-mirrored')
    }
  }, [minute])
  const period = minute < 330 || minute >= 1170 ? 'night' : minute < 480 ? 'dawn' : minute >= 1020 ? 'dusk' : 'day'
  const [seen, setSeen] = useState(t)
  useEffect(() => { if (has && cloud.ready) roll() }, [t, has, cloud.ready]) // first see what other devices did
  useEffect(() => { if (t !== seen) { if (ui.sel === seen) setUI({ sel: t }); setSeen(t) } }, [t, seen])
  const v = edition(); useEffect(() => { if (!storageReadProblem()) start() }, [v]); useEffect(() => { if (cloud.ready && !cloud.choose) repairLegacy() }, [v, cloud.ready, cloud.choose]); useEffect(() => { if (!has || !cloud.ready || cloud.choose) return; const id = setTimeout(() => { wakeBoss(); award(); settlePig() }, 800); return () => clearTimeout(id) }, [v, t, has, cloud.ready, cloud.choose])
  const privateMoney = !!prefs().privateMoney
  useEffect(() => { if (privateMoney) setUI({ cheer: null, toast: null, fix: null, splurge: null, smash: null }) }, [privateMoney])
  const { theme, density, reduceMotion } = prefs()
  useLayoutEffect(applyAppearance, [theme, density, reduceMotion, path])
  const target = ui.searchAnchor
  useEffect(() => {
    if (!target || target.page !== path) return
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(target.id)
      if (el) {
        for (let parent = el.parentElement; parent; parent = parent.parentElement) if (parent instanceof HTMLDetailsElement) parent.open = true
        el.tabIndex = -1; el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' })
      }
      if (ui.searchAnchor === target) setUI({ searchAnchor: null })
    })
    return () => cancelAnimationFrame(frame)
  }, [target, path])
  const router = useRouter()
  useEffect(() => { const keys = (e: KeyboardEvent) => { if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || (e.target as HTMLElement | null)?.closest('input,textarea,[contenteditable]')) return; if (e.shiftKey ? canRedo() : canUndo()) { e.preventDefault(); if (e.shiftKey) redo(); else rewind() } }; addEventListener('keydown', keys); return () => removeEventListener('keydown', keys) }, [])
  const toast = ui.toast && <div id="toast" role="status"><span>{ui.toast.m}</span>{ui.toast.ask && <button onClick={() => { setUI({ ask: ui.toast!.ask!, toast: null }); if (location.pathname !== '/') router.push('/') }}>Find a new time</button>}{ui.toast.undo && canUndo() && <button onClick={rewind}>Undo</button>}{canRedo() && <button onClick={redo}>Redo</button>}</div>
  if (!has) return <><StorageWarning /><Welcome /><AccountWindows />{toast}</>
  return <>
    <Navigation path={path} />
    <PageCrossing path={path} />
    {!reduceMotion && <div key={path} className="companion-actions">
      <Photobomb /><CardParkour />
    </div>}
    <main id="main-content" tabIndex={-1} data-page={path} data-period={period}><StorageWarning /><ScheduleConflicts />{children}</main>
    <NapReminder />
    <RunBar show={path === '/' && ui.sel === t} />
    {ui.focus && <Focus />}
    {ui.fix && !prefs().privateMoney && !ui.focus && !ui.splurge && <FixSheet key={ui.fix.kind + ui.fix.id + ui.fix.m} {...ui.fix} />}
    {cloud.choose || cloud.recover || cloud.open ? <AccountWindows /> : ui.focus ? null : ui.splurge && !prefs().privateMoney ? <Splurge key={ui.splurge.t + ui.splurge.p} {...ui.splurge} /> : ui.thief ? <Thief key={ui.thief.t + ui.thief.a} {...ui.thief} /> : !prefs().privateMoney && (ui.smash || pigFull()) ? <Smash key="smash" /> : levelUp() ? <LevelUp /> : (shift() || tired()) && !ui.open && !ui.instead ? <ShiftAsk /> : early() && !ui.open && !ui.instead ? <EarlyAsk /> : null}
    {ui.week && <PlanWeek />}
    {ui.instead && <Instead key={ui.instead.k + ui.instead.id} />}
    {toast}
  </>
}
function StorageWarning() {
  if (!storageProblem()) return null
  const read = storageReadProblem()
  const recover = () => { const url = URL.createObjectURL(new Blob([JSON.stringify(storageRecovery(), null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'day-planner-storage-recovery.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000) }
  return <section className="w panel" role="alert"><h2>{read ? 'Device storage could not be read' : 'Device storage could not save your changes'}</h2><p>{read ? 'Original unreadable values have not been overwritten. Export them before replacing them with the planner currently visible.' : 'Keep this page open. Download a backup before closing or refreshing it.'}</p><div className="row gapt"><button className="main" onClick={() => download()}>Download current backup</button>{read ? <><button className="quiet" onClick={recover}>Export unreadable data</button><button className="quiet" onClick={() => { if (confirm('Replace unreadable browser storage with the currently visible planner? Download recovery data first.')) replaceUnreadableStorage() }}>Replace unreadable storage</button></> : <button className="quiet" onClick={retryStorage}>Retry saving</button>}</div></section>
}
function ScheduleConflicts() {
  const conflicts = stored().sort().flatMap(k => (day(k).conflicts ?? []).map(o => ({ k, o })))
  if (!conflicts.length) return null
  const resolve = (k: string, o: typeof conflicts[number]['o'], keep: boolean) => change(() => {
    if (keep) setLater([...later(), { id: `conflict:${k}:${o.id}`, taskId: o.taskId ?? (o.n ? o.id : `${k}:${o.id}`), t: o.t, m: o.z - o.a, from: k }])
    // Completed/missed records are retained in the document for historical recovery; review does not erase them.
    patchDay(k, { conflicts: (day(k).conflicts ?? []).filter(b => b.id !== o.id), ...(o.d || o.x ? { resolvedConflicts: [...(day(k).resolvedConflicts ?? []), o] } : {}) })
  }, keep ? 'Moved to your waiting list.' : 'Conflict reviewed.')
  return <section className="w panel" aria-label="Schedule conflicts"><h2>Schedule conflicts</h2><p className="soft">Two changes overlapped. The original activities are preserved here for you to review.</p><ul className="plain">{conflicts.map(({ k, o }) => <li key={k + ':' + o.id}><span><b>{o.t}</b> · {fmt(k, { month: 'short', day: 'numeric' })} · {clock(o.a)}–{clock(o.z)}{o.d ? ' · Done' : o.x ? ' · Missed' : ''}</span><div className="row">{!o.d && !o.x && <button className="main" onClick={() => resolve(k, o, true)}>Keep for later</button>}<button className="quiet" onClick={() => resolve(k, o, false)}>{o.d || o.x ? 'Acknowledge' : 'Discard'}</button></div></li>)}</ul></section>
}
function RunBar({ show }: { show: boolean }) {
  useTick(1000)
  const r = ui.run, now = nowMin(), cur = blocks(today()).find(x => x.a <= now && x.z > now && !x.d && !x.x && x.id !== day(today()).nap?.id)
  const { left, over, face, pct } = timer(r)
  const title = r ? `${face} ${r.t}` : 'My day planner'
  useEffect(() => { document.title = title }, [title])
  const visible = !ui.focus && (!!r || show && !!cur && !activeNap())
  useLayoutEffect(() => measure(document.getElementById('run'), '--run-height'), [visible])
  if (ui.focus) return null
  if (r) return <Bar name={r.t} face={face} pct={pct} note={r.rest ? 'A short break.' : over ? 'Time is up! Finished, or a little more?' : left < r.m * 2e4 ? 'Last stretch. Finish strong.' : `Only ${span(r.m)} for this. You can do it.`}>
    <button className="main" onClick={finish}><Sym n="done" />Done</button>
    <button className="quiet" onClick={extend}><Sym n="add" />5 more min</button>
    <button className="quiet" onClick={() => setUI({ focus: true })}><Sym n="focus" />Focus</button>
    <button className="quiet" onClick={endRun}><Sym n="stop" />Stop</button></Bar>
  if (!show || !cur || activeNap()) return null
  return <Bar name={cur.t} face={span(cur.z - now)} pct={(now - cur.a) / (cur.z - cur.a) * 100} note={JOB.test(cur.t) ? `left until ${clock(cur.z)}. Steady does it.` : `is all you need. Finish by ${clock(cur.z)}.`}>
    <button className="main" onClick={() => begin(cur)}><Sym n="timer" />{isNap(cur) ? 'Start nap' : 'Start timer'}</button></Bar>
}
const Bar = ({ name, note, face, pct, children }: { name: string; note: string; face: string; pct: number; children: React.ReactNode }) =>
  <section id="run" aria-label="Right now"><i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} /><div className="w"><Me p={poseFor(name)} className="runner" /><p><b>{name}</b>{note}</p><strong>{face}</strong><div className="row">{children}</div></div></section>

function Navigation({ path }: { path: string }) {
  const [view, open] = useState(''), [noticeTab, setNoticeTab] = useState<'active' | 'deferred'>('active')
  const nav = useRef<HTMLElement>(null), tools = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => measure(nav.current, '--dock-height'), [])
  useLayoutEffect(() => measure(tools.current, '--toolbar-height'), [])
  const show = (next: string) => { if (next === 'Notifications') setNoticeTab('active'); open(next) }
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => { dialog.current?.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(d => d.close()); dialog.current?.close(); open('') }
  const [connected, setConnected] = useState(() => navigator.onLine)
  useEffect(() => { const update = () => setConnected(navigator.onLine); addEventListener('online',update); addEventListener('offline',update); return () => { removeEventListener('online',update); removeEventListener('offline',update) } }, [])
  useEffect(() => { const keys = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { if (document.querySelector('dialog[open]:not(.drawer)')) return; e.preventDefault(); show('Search') } }; addEventListener('keydown',keys); return () => removeEventListener('keydown',keys) }, [])
  const status = storageProblem() ? 'Storage error' : !connected ? 'Offline · on device' : cloud.state === 'error' ? 'Sync error' : cloud.state === 'offline' ? 'Offline · on device' : cloud.choose ? 'Sync needs review' : !cloud.ready || cloud.state === 'busy' || (cloud.email && unsaved()) ? 'Syncing…' : cloud.email ? 'Synced' : 'On this device'
  const notices = useRef<HTMLDivElement>(null), [count, setCount] = useState(0)
  useEffect(() => { const root = notices.current; if (!root) return; const update = () => setCount(root.querySelectorAll('.notice-content:has(> :not(dialog)), .notice-guard .guard').length); const observer = new MutationObserver(update); observer.observe(root, { childList: true, subtree: true }); update(); return () => observer.disconnect() }, [])
  const actions = [ui.ask, ui.instead, ui.fix, ui.week, ui.open, ui.focus, ui.rep, ui.thief, ui.splurge]
  const previous = useRef(actions)
  useEffect(() => {
    const old = previous.current; previous.current = actions
    if (view !== 'Notifications' || !actions.some((value, i) => value && value !== old[i])) return
    close()
    if ((ui.ask || ui.rep) && path !== '/' && path !== '/tasks') router.push('/')
  }, [view, path, ui.ask, ui.instead, ui.fix, ui.week, ui.open, ui.focus, ui.rep, ui.thief, ui.splurge])

  useEffect(() => {
    if (view) {
      if (!dialog.current?.open) dialog.current?.showModal()
      ;(dialog.current?.querySelector<HTMLElement>('.capture input, .universal-search input') ?? dialog.current?.querySelector<HTMLElement>('.drawer-close'))?.focus()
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
  const settings = <Link href="/settings" aria-current={path === '/settings' ? 'page' : undefined} onClick={close}><Sym n="settings" />Settings</Link>
  return <>
    <a className="skip-main" href="#main-content">Skip to content</a>
    <nav ref={nav} className="top dock" aria-label="Planner"><div className="w">
      {link(PAGES[0])}
      <div className="desktop-links">{PAGES.slice(1).map(page => link(page))}{settings}</div>
      <button className="mobile-link" aria-pressed={['/calendar','/tasks'].includes(path)} onClick={() => open('Plan')}><Sym n="calendar" />Plan</button>
      <button className="capture-button" aria-label="Quick add" onClick={() => open('Quick add')}><Sym n="add" size={26} /></button>
      <button className="mobile-link" aria-pressed={['/habits','/money','/stats'].includes(path)} onClick={() => open('Life')}><Sym n="habits" />Life</button>
      <button className="my-space" aria-pressed={path === '/settings'} onClick={() => open('Me')}><Me p={view === 'Me' ? 'wink' : ui.cheer ? ui.face : 'happy'} />Me</button>
    </div></nav>
    <div ref={tools} className="app-tools"><div className="w"><Link href="/settings#s-acc" className="sync-status" data-status={status}><i /><span role="status">{status}</span></Link><div className="row"><button className="quiet" onClick={() => show('Search')} aria-haspopup="dialog" aria-expanded={view === 'Search'} aria-keyshortcuts="Control+K Meta+K"><Sym n="find" />Search <kbd>⌘/Ctrl K</kbd></button><button className="quiet" onClick={() => show('Notifications')} aria-haspopup="dialog" aria-expanded={view === 'Notifications'} aria-label={count > 0 ? `Notifications, ${count} new` : 'Notifications'} title="Notifications"><Sym n="bell" /><span className="tool-word">Notifications</span>{count > 0 && <span className="notice-count">{count}</span>}</button></div></div></div>
    <dialog className="drawer" ref={dialog} aria-label={view || 'Planner menu'} onCancel={e => { if (e.target === e.currentTarget) { e.preventDefault(); close() } }} onClose={e => { if (e.target === e.currentTarget && !e.currentTarget.open) open('') }}
      onClick={e => { if (e.target === dialog.current) {
        const box = e.currentTarget.getBoundingClientRect()
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close()
      } }}>
      <div className="head">
        {['My room','Scrapbook'].includes(view) && <button className="quiet" onClick={() => open('Me')}>‹ Me</button>}
        <h2>{view}</h2><button className="quiet drawer-close" onClick={close}>Close</button>
      </div>
      {view === 'Search' && <UniversalSearch close={close} />}
      <div ref={notices} className="notification-center" hidden={view !== 'Notifications'}><div className="row lens gapt" role="group" aria-label="Notification view"><button aria-pressed={noticeTab === 'active'} onClick={() => setNoticeTab('active')}>Active ({count})</button><button aria-pressed={noticeTab === 'deferred'} onClick={() => setNoticeTab('deferred')}>Snoozed ({deferredNotices().length})</button></div><div className="notice-guard" hidden={noticeTab !== 'active'}><Guard inline visible={view === 'Notifications' && noticeTab === 'active'} /></div><TodayNotices tab={noticeTab} /></div>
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
    </dialog>
  </>
}
