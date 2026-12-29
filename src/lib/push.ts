import { poke } from './store'

/* This device and its reminders. The browser makes an address for it, and the account keeps that address. */
const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ''
export type State = 'unset' | 'unable' | 'home' | 'blocked' | 'off' | 'on' | 'wait'
export const push = { state: 'wait' as State }
const set = (state: State) => { if (push.state !== state) { push.state = state; poke() } }
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const apple = () => /iPhone|iPad/.test(navigator.userAgent) || navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1
type Rpc = (name: string, args?: object) => Promise<unknown>
const same = (a: ArrayBuffer | null, b: Uint8Array) => { const x = a && new Uint8Array(a); return !!x && x.length === b.length && x.every((v, i) => v === b[i]) }
async function store(rpc: Rpc, s: PushSubscription) { const j = s.toJSON(); await rpc('save_push', { endpoint: s.endpoint, p256dh: j.keys!.p256dh, auth_key: j.keys!.auth }) }

/** Looks how things are, and keeps the address in the account fresh. */
export async function look(rpc?: Rpc) {
  if (!KEY) return set('unset'); if (!able()) return set(apple() ? 'home' : 'unable'); if (Notification.permission === 'denied') return set('blocked')
  const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription(); if (!s || !same(s.options.applicationServerKey, bytes(KEY))) return set('off')
  if (rpc) await store(rpc, s); set('on')
}
const soon = <T,>(p: Promise<T>) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('The push service does not answer. Try again in a moment.')), 45e3))])
/** Has to follow a tap, or the browser will not ask. */
export async function turnOn(rpc: Rpc) {
  if (await Notification.requestPermission() !== 'granted') return look()
  const reg = await soon(navigator.serviceWorker.ready), old = await reg.pushManager.getSubscription(); if (old && !same(old.options.applicationServerKey, bytes(KEY))) await old.unsubscribe()
  await store(rpc, await soon(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(KEY) }))); set('on')
}
export async function turnOff(rpc: Rpc) {
  if (!able()) return
  const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription(); if (s) { await rpc('drop_push', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe() } set('off') // without the address nothing can arrive, even if the account could not be told
}
