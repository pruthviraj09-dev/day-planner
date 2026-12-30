'use client'
import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { nowMin, today } from '@/lib/time'
import { cheer, prefs, setPrefs, setUI, ui } from '@/lib/store'
import { hold, nudge, onIt, praise, praised, slipped, slips, type Nudge, type Praise } from '@/lib/track'
import type { Pose } from '@/lib/me'
import { begin, miss } from './hooks'
import { Me } from './Me'
import { Sym } from './Sym'

const LURES = ['📱 Scrolling', '📺 Videos', '💬 Chatting', '🎮 Games', '🌀 Something random']
const BACK = ['Phone down. The first 5 minutes are the hard part. 😤', 'Caught you! Good that you were honest. Back to it. 👀', 'Enough now. I will sit here until you start. 🫵']
const YES: [string, Pose][] = [['That is what I like to see. Keep going! 😎', 'holiday'], ['Yes! Go on, you are doing great. 💪', 'laughing'], ['Cool. I knew I could count on you. 💙', 'love'], ['Look at you, right on plan. ⭐', 'ok']]
export const canTell = () => typeof Notification !== 'undefined' && Notification.permission !== 'denied'
/** The browser asks for permission once; after that the character can call you back from another tab. */
export async function allowTell() { let ok = false; try { ok = await Notification.requestPermission() === 'granted' } catch { /* not possible here */ } setPrefs({ tell: ok }); return ok }
function tell(q: Nudge | Praise) { if (!prefs().tell || !document.hidden) return; try { const n = new Notification(q.title, { body: q.line, icon: `/me/${q.pose}.webp`, tag: 'guard' }); n.onclick = () => { focus(); n.close() } } catch { /* some phones do not allow it */ } }

/** Cute at first, strict if you ignore it: checks that you are doing what you planned. */
export function Guard({ inline = false, visible = true }: { inline?: boolean; visible?: boolean }) {
  const [since, setSince] = useState<{ id: string; at: number } | null>(null), q = ui.focus || ui.instead || ui.open ? null : nudge(since)
  const id = q?.id, level = q?.level
  useEffect(() => { if (id && since?.id !== id) setSince({ id, at: nowMin() }); if (!id && since && !ui.focus && !ui.instead && !ui.open) setSince(null) }, [id, since])
  useEffect(() => { if (q) tell(q) }, [id, level]) // eslint-disable-line react-hooks/exhaustive-deps
  // praise stays for a moment and leaves by itself
  const [yay, setYay] = useState<Praise | null>(null), p = q || ui.focus || ui.instead || ui.open ? null : praise(), pk = p?.key
  useEffect(() => { if (p) { setYay(p); praised(p.key); tell(p) } }, [pk]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!yay || !visible) return; const t = setTimeout(() => setYay(null), 15e3); return () => clearTimeout(t) }, [yay, visible])
  // the strict one takes over the screen, but never while you are typing
  const typing = typeof document !== 'undefined' && !!document.activeElement?.matches('input:not([type=checkbox]),textarea,select')
  if (!q) return yay && <section className="guard yay" role="status"><Me p={yay.pose} /><div><h2>{yay.title}</h2><p>{yay.line}</p><div className="row"><button className="main" onClick={() => setYay(null)}>Thanks, going on!</button></div></div></section>
  return <Card key={q.id + (q.level === 3 && !typing)} q={q} big={!inline && q.level === 3 && !typing} />
}
function Card({ q, big }: { q: Nudge; big: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), [why, setWhy] = useState(false), router = useRouter(), path = usePathname(), o = q.o
  useEffect(() => { if (big) ref.current?.showModal() }, [big])
  const yes = () => { onIt(q.id); if (o) cheer(...YES[nowMin() % YES.length]); else { cheer('Good night. I will be quiet now. 🌙', 'bed') } }
  const no = (w: string) => { const n = slips(today()).length; slipped(o!, w.replace(/^\S+ /, '')); begin(o!); cheer(BACK[n % BACK.length], n ? 'angry' : 'smirk') }
  const changed = () => { miss(today(), o!, true); if (path !== '/') router.push('/') }
  const body = <><Me p={why ? 'shocked' : q.pose} /><div><h2>{why ? 'I knew it. What was it?' : q.title}</h2><p>{why ? 'Tell me, then we start again together.' : q.line}</p>
    {why ? <div className="row">{LURES.map(l => <button key={l} className="quiet" onClick={() => no(l)}>{l}</button>)}</div>
      : <div className="row"><button className="main" onClick={yes}><Sym n="done" />{o ? 'Yes, I am on it' : 'Going to bed'}</button>{o && <button className="quiet" onClick={() => setWhy(true)}>No, I got distracted</button>}{o && <button className="quiet" onClick={changed}>My plan changed</button>}<button className="quiet" onClick={hold}>5 more min</button></div>}
    {!why && canTell() && prefs().tell == null && <button className="tell" onClick={allowTell}><Sym n="bell" size={17} />Also call me when I am in another tab</button>}</div></>
  return big ? <dialog ref={ref} className="guard l3" aria-label={q.title} onCancel={e => { e.preventDefault(); hold() }}>{body}</dialog>
    : <section className={`guard l${q.level}`} role="alert">{body}</section>
}
