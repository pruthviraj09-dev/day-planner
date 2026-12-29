'use client'
import { useEffect, useRef, useState } from 'react'
import { fmt, today } from '@/lib/time'
import { setPrefs } from '@/lib/store'
import { monthOf } from '@/lib/buy'
import { comic, comicDays, comicWaiting, NEEDS, type Panel } from '@/lib/comic'
import { srcOf } from '@/lib/me'
import { wearing } from '@/lib/levels'
import { canShare, hand, toBlob } from '@/lib/picture'
import { Me } from './Me'
import { Sym } from './Sym'

const INK = '#1b1a1f', PAPER = '#fffaf0', name = (m: string) => fmt(m + '-01', { month: 'long' })
/** The same four panels as one picture. */
async function draw(m: string, l: Panel[]): Promise<Blob> {
  const W = 1080, H = 1350, c = document.createElement('canvas'), g = c.getContext('2d')!, css = getComputedStyle(document.documentElement), head = css.getPropertyValue('--head') || 'sans-serif', body = css.getPropertyValue('--body') || 'sans-serif'; c.width = W; c.height = H
  await document.fonts.ready
  const wrap = (t: string, max: number, most: number) => { const out: string[] = []; let row = ''; for (const w of t.split(' ')) { const n = row ? row + ' ' + w : w; if (g.measureText(n).width <= max || !row) row = n; else { out.push(row); row = w } } out.push(row); if (out.length > most) { out.length = most; out[most - 1] = out[most - 1].slice(0, -1) + '…' } return out.map(r => { while (g.measureText(r).width > max && r.length > 2) r = r.slice(0, -2) + '…'; return r }) }
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `800 84px ${head}`; g.fillText(`My ${name(m)}`, 40, 106); g.textAlign = 'right'; g.font = `600 34px ${body}`; g.fillText('in four panels', W - 40, 102)
  const w = 490, h = 580
  for (const [i, p] of l.entries()) {
    const x = 40 + (i % 2) * (w + 20), y = 140 + Math.floor(i / 2) * (h + 20), me = new Image(); me.src = srcOf(p.pose, wearing()); await me.decode()
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, 16); g.clip(); g.fillStyle = p.bg; g.fillRect(x, y, w, h); g.fillStyle = '#1b1a1f1c'; for (let a = 0; a < w / 16; a++) for (let b = 0; b < h / 16; b++) { g.beginPath(); g.arc(x + a * 16 + (b % 2) * 8, y + b * 16, 1 + 4 * b / (h / 16), 0, 7); g.fill() }
    g.font = `500 25px ${body}`; const line = wrap(p.line, w - 44, 3), foot = line.length * 32 + 28, mh = 265, mw = me.width / me.height * mh; g.drawImage(me, x + w - mw - 14, y + h - foot - mh, mw, mh)
    g.fillStyle = PAPER; g.fillRect(x, y + h - foot, w, foot); g.fillStyle = INK; g.fillRect(x, y + h - foot, w, 5); g.textAlign = 'left'; line.forEach((r, n) => g.fillText(r, x + 22, y + h - foot + 42 + n * 32))
    g.font = `700 24px ${body}`; const tw = g.measureText(p.tag).width; g.fillStyle = INK; g.fillRect(x, y, tw + 36, 46); g.fillStyle = PAPER; g.fillText(p.tag, x + 18, y + 32)
    g.fillStyle = INK; g.font = `800 44px ${head}`; const big = wrap(p.big, w - 40, 2); big.forEach((r, n) => g.fillText(r, x + 20, y + 98 + n * 46))
    g.font = `600 26px ${body}`; const say = wrap(p.say, 200, 4), by = y + 126 + big.length * 46 - 20, bw = Math.max(...say.map(r => g.measureText(r).width)) + 36, bh = say.length * 32 + 26
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.roundRect(x + 18, by, bw, bh, 22); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + bw - 34, by + bh - 2); g.lineTo(x + bw + 6, by + bh + 34); g.lineTo(x + bw - 8, by + bh - 6); g.fill(); g.beginPath(); g.moveTo(x + bw - 34, by + bh); g.lineTo(x + bw + 6, by + bh + 34); g.lineTo(x + bw - 6, by + bh - 5); g.stroke()
    g.fillStyle = INK; say.forEach((r, n) => g.fillText(r, x + 36, by + 40 + n * 32)); g.restore()
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.roundRect(x, y, w, h, 16); g.stroke()
  }
  return toBlob(c)
}
export function Comic({ m }: { m: string }) {
  const l = comic(m), [busy, setBusy] = useState(false)
  if (!l) { const n = comicDays(m); return <div className="nocomic"><Me p="study" /><p><b>Your comic is still empty.</b> Mark at least three things on {NEEDS} days and I start drawing. You have {n} of {NEEDS}.</p></div> }
  const go = async (share: boolean) => { setBusy(true); await hand(() => draw(m, l), `my-${m}.png`, share); setBusy(false) }
  return <><div className="comic">{l.map(p => <figure key={p.id} style={{ background: p.bg }}><h3>{p.tag}</h3><b className="cbig">{p.big}</b><p className="csay">{p.say}</p><Me p={p.pose} /><figcaption>{p.line}</figcaption></figure>)}</div>
    <div className="row gapt">{canShare() && <button className="main" disabled={busy} onClick={() => go(true)}><Sym n="up" />Share it</button>}<button className={canShare() ? 'quiet' : 'main'} disabled={busy} onClick={() => go(false)}><Sym n="down" />Save as a picture</button></div></>
}
/** At the top of the monthly report. */
export const ComicCard = ({ m }: { m: string }) => <section className="panel"><h2 className="with"><Sym n="colour" size={24} />{name(m)} in four panels{m === monthOf(today()) ? ', so far' : ''}</h2><Comic m={m} /></section>
/** On Today in the first week of a month. */
export function ComicReady() {
  const m = comicWaiting(), [open, setOpen] = useState<string | null>(null), ref = useRef<HTMLDialogElement>(null); useEffect(() => { if (open) { ref.current?.showModal(); ref.current?.scrollTo(0, 0) } }, [open])
  if (open) return <dialog ref={ref} className="wide" onClose={() => { setPrefs({ comic: open }); setOpen(null) }} onClick={e => { if (e.target === ref.current) ref.current?.close() }}><h2 className="with"><Sym n="colour" size={24} />Your {name(open)} in four panels</h2><Comic m={open} /><div className="row gapt"><button className="quiet" onClick={() => ref.current?.close()}>Close</button><span className="soft small">It stays in Stats, Monthly report.</span></div></dialog>
  if (!m) return null
  return <section className="strip"><Me p="laughing" className="face tall" /><p><b>Your {name(m)} is now a comic</b><span className="soft">Your best day, your worst day and the funniest miss.</span></p><div className="row"><button className="main" onClick={() => setOpen(m)}><Sym n="colour" />Read it</button><button className="quiet" onClick={() => setPrefs({ comic: m })}>Not now</button></div></section>
}
