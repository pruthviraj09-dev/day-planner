'use client'
import { useRef } from 'react'
import { prefs, setPrefs } from '@/lib/store'

export const dashboardSections = [
  ['scene', 'Town or day cards'], ['overview', 'Right now and up next'], ['companion', 'Companion and progress'],
  ['energy', 'Sleep & Energy'], ['planning', 'Quick planning'], ['schedule', 'Schedule'], ['tracking', 'Daily tracking']
] as const
export type DashboardId = typeof dashboardSections[number][0]
const label = (id: DashboardId) => dashboardSections.find(x => x[0] === id)![1]
export function dashboardOrder(): DashboardId[] {
  const ids = dashboardSections.map(([id]) => id)
  const order = [...new Set((prefs().dashboardOrder ?? []).filter((id): id is DashboardId => ids.includes(id as DashboardId)))]
  // Older layouts combined the schedule and tracking into a single section.
  if (order.includes('schedule') && !order.includes('tracking')) order.splice(order.indexOf('schedule') + 1, 0, 'tracking')
  return [...new Set([...order, ...ids])]
}
export function dashboardHidden(id: DashboardId) {
  const p = prefs()
  return !!p.dashboardHidden?.includes(id) || id === 'tracking' && !p.dashboardOrder?.includes('tracking') && !!p.dashboardHidden?.includes('schedule')
}
export function dashboardCollapsed(id: DashboardId) {
  const p = prefs()
  return !!p.dashboardCollapsed?.includes(id) || id === 'tracking' && !p.dashboardOrder?.includes('tracking') && !!p.dashboardCollapsed?.includes('schedule')
}
const normalized = () => ({ dashboardOrder: dashboardOrder(), dashboardHidden: dashboardOrder().filter(dashboardHidden), dashboardCollapsed: dashboardOrder().filter(dashboardCollapsed) })
export function DashboardSettings() {
  const order = dashboardOrder()
  const toggle = (field: 'dashboardHidden' | 'dashboardCollapsed', id: DashboardId) => {
    const layout = normalized(), list = layout[field]
    setPrefs({ ...layout, [field]: list.includes(id) ? list.filter(x => x !== id) : [...list, id] })
  }
  const move = (id: DashboardId, direction: number) => {
    const layout = normalized(), next = [...layout.dashboardOrder], i = next.indexOf(id), j = i + direction
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    setPrefs({ ...layout, dashboardOrder: next })
  }
  return <details className="dashboard-config"><summary>Customize Today <small>{order.filter(id => !dashboardHidden(id)).length} of {order.length} shown</small></summary>
    <div className="dashboard-options">{order.map((id, i) => <div key={id}>
      <b>{label(id)}</b>
      <label><input type="checkbox" checked={!dashboardHidden(id)} onChange={() => toggle('dashboardHidden', id)} /> Show</label>
      <label><input type="checkbox" checked={dashboardCollapsed(id)} disabled={dashboardHidden(id)} onChange={() => toggle('dashboardCollapsed', id)} /> Collapse</label>
      <button type="button" className="quiet" disabled={!i} aria-label={`Move ${label(id)} up`} onClick={() => move(id, -1)}>↑</button>
      <button type="button" className="quiet" disabled={i === order.length - 1} aria-label={`Move ${label(id)} down`} onClick={() => move(id, 1)}>↓</button>
    </div>)}</div>
    <button className="quiet gapt" onClick={() => setPrefs({ dashboardOrder: [], dashboardHidden: [], dashboardCollapsed: [] })}>Reset layout</button>
  </details>
}
export function DashboardSection({ id, children, reveal = false }: { id: DashboardId; children: React.ReactNode; reveal?: boolean }) {
  if (dashboardHidden(id) && !reveal) return null
  const collapsed = dashboardCollapsed(id) && !reveal
  const toggle = () => { const layout = normalized(); setPrefs({ ...layout, dashboardCollapsed: collapsed ? layout.dashboardCollapsed.filter(x => x !== id) : [...layout.dashboardCollapsed, id] }) }
  return <section className="dashboard-section" data-dashboard={id} aria-label={label(id)}>
    <div className="dashboard-section-top"><span>{label(id)}</span>{!reveal && <button type="button" className="dashboard-fold" aria-expanded={!collapsed} aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${label(id)}`} onClick={toggle}>{collapsed ? 'Expand' : 'Collapse'}</button>}</div>
    <div hidden={collapsed} className="dashboard-content">{children}</div>
  </section>
}
/** Keep the default two-column arrangement, but allow either section to move independently. */
export function DashboardLayout({ sections, revealed }: { sections: Record<DashboardId, React.ReactNode>; revealed?: DashboardId }) {
  const ids = dashboardOrder().filter(id => !dashboardHidden(id) || id === revealed)
  return <div className="dashboard-layout">{ids.map((id, i) => {
    const paired = (id === 'schedule' && ids[i + 1] === 'tracking') || (id === 'tracking' && ids[i - 1] === 'schedule')
    return <div key={id} className={paired ? 'dashboard-slot dashboard-paired' : 'dashboard-slot'}><DashboardSection id={id} reveal={revealed === id}>{sections[id]}</DashboardSection></div>
  })}</div>
}

/** Viewport available to a drag, excluding the top toolbar and fixed bottom navigation/timer. */
export function dragViewport() {
  let top = 0, bottom = window.innerHeight
  for (const el of document.querySelectorAll<HTMLElement>('nav.dock, .app-tools, #run')) {
    const rect = el.getBoundingClientRect(), position = getComputedStyle(el).position
    if (position !== 'fixed' && position !== 'sticky') continue
    if (rect.bottom > 0 && rect.top < bottom) {
      if (el.id === 'run' || (el.matches('nav.dock') && position === 'fixed')) bottom = Math.min(bottom, rect.top)
      else if (rect.top < window.innerHeight / 2) top = Math.max(top, rect.bottom)
    }
  }
  return { top, bottom: Math.max(top + 1, bottom) }
}

/** Direction is +1 for a leftward swipe. Vertical scrolling, long holds, and drags are not swipes. */
export function useSwipe(shift: (direction: number, target: Element) => void) {
  const start = useRef<{ x: number; y: number; target: Element; id: number; at: number } | null>(null), ignore = useRef(0)
  return {
    onTouchStart: (e: React.TouchEvent) => {
      ignore.current = 0
      const target = e.target as Element, t = e.touches[0]
      start.current = e.touches.length === 1 && t && !target.closest('.grab,.grip,.size,input,textarea,select,[contenteditable],a') ? { x: t.clientX, y: t.clientY, target, id: t.identifier, at: Date.now() } : null
    },
    onTouchMove: (e: React.TouchEvent) => { const a = start.current; if (!a) return; const t = Array.from(e.touches).find(t => t.identifier === a.id); if (!t || e.touches.length !== 1 || Math.abs(t.clientY - a.y) > 35 && Math.abs(t.clientY - a.y) > Math.abs(t.clientX - a.x)) start.current = null },
    onTouchCancel: () => { start.current = null },
    onTouchEnd: (e: React.TouchEvent) => {
      const a = start.current; start.current = null
      const t = a && Array.from(e.changedTouches).find(t => t.identifier === a.id)
      if (!a || !t || Date.now() - a.at > 900) return
      const dx = t.clientX - a.x, dy = t.clientY - a.y
      if (Math.abs(dx) >= 65 && Math.abs(dx) > 1.6 * Math.abs(dy)) { ignore.current = Date.now() + 500; shift(dx < 0 ? 1 : -1, a.target) }
    },
    onClickCapture: (e: React.MouseEvent) => { if (ignore.current > Date.now()) { ignore.current = 0; if (e.detail) { e.preventDefault(); e.stopPropagation() } } }
  }
}
