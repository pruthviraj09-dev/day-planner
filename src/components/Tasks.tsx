'use client'
import { Walker } from './Walker'
import { EmptyScene, TaskUmbrella, useDoneStamp } from './PlannerScenes'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { clock, date, dayName, fmt, readTask, span, today, uid, type Block } from '@/lib/time'
import { blocks, change, cheer, isOff, later, say, setDay, setLater, setUI, settle, ui, type Ask, type Later } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { same } from '@/lib/merge'
import { slot, suggest, type Option } from '@/lib/engine'
import { moveDay } from '@/lib/dates'
import { learned } from '@/lib/honest'
import { addRep, rhythm } from '@/lib/repeat'
import { addTask, board, doneEarly, doneLater, doneLately, editLater, further, notDone, placeOn, steps, taskKey, taskOf, toList } from '@/lib/tasks'
import { ended, tick, useTick } from './hooks'
import { Editor } from './Editor'
import { emoji, Icon } from './Icon'
import { Hero } from './Me'
import { Art } from './Art'
import { readRep, RepeatAsk, RepeatList } from './Repeat'
import { Steps } from './Steps'
import { tooLate } from '@/lib/thief'
import { Sym } from './Sym'
import { useCarry } from './carry'
import { useSwipe } from './UX'

/* ---------- something new ---------- */
export function Dump() {
  const text = ui.draft.dump ?? '', set = (dump: string) => setUI({ draft: { ...ui.draft, dump } })
  const find = () => {
    const parts = text.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean)
    if (!parts.length) { document.getElementById('dump')?.focus(); return }
    const back = parts.map(p => readRep(p, ui.sel > today() ? ui.sel : undefined))
    if (parts.length === 1 && back[0]) setUI({ rep: back[0], ask: null })
    else if (parts.length === 1) { const task = readTask(parts[0], learned), thief = tooLate(task, ui.sel); setUI(thief ? { thief, ask: null } : { ask: { task, text: parts[0] } }) }
    else { const once = parts.filter((_, i) => !back[i]?.sure), n = parts.length - once.length; change(() => { back.forEach(r => { if (r?.sure) { const { sure: _, ...x } = r; addRep(x) } }); if (once.length) setLater([...later(), ...once.map(p => { const t = readTask(p, learned); return { id: uid(), text: p, t: t.t, m: t.m, timing: t } })]) }, `${n ? `${n} will come back by ${n === 1 ? 'itself' : 'themselves'}. ` : ''}${once.length ? `${once.length} ${once.length === 1 ? 'thing' : 'things'} added. Find a time for each, or fit them all in.` : ''}`) }
    set('')
  }
  return <section className="panel newbar"><h2 className="with"><Sym n="add" size={24} /><label htmlFor="dump">Something new to do?</label></h2>
    <textarea id="dump" rows={1} value={text} onChange={e => set(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) find() }} placeholder="Dentist tomorrow 4pm 1 hour, clean the fan every 3 weeks" />
    <button className="main" onClick={find}><Sym n="find" />Find a time</button></section>
}
export function scheduleOption(o: Option, a: Ask) {
  if (o.replaces && !window.confirm(o.why + ' Continue?')) return false
  if (o.source && !same(o.source, blocks(o.k))) { say('The schedule changed. Find a new time.'); return false }
  if (a.day && a.skip && !blocks(a.day).some(b => b.id === a.skip)) { say('That activity is no longer on the schedule.'); return false }
  change(() => { if (a.day && a.day !== o.k) setDay(a.day, blocks(a.day).filter(b => b.id !== a.skip)); if (a.late) setLater(later().filter(i => i.id !== a.late)); setDay(o.k, o.b); if (a.missed) settle(a.missed.k, a.missed.id) },
    `${a.task.t} is set for ${dayName(o.k).replace(/^To/, 'to')} at ${clock(o.a)}.`)
  return true
}
function apply(o: Option, a: Ask) {
  if (!scheduleOption(o, a)) return
  setUI({ ask: null, sel: o.k })
}
export function Suggest() {
  const ref = useRef<HTMLElement>(null), a = ui.ask
  useEffect(() => { if (a) ref.current?.scrollIntoView({ block: 'nearest' }) }, [a?.task.t]) // eslint-disable-line
  if (!a) return null
  const m = a.task.m, source = a.skip && a.day ? blocks(a.day).find(b => b.id === a.skip) : a.missed ? blocks(a.missed.k).find(b => b.id === a.missed!.id) : undefined, task = { ...a.task, taskId: a.task.taskId ?? (source ? taskKey(source, a.day ?? a.missed!.k) : undefined) }, o = suggest(task, a.skip, ui.sel, a.day), missed = a.task.start != null && !o.some(x => x.a === a.task.start)
  return <section ref={ref} className="panel options" aria-live="polite"><h2 className="with"><Icon t={a.task.t} />{a.task.t}</h2>
    {missed && <p>{clock(a.task.start!)} is unavailable or conflicts with your schedule. Try one of these.</p>}
    <div className="row gapt"><label htmlFor="len">Takes</label><select id="len" value={m} onChange={e => setUI({ ask: { ...a, task: { ...a.task, m: +e.target.value } } })}>{[...new Set([5, 10, 15, 20, 30, 45, 60, 90, 120, 180, m])].sort((x, y) => x - y).map(v => <option key={v} value={v}>{span(v)}</option>)}</select></div>
    <ul className="picks">{o.map(x => <li key={x.k + x.a + x.why}><button onClick={() => apply(x, a)}><b>{dayName(x.k)}{slot(x)}, {clock(x.a)} to {clock(x.a + m)}</b><span className="soft">{x.why}</span></button></li>)}</ul>
    {!o.length && <p>No room for this. Try a shorter time, or keep it for later.</p>}
    <div className="row gapt">{!a.skip && !a.late && <button className="quiet" onClick={() => { setUI({ ask: null }); change(() => { setLater([...later(), { id: uid(), taskId: task.taskId, text: a.text, t: a.task.t, m, timing: a.task }]); if (a.missed) settle(a.missed.k, a.missed.id) }, 'Kept for later.') }}>Keep for later</button>}<button className="quiet" onClick={() => setUI({ ask: null })}>Cancel</button></div></section>
}
/** On Today: only how many are waiting. The list itself is on the Tasks page. */
export function Waiting() {
  const n = later().length; if (!n) return null
  return <Link href="/tasks" className="panel waits"><Sym n="list" size={24} /><span><b>{n} {n === 1 ? 'task needs' : 'tasks need'} a time</b><span className="soft">{later().slice(0, 3).map(i => i.t).join(', ')}{n > 3 ? ` and ${n - 3} more` : ''}</span></span><Sym n="go" /></Link>
}

