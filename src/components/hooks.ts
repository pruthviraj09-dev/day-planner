import { useEffect, useState, useSyncExternalStore, useRef } from 'react'
import { nowMin, span, today, type Block } from '@/lib/time'
import { prefs, blocks, change, cheer, day, patchDay, say, setDay, setMissed, setUI, ui } from '@/lib/store'
import { rowCheer } from '@/lib/track'
import { buyDone, unpriced } from '@/lib/buy'
import { FIXED, good } from '@/lib/engine'
import { boss, isBoss } from '@/lib/boss'
import { learnable, setReal } from '@/lib/honest'
import { isEarly } from '@/lib/early'
import { activeNap, isNap, startPlannedNap } from '@/lib/energy'
import type { Pose } from '@/lib/me'

export function useTick(ms: number) { const [, set] = useState(0); useEffect(() => { const t = setInterval(() => set(n => n + 1), ms); return () => clearInterval(t) }, [ms]) }
const JOY: Pose[] = ['ok', 'laughing', 'calm', 'love', 'adore']
const YAY = ['One more done. ✅', 'Good progress. 🙌', 'That is off your mind now. 😌', 'Steady work adds up. 📈', 'Well done. On to the next. 👏']

export function tick(k: string, id: string, done: boolean, msg?: string) {
  if (day(k).nap?.id === id) { say('Use End nap to record the actual nap duration.'); return }
  const was = blocks(k), b = was.map(x => x.id === id ? { ...x, d: done, x: false } : x)
  setDay(k, b); const o = b.find(x => x.id === id); if (o) { buyDone(o.t, k, done) }
  if (ui.run?.id === id && ui.run.k === k) {
    // how long it really took, with extra time counted; a timer that was forgotten tells nothing
    const r = ui.run, m = r.m - (r.end - Date.now()) / 60e3, over = m - r.m
    if (done && o && !r.part && m >= 3 && over <= Math.max(15, r.m / 2) && learnable(o.t)) setReal(k, id, m + (day(k).go?.[id]?.[1] ?? 0))
    endRun()
  }
  if (k === today() && o) { if (done && !was.find(x => x.id === id)?.d && isEarly(o)) setUI({ early: { k, id } }); else if (ui.early?.id === id) setUI({ early: null }) }
  if (!done) return
  const bare = o && unpriced(o.t, k); if (bare) setUI({ fix: { kind: 'cost', id: bare.id } })
  if (o && isBoss(o.t) && !was.find(x => x.id === id)?.d) { const b = boss()!; return cheer(b.left ? `Direct hit! ${b.left} more and the monster is gone. ⚔️` : 'You beat the monster! What a fight. 🏆', b.left ? 'gym' : 'trophy') }
  const i = Math.floor(Math.random() * YAY.length)
  if (b.every(x => x.d)) cheer('Everything on your list is done. Well earned. 🎉', 'party')
  else if (good(b) && !good(was)) cheer('That makes it a good day. 🌟', 'trophy')
  else { const row = rowCheer(b); if (msg || !row) cheer(msg ?? YAY[i], msg ? 'trophy' : JOY[i]); else cheer(...row) }
}
export function miss(k: string, o: Block, on: boolean) {
  if (day(k).nap?.id === o.id) { say('Use End nap to stop the current nap.'); return }
  if (ui.run?.id === o.id && ui.run.k === k) setUI({ run: null })
  if (!on) return setMissed(k, o.id, false)
  // a missed lunch or commute is over; anything else can be given another time
  const again = !FIXED.test(o.t) && !/breakfast|lunch|dinner/i.test(o.t)
  const ask = again ? { task: { t: o.t, m: o.z - o.a, k: null, start: null, lo: 0, hi: 1440 }, missed: { k, id: o.id } } : undefined
  change(() => setMissed(k, o.id, true), `${o.t} marked as missed.`, ask); setUI({ instead: { k, id: o.id, ask } })
  cheer('Noted. One missed thing does not spoil a day. 💛', 'sad')
}
/* ---------- the timer ---------- */
export function timer(r = ui.run) {
  const left = r ? r.end - Date.now() : 0, s = Math.ceil(Math.abs(left) / 1e3), two = (n: number) => String(n).padStart(2, '0'), over = !!r && left <= 0
  return { left, over, face: (over ? '+' : '') + (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + two(Math.floor(s / 60) % 60) + ':' + two(s % 60), pct: r ? Math.min(100, Math.max(0, 100 - left / (r.m * 600))) : 0 }
}
/** Stops the timer and notes the minutes that were really spent. */
export function endRun() {
  const r = ui.run; if (!r) return
  const spent = Math.min(r.m, Math.round((r.m * 60e3 - (r.end - Date.now())) / 60e3)), go = day(r.k).go?.[r.id]
  if (go && spent > 0) patchDay(r.k, { go: { ...day(r.k).go, [r.id]: [go[0], go[1] + spent] } })
  if (!r.rest && spent > 0) patchDay(r.k, { focus: [...(day(r.k).focus ?? []), [r.k === today() ? nowMin() : 1440, spent]] })
  setUI({ run: null })
}
export function finish() {
  const r = ui.run; if (!r) return
  const m = Math.floor((r.end - Date.now()) / 60e3)
  if (r.part) { endRun(); if (!r.rest) cheer(`${r.t}: that was real focus. 🎧`, 'trophy') } else tick(r.k, r.id, true, m >= 1 ? `Done with ${span(m)} to spare. Excellent. 🏆` : 'Done. Take a breath before the next one. 😌')
}
export const extend = () => { const r = ui.run; if (r) setUI({ run: { ...r, m: r.m + 5, end: Math.max(r.end, Date.now()) + 3e5 } }) }
export const started = (k: string, o: Block) => k < today() || k === today() && o.a <= nowMin()
export const ended = (k: string, o: Block) => k < today() || k === today() && o.z <= nowMin()
export const limit = (o: Block) => { const n = nowMin(); return Math.min(720, Math.max(5, o.a <= n && o.z > n ? o.z - n : o.z - o.a)) }
export function begin(o: Block) {
  if (activeNap()) { say('End your nap before starting another timer.'); return }
  if (isNap(o)) { startPlannedNap(today(), o.id); return }
  const m = limit(o), k = today()
  if (!day(k).go?.[o.id]) patchDay(k, { go: { ...day(k).go, [o.id]: [nowMin(), 0] } })
  setUI({ run: { k: today(), id: o.id, t: o.t, m, end: Date.now() + m * 60e3 }, open: null })
  cheer(`Only ${span(m)} for this. Give it your full attention. ⏱️`)
}

/** How big 1rem is against 16px. The page grows with the screen, so things drawn in pixels follow it. */
export const useUnit = () => useSyncExternalStore(f => { addEventListener('resize', f); return () => removeEventListener('resize', f) }, () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, () => 1)
/** On a phone the row of tabs scrolls: keep the chosen one in sight. */
export const useTabs = (tab: string) => useEffect(() => { const b = document.querySelector<HTMLElement>('.tabs [aria-pressed=true]'), r = b?.parentElement; if (b && r) r.scrollTo({ left: b.offsetLeft - r.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: prefs().reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) }, [tab])
/** On a phone a swipe sideways goes to the next tab. Things that scroll sideways themselves are left alone. */
export function useTabSwipe<T extends string>(tabs: readonly T[], tab: T, go: (t: T) => void) {
  const from = useRef<[number, number] | null>(null)
  return {
    onTouchStart: (e: React.TouchEvent) => { const t = e.touches[0]; from.current = e.touches.length > 1 || (e.target as Element).closest('input,select,textarea,dialog,.tabs,.mroad,.plot,.calgrid,.pixels,.tasklist,.grab,table') ? null : [t.clientX, t.clientY] },
    onTouchEnd: (e: React.TouchEvent) => { const a = from.current, t = e.changedTouches[0]; from.current = null; if (!a) return
      const x = t.clientX - a[0], y = t.clientY - a[1]; if (Math.abs(x) < 80 || Math.abs(x) < Math.abs(y) * 2.5) return
      const to = tabs[tabs.indexOf(tab) + (x < 0 ? 1 : -1)]; if (to) go(to) },
  }
}
