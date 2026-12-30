import type { SupabaseClient } from '@supabase/supabase-js'
import { docs, link, onChange, plan, poke, setLink, storageReadProblem, wipe } from './store'
import { upcoming } from './ring'
import { applyActs, type Act } from './acts'
import { look, push, turnOff, turnOn } from './push'
import { join, round, unsaved, type Remote, type Row } from './sync'

/* Both are public by design: the database rules decide who sees what. Without them the planner stays in this browser only. */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''
export const online = !!URL && !!KEY

export const cloud = {
  /** signed in as */ email: null as string | null, /** the first look at the account is over, or there is nothing to wait for */ ready: !online || !link(),
  state: 'ok' as 'ok' | 'busy' | 'offline' | 'error', error: '', at: 0, reminderError: '', reminderUntil: '',
  /** both this browser and the account have a planner */ choose: null as string | null, /** came here from a "forgot password" email */ recover: false, /** the sign-in window */ open: false,
}
export const setCloud = (p: Partial<typeof cloud>) => { Object.assign(cloud, p); poke() }

let sb: Promise<SupabaseClient> | null = null, user: string | null = null, soon = 0
const client = () => sb ??= import('@supabase/supabase-js').then(m => m.createClient(URL, KEY))

const remote: Remote = {
  async pull(seen) {
    const c = await client(), out: Row[] = []
    for (;;) {
      const { data, error } = await c.from('docs').select('id,data,rev').gt('rev', out.at(-1)?.rev ?? seen).order('rev').limit(500)
      if (error) throw error
      out.push(...data as Row[]); if (data.length < 500) return out
    }
  },
  async push(changes) { const { data, error } = await (await client()).rpc('save_docs', { changes }); if (error) throw error; return data },
}
/** Errors in words that say what to do. */
export function explain(e: any): string {
  const code = String(e?.code ?? ''), m = String(e?.message ?? e)
  if (code === 'invalid_credentials') return 'That email and password do not match.'
  if (code === 'email_not_confirmed') return 'Open the link in the email we sent you first, then sign in.'
  if (code === 'user_already_exists' || code === 'email_exists') return 'There is already an account with this email. Sign in instead.'
  if (code === 'weak_password') return 'That password is too easy to guess. Make it longer.'
  if (code === 'same_password') return 'That is your old password. Choose a new one.'
  if (code === 'signup_disabled') return 'New accounts are switched off.'
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'That email address does not look right.'
  if (/rate_limit/.test(code)) return 'Too many tries. Wait a little and try again.'
  if (['42P01', 'PGRST202', 'PGRST205', '42501'].includes(code)) return 'The database is not set up yet. Run the SQL file from the README in Supabase.'
  if (/fetch|network|load failed/i.test(m)) return 'No connection. Check your internet and try again.'
  return m || 'Something went wrong. Please try again.'
}
/** Only one tab of this browser talks to the account at a time. */
const alone = <T,>(f: () => Promise<T>): Promise<T> => navigator.locks ? navigator.locks.request('day-planner-sync', f) as Promise<T> : f()
async function run(f: () => Promise<void>) {
  setCloud({ state: 'busy' })
  try { await alone(f); setCloud({ state: 'ok', error: '', at: Date.now(), ready: true }) }
  catch (e) { const error = explain(e); setCloud({ state: error.startsWith('No connection') ? 'offline' : 'error', error, ready: true }) }
}
let going: Promise<void> | null = null, again = false
/** Fetches and saves. Calls that come in meanwhile lead to one more round. */
export function sync(): Promise<void> {
  if (storageReadProblem() || !user || link()?.user !== user) return Promise.resolve()
  if (going) { again = true; return going }
  return going = run(() => round(remote)).then(hearPhone).then(tellPhone).finally(() => { going = null; if (again) { again = false; void sync() } })
}
const rpc = async (name: string, args?: object) => { const { data, error } = await (await client()).rpc(name, args); if (error) throw error; return data }
let told = '', toldAt = 0, asked = 0, deaf = false
/** What was tapped on the lock screen since the last time. */
async function hearPhone() {
  if (deaf || cloud.state !== 'ok' || !user || !plan() || cloud.choose || Date.now() - asked < 20e3) return
  asked = Date.now(); const account = user
  try { const l = (await rpc('reminder_acts') ?? []) as Act[]; if (l.length && user === account && link()?.user === account) { applyActs(l); await alone(() => round(remote)); if (user === account && link()?.user === account && !unsaved()) await rpc('reminder_acts_done', { ids: l.map(x => x.id) }) } }
  catch (e: any) { deaf = e?.code === 'PGRST202' } // the database does not have the buttons yet
}
/** Keeps the list of coming reminders in the account up to date, once some device wants them. */
async function tellPhone() {
  if (cloud.state !== 'ok' || !user || link()?.user !== user || cloud.choose || !plan()) return
  const account = user
  try {
    if (push.state === 'wait' || Date.now() - toldAt > 6 * 3600e3) await look(rpc)
    if (push.state === 'unset') return
    const list = upcoming(), s = JSON.stringify(list); if (s === told && Date.now() - toldAt < 6 * 3600e3) return
    if (user !== account || link()?.user !== account) return
    await rpc('save_reminder_zone', { zone: Intl.DateTimeFormat().resolvedOptions().timeZone }); if (user !== account || link()?.user !== account) return; await rpc('save_reminders', { list }); told = s; toldAt = Date.now(); setCloud({ reminderError: '', reminderUntil: list.at(-1)?.at ?? '' })
  } catch (e) { setCloud({ reminderError: explain(e) }) }
}
export async function remindHere(on: boolean) { if (on) { await turnOn(rpc); told = ''; await tellPhone() } else await turnOff(rpc) }
export const testReminder = () => rpc('test_reminder')
/** Someone is signed in: carry on, or decide what to do with what this browser already has. */
async function enter(id: string, email: string) {
  if (user === id && cloud.email === email) return
  user = id; told = ''; toldAt = 0; asked = 0; deaf = false; setCloud({ email, open: false, reminderError: '', reminderUntil: '' })
  if (link()?.user === id) return sync()
  await run(async () => {
    const theirs = (await remote.pull(0)).length > 0, here = !!plan()
    if (here && (theirs || link())) setCloud({ choose: id }) // never mixed without asking
    else await join(id, remote, here)
  })
}
export async function choose(keep: boolean) { const id = cloud.choose; if (!id) return; await run(() => join(id, remote, keep)); if (cloud.state === 'ok') setCloud({ choose: null }) }

