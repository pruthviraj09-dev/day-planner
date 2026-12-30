'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { change, cheer, plan, say } from '@/lib/store'
import { useStore } from '@/lib/use-store'
import { cancelJoin, choose, cloud, explain, forgot, newPassword, online, setCloud, signIn, signOut, signUp, sync } from '@/lib/cloud'
import { download, restore, unpack } from '@/lib/backup'
import { unsaved } from '@/lib/sync'
import { useTick } from './hooks'
import { Me } from './Me'
import { Sym } from './Sym'

function Box({ children, close, className }: { children: React.ReactNode; close?: () => void; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal() }, [])
  return <dialog ref={ref} className={className} onCancel={e => { if (!close) e.preventDefault() }} onClose={close} onClick={e => { if (e.target === ref.current) close?.() }}>{children}</dialog>
}
const COPY = { in: ['Welcome back!', 'Sign in', 'hi'], up: ['Make your account', 'Create account', 'party'], forgot: ['Forgot it? It happens.', 'Send me a link', 'wink'] } as const
function SignIn() {
  const [mode, setMode] = useState<keyof typeof COPY>('in'), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [sent, setSent] = useState(''), [busy, setBusy] = useState(false), go = (m: keyof typeof COPY) => { setMode(m); setErr(''); setSent('') }
  const close = () => setCloud({ open: false })
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      if (mode === 'forgot') { await forgot(email.trim()); setSent('If there is an account with this email, a link is on its way. Open it on this device.') }
      else if (mode === 'up') { if (await signUp(email.trim(), pw)) { setMode('in'); setSent('Almost there. Open the link in the email we sent you, then sign in here.') } }
      else await signIn(email.trim(), pw)
    } catch (x) { setErr(explain(x)) }
    setBusy(false)
  }
  const [title, act, face] = COPY[mode]
  return <Box close={close} className="acct"><Me p={face} /><form onSubmit={send}><h2>{title}</h2><p className="soft">{mode === 'forgot' ? 'I will email you a link to set a new password.' : 'Your planner will be the same on your phone and your computer.'}</p>
    <label>Email<input type="email" required autoComplete="email" autoFocus value={email} onChange={e => setEmail(e.target.value)} /></label>
    {mode !== 'forgot' && <label>Password<input type="password" required minLength={mode === 'up' ? 8 : undefined} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} />{mode === 'up' && <span className="soft">At least 8 characters.</span>}</label>}
    {err && <p className="hot" role="alert">{err}</p>}{sent && <p className="tip" role="status">{sent}</p>}
    <div className="row"><button className="main" disabled={busy}><Sym n="user" />{busy ? 'One moment…' : act}</button><button type="button" className="quiet" onClick={close}>Close</button></div>
    <div className="row links">{mode !== 'in' && <button type="button" onClick={() => go('in')}>I have an account</button>}{mode !== 'up' && <button type="button" onClick={() => go('up')}>Create an account</button>}{mode === 'in' && <button type="button" onClick={() => go('forgot')}>Forgot password</button>}</div>
  </form></Box>
}
function NewPassword() {
  const [pw, setPw] = useState(''), [err, setErr] = useState('')
  return <Box className="acct"><Me p="wink" /><form onSubmit={async e => { e.preventDefault(); try { await newPassword(pw); say('Your new password is saved.') } catch (x) { setErr(explain(x)) } }}><h2>Choose a new password</h2>
    <label>New password<input type="password" required minLength={8} autoFocus autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /><span className="soft">At least 8 characters.</span></label>{err && <p className="hot" role="alert">{err}</p>}
    <div className="row"><button className="main"><Sym n="save" />Save</button></div></form></Box>
}
function Choose() {
  const busy = cloud.state === 'busy'
  return <Box className="acct"><Me p="smirk" /><div className="stack"><h2>There are two planners</h2><p>Your account already has one, and this device has one too. Which should I use?</p>
    {cloud.state !== 'ok' && cloud.error && <p className="hot" role="alert">{cloud.error}</p>}
    <div className="opts"><button className="main" disabled={busy} onClick={() => choose(false)}>Use the one from my account<small>What is only on this device is removed.</small></button>
      <button className="quiet" disabled={busy} onClick={() => choose(true)}>Put both together<small>Lists are joined. Where they differ, the account wins.</small></button></div>
    <div className="row links"><button onClick={() => download()}>Download a backup first</button><button onClick={cancelJoin}>Cancel and sign out</button></div></div></Box>
}
/** The windows about the account, on any page. */
export function AccountWindows() { return cloud.recover ? <NewPassword /> : cloud.choose ? <Choose /> : cloud.open ? <SignIn /> : null }

