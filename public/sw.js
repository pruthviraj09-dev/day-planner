/* Keeps the planner's own files on the device, so it opens without internet. Your data is not in here: it lives in localStorage and Supabase. */
const NAME = 'planner-2', PAGES = ['/', '/tasks', '/calendar', '/habits', '/money', '/stats', '/settings'], KEEP = 400
const lasting = p => p.startsWith('/_next/static/') || p.startsWith('/me/') || p.startsWith('/app-')

/** Saves a page with the scripts, styles and fonts it asks for. */
async function page(cache, url) {
  const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) return
  await cache.put(url, r.clone())
  const need = [...new Set((await r.text()).match(/\/_next\/static\/[^"'\\\s)<>]+/g) ?? [])]
  await Promise.all(need.map(async u => { if (!await cache.match(u)) await cache.add(u).catch(() => {}) }))
}
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => Promise.all(PAGES.map(p => page(c, p).catch(() => {})))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (e.request.mode === 'navigate') return e.respondWith((async () => {
    const c = await caches.open(NAME)
    try { const r = await fetch(e.request); if (r.ok && PAGES.includes(u.pathname)) e.waitUntil(page(c, u.pathname).catch(() => {})); return r }
    catch { return await c.match(u.pathname) ?? await c.match('/') ?? Response.error() }
  })())
  if (lasting(u.pathname)) e.respondWith((async () => {
    const c = await caches.open(NAME), hit = await c.match(e.request); if (hit) return hit
    const r = await fetch(e.request)
    if (r.ok) e.waitUntil(c.put(e.request, r.clone()).then(async () => { const l = await c.keys(); await Promise.all(l.filter(q => !PAGES.includes(new URL(q.url).pathname)).slice(0, Math.max(0, l.length - KEEP)).map(q => c.delete(q))) }))
    return r
  })())
})
/* The buttons under a reminder. Android shows two at most, iPhones none. */
const BUTTONS = { t: [['later', '10 more minutes'], ['skip', 'Skip it']], e: [['done', 'Done'], ['skip', 'Missed it']], spent: [['none', 'Nothing today'], ['open', 'Note it']] }
const buttons = d => { const kind = String(d.tag ?? '').replace(/^z:/, '').split(':')[1] ?? '', l = !d.token ? [] : BUTTONS[kind] ?? (/^[te]/.test(kind) ? BUTTONS[kind[0]] : []); return l.map(([action, title]) => ({ action, title })) }
/* Reminders, sent by /api/remind. They arrive even when the planner is closed. */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data?.json() ?? {} } catch { /* show something anyway: the browser expects it */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Your planner', { body: d.body || '', tag: d.tag, icon: '/app-192.png', badge: '/badge.png', actions: buttons(d), data: { token: d.token, url: /^\/[a-z]*$/.test(d.url) ? d.url : '/' } }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close(); const { token } = e.notification.data ?? {}
  if (token && ['done', 'skip', 'none', 'later'].includes(e.action)) return e.waitUntil((async () => {
    const ok = await fetch('/api/act', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, act: e.action }) }).then(async r => r.ok && (await r.json()).ok).catch(() => false)
    if (!ok) await self.registration.showNotification('That did not get through', { body: 'Tap to open the planner and do it there.', icon: '/app-192.png', badge: '/badge.png', data: { url: '/' } })
  })())
  const url = new URL(e.notification.data?.url ?? '/', location.origin).href
  e.waitUntil((async () => { const l = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), c = l[0]; if (!c) return self.clients.openWindow(url); await c.focus(); if (c.url !== url) await c.navigate(url).catch(() => {}) })())
})