let begun = false
/** Called once, when the planner opens. */
export function start() {
  if (begun || !online || storageReadProblem()) return; begun = true
  setTimeout(() => cloud.ready || setCloud({ ready: true }), 5000) // a slow connection must not hold up the planner
  onChange(() => { clearTimeout(soon); soon = window.setTimeout(sync, 1500) })
  addEventListener('online', () => void sync()); document.addEventListener('visibilitychange', () => void sync()) // also when leaving, so nothing waits
  setInterval(() => { if (!document.hidden) void sync() }, 30e3)
  void client().then(c => c.auth.onAuthStateChange((event, s) => {
    setTimeout(() => { // the library is locked while it calls us
      if (event === 'PASSWORD_RECOVERY') setCloud({ recover: true })
      if (s) void enter(s.user.id, s.user.email ?? '')
      else { user = null; setCloud({ email: null, choose: null, ready: true }) }
    })
  })).catch(() => setCloud({ ready: true, state: 'offline', error: 'No connection.' }))
}
const back = () => location.origin + '/settings'
export async function signIn(email: string, password: string) { const { error } = await (await client()).auth.signInWithPassword({ email, password }); if (error) throw error }
/** True when an email has to be confirmed first. */
export async function signUp(email: string, password: string) { const { data, error } = await (await client()).auth.signUp({ email, password, options: { emailRedirectTo: back() } }); if (error) throw error; return !data.session }
export async function forgot(email: string) { const { error } = await (await client()).auth.resetPasswordForEmail(email, { redirectTo: back() }); if (error) throw error }
export async function newPassword(password: string) { const { error } = await (await client()).auth.updateUser({ password }); if (error) throw error; setCloud({ recover: false }) }
/** Signs out and takes the planner off this device. False if something could not be saved to the account first. */
export async function signOut(anyway = false) {
  if (!anyway) { if (storageReadProblem()) return false; await going; await sync(); if (link()?.user === user && unsaved()) return false }
  await turnOff(rpc).catch(() => {}); told = ''
  user = null; clearTimeout(soon)
  await (await client()).auth.signOut({ scope: 'local' }).catch(() => {}); wipe(); setCloud({ email: null, choose: null, state: 'ok', error: '' }); return true
}
/** Signs out but leaves this browser's planner as it is. */
export async function cancelJoin() { user = null; await (await client()).auth.signOut({ scope: 'local' }).catch(() => {}); setCloud({ email: null, choose: null }) }