export function Restore({ children }: { children: React.ReactNode }) {
  const [preview, setPreview] = useState<{ name: string; data: Record<string, object> } | null>(null)
  const readFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const d = unpack(await f.text()); if (!d) return say('This backup is invalid or uses an unsupported version. Nothing was changed.')
      setPreview({ name: f.name, data: d })
    } catch { say('Could not read the backup. Nothing was changed.') }
  }
  return <><label className="quiet file"><input type="file" accept="application/json,.json" onChange={e => { void readFile(e.target.files?.[0]); e.target.value = '' }} />{children}</label>
    {preview && createPortal(<Box close={() => setPreview(null)} className="acct"><div className="stack"><h2>Restore this backup?</h2><p>{preview.name}</p><p>{Object.keys(preview.data).length} saved records, including {Object.keys(preview.data).filter(k => k.startsWith('d-')).length} days. This replaces the current planner and will sync the replacement to your account.</p><p>A backup of the current planner will be downloaded first.</p><div className="row"><button className="main" onClick={() => { download('day-planner-before-restore'); change(() => restore(preview.data), 'Your backup is back in place.'); setPreview(null); cheer('Everything is back where it was. 🎉', 'party') }}>Restore backup</button><button className="quiet" onClick={() => setPreview(null)}>Cancel</button></div></div></Box>, document.body)}</>
}

/** For the first visit: you may already have a planner somewhere else. */
export const Already = () => <p className="row already">{online && !cloud.email && <button type="button" className="quiet" onClick={() => setCloud({ open: true })}><Sym n="user" />I already have an account</button>}{cloud.email && <span className="soft">Signed in as {cloud.email}</span>}<Restore><Sym n="up" />Open a backup</Restore></p>

type Install = Event & { prompt: () => Promise<void> }
let offer: Install | null = null
if (typeof addEventListener === 'function') addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e as Install })
const ago = (t: number) => { const m = Math.floor((Date.now() - t) / 60e3); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : 'a while ago' }
export function AccountCard() {
  useStore(); useTick(20e3)
  const [sure, setSure] = useState(false), n = unsaved(), c = cloud, inApp = matchMedia('(display-mode: standalone)').matches, apple = /iPhone|iPad/.test(navigator.userAgent)
  const leave = async (anyway = false) => { if (await signOut(anyway)) say('Signed out. Your planner is safe in your account.'); else setSure(true) }
  return <div className="stack">
    <div><h2>Your account</h2>{!online ? <p className="soft">Not set up yet, so everything is saved only in this browser. The README explains how to add Supabase.</p>
      : c.email ? <><p className="syncline" role="status"><Sym n={c.state === 'ok' ? 'cloud' : c.state === 'busy' ? 'repeat' : 'nocloud'} size={24} /><span><b>{c.email}</b><span className={c.state === 'error' ? 'hot' : 'soft'}>{c.state === 'busy' ? 'Saving…' : c.state === 'offline' ? `No connection. ${n ? 'Your changes are kept here and saved later.' : 'I will check again soon.'}` : c.state === 'error' ? c.error : n ? 'Saving soon…' : `Everything is saved, checked ${ago(c.at)}.`}</span></span></p>
        {sure ? <><p className="hot gapt" role="alert">{n} {n === 1 ? 'change is' : 'changes are'} not saved to your account yet. Signing out now loses {n === 1 ? 'it' : 'them'}.</p><div className="row gapt"><button className="main" onClick={() => setSure(false)}>Stay signed in</button><button className="quiet" onClick={() => leave(true)}>Sign out anyway</button></div></>
          : <div className="row gapt"><button className="quiet" disabled={c.state === 'busy'} onClick={() => sync()}><Sym n="repeat" />Check now</button><button className="quiet" onClick={() => leave()}><Sym n="out" />Sign out</button></div>}<p className="soft gapt">Signing out takes the planner off this device. It stays in your account.</p></>
      : <><p className="soft">{plan() ? 'Sign in to have the same planner on your phone and your computer. What is here now moves into your account.' : ''}</p><button className="main gapt" onClick={() => setCloud({ open: true })}><Sym n="user" />Sign in or create an account</button></>}</div>
    <div><h2>On your phone</h2>{inApp ? <p className="soft">You are using it as an app. Nice!</p> : apple ? <p className="soft">In Safari, tap Share, then “Add to Home Screen”. Open it from there and sign in.</p> : <><p className="soft">Open this page on your phone, then choose “Add to Home screen” or “Install app” in the browser menu.</p>{offer && <button className="quiet gapt" onClick={() => offer?.prompt()}><Sym n="phone" />Install on this device</button>}</>}</div>
    <div><h2>Backup</h2><p className="soft">One file with everything in it. Opening one replaces what is here, and you can undo that.</p><div className="row gapt"><button className="quiet" onClick={() => download()}><Sym n="down" />Download a backup</button><Restore><Sym n="up" />Open a backup</Restore></div></div>
  </div>
}