/* ---------- the page ---------- */
const LONG = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240], few = (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`
const on = (k: string) => k === today() ? 'today' : dayName(k) === 'Tomorrow' ? 'tomorrow' : fmt(k, { weekday: 'long' })
function put(i: Later, k: string) {
  let o: Option | null = null; change(() => { o = placeOn(i, k) }, '')
  const at = o as Option | null; say(at ? `${i.t} is on ${on(k)} at ${clock(at.a)}.`.replace('on to', 'to') : `No room for ${i.t} ${on(k).startsWith('to') ? '' : 'on '}${on(k)}. Try another day or make it shorter.`, !!at)
}
export function Tasks() {
  useStore(); useTick(60e3)
  const wait = later(), days = board(), far = further(), done = doneLately(), t = today(), [open, setOpen] = useState<string | null>(null), [more, setMore] = useState(false), planned = days.reduce((n, d) => n + d.l.length, 0)
  // Sweep only this view. The completed records still count toward progress.
  const [swept, setSwept] = useState<Set<string>>(() => new Set())
  const [sweeping, setSweeping] = useState<Set<string> | null>(null)
  const visible = done.filter(x => !swept.has(x.k + x.id))
  const sweep = () => {
    const ids = new Set(done.map(x => x.k + x.id))
    if (document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSwept(ids)
      setMore(false)
    } else setSweeping(ids)
  }
  useEffect(() => {
    if (!sweeping) return
    const timer = setTimeout(() => {
      setSwept(sweeping)
      setSweeping(null)
      setMore(false)
    }, 1050)
    return () => clearTimeout(timer)
  }, [sweeping])
  const target = ui.searchTask
  useEffect(() => { if (target && open !== target) setOpen(target) }, [target, open])
  useEffect(() => {
    if (!target || target !== open) return
    const el = document.getElementById('waiting-'+target)
    el?.querySelector<HTMLElement>('.tt')?.focus({ preventScroll: true }); el?.scrollIntoView({ block: 'center' })
    setUI({ searchTask: null })
  }, [target, open])
  const { stamp, mark } = useDoneStamp()
  const swipeTasks = useSwipe((direction, target) => {
    const row = target.closest<HTMLElement>('[data-waiting]')
    const item = later().find(x => x.id === row?.dataset.waiting)
    if (!item) return
    if (direction === -1) { stamp(row?.querySelector('.tickme') ?? target); change(() => doneLater(item), `${item.t}, done.`); cheer('Off the list. ✅', 'happy') }
    else setOpen(item.id)
  })
  const { grab, over, ghost, held } = useCarry<{ i?: Later; o?: Block; k?: string; t: string }>((w, to) => {
    if (w.i) return to === 'list' ? undefined : put(w.i, to)
    const { o, k } = w; if (!o || !k || to === k) return
    if (to === 'list') return change(() => toList(k, o), `${o.t} is back on the list.`)
    let s: Option | null = null; change(() => { s = moveDay(o, k, to) }, ''); const at = s as Option | null
    say(at ? `${o.t} moved to ${on(to)} at ${clock(at.a)}.` : `No room for ${o.t} ${on(to).startsWith('to') ? '' : 'on '}${on(to)}.`, !!at)
  })
  const fit = () => {
    let n = 0; const all = [...wait].map(i => [i, taskOf(i)] as const).sort((a, b) => +(b[1].start != null) - +(a[1].start != null) || b[1].m - a[1].m)
    change(() => all.forEach(([i, x]) => { for (const { k } of days) if ((!x.k || x.k < today() || x.k === k) && placeOn(i, k)) { n++; break } }), 'Done. Look over your week, or undo.')
    cheer(n === wait.length ? 'All of it fits. Your list is clear. 🎉' : `${n} fitted in, ${wait.length - n} still waiting.`, n ? 'party' : 'ok')
  }
  const row = (k: string, o: Block) => <li key={o.id} className="tchip" onPointerDown={grab({ o, k, t: o.t })}><button className="tickme" aria-label={`Done: ${o.t}`} onClick={e => { stamp(e.currentTarget); if (k > t) { change(() => doneEarly(k, o), `${o.t}, done early.`); cheer('Done before its day even came. Wow. 🏆', 'trophy') } else tick(k, o.id, true) }}><i /></button>
    <button className="tt" onClick={() => setUI({ sel: k, open: o.id })}><b>{ended(k, o) ? <TaskUmbrella /> : emoji(o.t)} {o.t}</b><span className="soft">{clock(o.a)}<Count t={o.t} id={taskKey(o, k)} />{!o.n && <Sym n="repeat" size={14} />}</span></button><button className="grab" aria-label={`Drag ${o.t} to another day`} tabIndex={-1}><i /></button></li>
  return <div className="w page tasks">
    {mark}
    <div className="task-desk">
      <Hero p={wait.length ? 'plan' : planned ? 'ok' : 'hi'} say={wait.length ? 'Pick a day. I’ll find a time that fits.' : 'Give me a task and we’ll find it a home.'}>
        <h1>My task desk</h1>
        <nav className="desk-index" aria-label="Task sections">
          <a href="#task-inbox"><b>{wait.length}</b> Waiting</a>
          <a href="#task-agenda"><b>{planned}</b> Next 7 days</a>
          <a href="#task-history"><b>{done.length}</b> Recently done</a>
        </nav>
      </Hero>
      <AddBar />
    </div>
    <RepeatAsk /><Suggest />
    <section id="task-inbox" className={`panel tlist ${over === 'list' && held?.o ? 'over' : ''}`} data-drop="list"><div className="head"><h2 className="with"><Sym n="list" size={24} />Needs a time</h2>{wait.length > 1 && <button className="quiet" onClick={fit}><Sym n="magic" />Fit them all in</button>}</div>
      {wait.length ? <><p className="soft small touch-hint">Swipe right to complete a task; swipe left to open its details.</p><ul className="tasklist" {...swipeTasks}>{wait.map(i => <li key={i.id} id={'waiting-'+i.id} className={open === i.id ? 'open' : ''}><div className="trow" data-waiting={i.id} onPointerDown={grab({ i, t: i.t })}><button className="grab" aria-label={`Drag ${i.t} to a day`} tabIndex={-1}><i /></button><button className="tickme" aria-label={`Done: ${i.t}`} onClick={e => { stamp(e.currentTarget); change(() => doneLater(i), `${i.t}, done.`); cheer('Off the list, just like that. ✅', 'happy') }}><i /></button>
          <button className="tt" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}><Art t={i.t} /><b>{i.t}</b><span className="soft">{span(i.m)}<Count t={i.t} id={i.taskId ?? i.id} />{i.from ? `, left from ${fmt(i.from, { weekday: 'short', day: 'numeric', month: 'short' })}` : ''}</span></button>
          <button className="quiet find" aria-label={`Find a time for ${i.t}`} onClick={() => setUI({ ask: { task: taskOf(i), late: i.id }, sel: t })}><Sym n="find" /><span>Find a time</span></button></div>
          {open === i.id && <Detail i={i} days={days.map(d => d.k)} close={() => setOpen(null)} />}</li>)}</ul></>
        : held?.o ? <p className="soft">Drop it here to take it off its day.</p> : <EmptyScene pose="clean">All clear. Tasks without a scheduled time appear here.</EmptyScene>}</section>
    <section id="task-agenda" className="panel"><div className="head"><h2 className="with"><Sym n="calendar" size={24} />The next 7 days</h2><span className="soft small">Added tasks and repeats</span></div>
      <div className="tboard">{days.map(({ k, free, l }) => <div key={k} data-drop={k} data-today={k === t} className={`tday ${over === k && held?.k !== k ? 'over' : ''} ${isOff(k) ? 'off' : ''}`}><h3>{k === t ? 'Today' : fmt(k, { weekday: 'short' })} <span>{date(k).getDate()}</span></h3><p className="soft">{free > 0 ? `Largest gap: ${span(free)}` : 'Full'}</p>{l.length > 0 && <ul>{l.map(o => row(k, o))}</ul>}</div>)}</div>
      {far.length > 0 && <><h3 className="gapt">Later</h3><ul className="plain">{far.slice(0, 12).map(({ k, o }) => <li key={k + o.id}><button className="linky" onClick={() => setUI({ sel: k, open: o.id })}>{emoji(o.t)} {o.t}</button><span className="soft">{fmt(k, { weekday: 'short', day: 'numeric', month: 'short' })}, {clock(o.a)}</span></li>)}</ul></>}</section>
    <div className="cols even"><RepeatList />
      <section id="task-history" className="panel"><div className="head"><h2 className="with"><Sym n="done" size={24} />Done in the last 7 days</h2>{done.length > 0 && <span className="soft">{done.length}</span>}</div>
        {visible.length > 0 && <button className="quiet gapt" disabled={!!sweeping} onClick={sweep}>Sweep away completed tasks</button>}
        <div className="sweep-area" data-sweeping={!!sweeping}>
        {sweeping && <div className="broom-pass" aria-hidden="true"><Walker action="sweep" /></div>}
        {visible.length ? <ul className="didlist" inert={!!sweeping}>{(more ? visible : visible.slice(0, 8)).map(x => <li key={x.k + x.id}><button className="tickme on" aria-label={`Not done: ${x.t}`} onClick={() => change(() => notDone(x), `${x.t} is open again.`)}><Sym n="done" solid size={24} /></button><b>{x.t}</b><span className="soft">{x.k === t ? 'Today' : fmt(x.k, { weekday: 'short' })}</span></li>)}</ul> : done.length ? <p className="soft gapt" role="status">All swept away. Your progress is saved.</p> : <EmptyScene pose="coffee">Tick something off and it shows up here.</EmptyScene>}
        </div>
        {visible.length < done.length && <button className="quiet gapt" disabled={!!sweeping} onClick={() => setSwept(new Set())}>Show swept tasks ({done.length - visible.length})</button>}
        {visible.length > 8 && <button className="quiet gapt" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show all ${visible.length}`}</button>}</section></div>
    {held && <div className="carried" ref={ghost} aria-hidden="true"><Walker action="carry" /><span>{emoji(held.t)} {held.t}</span></div>}
    {ui.open && blocks(ui.sel).some(x => x.id === ui.open) && <Editor key={ui.sel + "/" + ui.open} k={ui.sel} o={blocks(ui.sel).find(x => x.id === ui.open)!} />}
  </div>
}
function Count({ t, id }: { t: string; id: string }) { const l = steps(t, id); return l.length ? <em>{l.filter(s => s.d).length} of {l.length} steps</em> : null }
function Detail({ i, days, close }: { i: Later; days: string[]; close: () => void }) {
  const [t, setT] = useState(i.t), name = () => { if (t.trim() && t.trim() !== i.t) change(() => editLater(i.id, { t }), 'Renamed.'); else setT(i.t) }
  return <div className="tdetail"><div className="tform"><label>Task<input value={t} maxLength={80} onChange={e => setT(e.target.value)} onBlur={name} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} /></label><label>Takes<select value={i.m} onChange={e => editLater(i.id, { m: +e.target.value })}>{[...new Set([...LONG, i.m])].sort((a, b) => a - b).map(v => <option key={v} value={v}>{span(v)}</option>)}</select></label></div>
    <Steps t={i.t} id={i.taskId ?? i.id} />
    <p className="soft">Put it on a day</p><div className="row">{days.map(k => <button key={k} className="quiet" onClick={() => put(i, k)}>{k === today() ? 'Today' : fmt(k, { weekday: 'short', day: 'numeric' })}</button>)}</div>
    <div className="row gapt"><button className="quiet" onClick={() => change(() => setLater(later().filter(x => x.id !== i.id)), `${i.t} is removed.`)}><Sym n="bin" />Remove</button><button className="quiet" onClick={close}>Close</button></div></div>
}
/** Quick to fill: Enter adds, and a day or a time in the text puts it right there. */
function AddBar() {
  const text = ui.draft.dump ?? '', set = (dump: string) => setUI({ draft: { ...ui.draft, dump } }), ref = useRef<HTMLTextAreaElement>(null)
  const go = (e?: React.FormEvent) => {
    e?.preventDefault(); const parts = text.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean); if (!parts.length) return ref.current?.focus()
    const back = parts.map(p => readRep(p)); set(''); ref.current?.focus()
    if (parts.length === 1 && back[0]) return setUI({ rep: back[0], ask: null })
    const thief = parts.length === 1 ? tooLate(readTask(parts[0], learned)) : null; if (thief) return setUI({ thief })
    let at: Option | null = null; const n = parts.length - back.filter(r => r?.sure).length
    change(() => parts.forEach((p, i) => { const r = back[i]; if (r?.sure) { const { sure: _, ...x } = r; addRep(x) } else at = addTask(p) }), '')
    const o = at as Option | null, r = back.find(x => x?.sure)
    say(parts.length === 1 ? o ? `${readTask(parts[0], learned).t} is on ${on(o.k)} at ${clock(o.a)}.`.replace('on to', 'to') : 'On your list.' : `${n ? `${few(n)} added. ` : ''}${r ? parts.length - n > 1 ? `${parts.length - n} will come back by themselves.` : `${r.t}: ${rhythm(r).replace(/^E/, 'e')}.` : ''}`, true)
  }
  return <form className="panel newbar" onSubmit={go}><h2><label htmlFor="newtask">Add a task</label></h2><textarea ref={ref} id="newtask" rows={1} value={text} placeholder="Call Mom tomorrow, read for 20 min" onChange={e => set(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go() } }} /><button className="main"><Sym n="add" />Add</button></form>
}
