'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { setPrefs } from '@/lib/store'
import { hasStory, nature, story, storyWaiting, storyYear, summary, yearFacts } from '@/lib/story'
import { srcOf } from '@/lib/me'
import { wearing } from '@/lib/levels'
import { canShare, hand, toBlob } from '@/lib/picture'
import { Me } from './Me'
import { Sym } from './Sym'

const TIME = 7000
/** The last card as a picture. */
async function draw(y: number, withMoney: boolean): Promise<Blob> {
  const f = yearFacts(y), W = 1080, H = 1920, c = document.createElement('canvas'), g = c.getContext('2d')!, css = getComputedStyle(document.documentElement), head = css.getPropertyValue('--head') || 'sans-serif', body = css.getPropertyValue('--body') || 'sans-serif'; c.width = W; c.height = H
  await document.fonts.ready
  g.fillStyle = '#8accf3'; g.fillRect(0, 0, W, H); [['#ffc22e', 700], ['#fffaf0', 420]].forEach(([k, r]) => { g.fillStyle = k as string; g.beginPath(); g.arc(W / 2, 640, r as number, 0, 7); g.fill() })
  const me = new Image(); me.src = srcOf(nature(f).pose, wearing()); await me.decode(); const h = 700, w = me.width / me.height * h; g.drawImage(me, (W - w) / 2, 1000 - h, w, h)
  g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(60, 1000, W - 120, 860, 48); g.fill()
  g.fillStyle = '#1b1a1f'; g.textBaseline = 'alphabetic'; g.font = `700 150px ${head}`; g.textAlign = 'center'; g.fillText(`My ${y}`, W / 2, 210)
  const l = summary(f, withMoney), step = Math.min(110, 760 / l.length)
  const fit = (t: string, max: number) => { while (g.measureText(t).width > max && t.length > 2) t = t.slice(0, -2).trimEnd() + '…'; return t }
  l.forEach(([a, b], i) => { const Y = 1000 + 50 + step * (i + .6); g.textAlign = 'left'; g.fillStyle = '#5d584f'; g.font = `500 40px ${body}`; g.fillText(a, 120, Y); g.textAlign = 'right'; g.fillStyle = '#1b1a1f'; g.font = `700 48px ${head}`; g.fillText(fit(b, 520), W - 120, Y) })
  return toBlob(c)
}
export function Story({ y, close }: { y: number; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [cards] = useState(() => story(y)), [i, setI] = useState(0), [stop, setStop] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches), [held, setHeld] = useState(false), [cash, setCash] = useState(false), down = useRef<{ x: number; t: number } | null>(null)
  const c = cards[i], end = i === cards.length - 1, still = stop || held || end, go = useCallback((n: number) => setI(x => Math.min(cards.length - 1, Math.max(0, x + n))), [cards.length])
  useEffect(() => { ref.current?.showModal(); cards.forEach(x => { new Image().src = srcOf(x.pose, wearing()) }) }, [cards])
  useEffect(() => { setPrefs({ story: y }) }, [y])
  const share = async (send: boolean) => { if (!await hand(() => draw(y, cash), `my-${y}.png`, send)) close() }, able = canShare()
  const list = c.id === 'sum' ? summary(yearFacts(y), cash) : c.list
  return <dialog ref={ref} className="story" aria-label={`Your ${y}`} style={{ background: c.bg, color: c.ink }} onClose={close} onKeyDown={e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}>
    <div className="sticks" aria-hidden="true">{cards.map((x, n) => <i key={x.id}>{n < i ? <b className="full" /> : n === i ? <b key={i} className={end ? 'full' : 'run'} style={{ animationDuration: `${TIME}ms`, animationPlayState: still ? 'paused' : 'running' }} onAnimationEnd={() => go(1)} /> : null}</i>)}</div>
    <div className="ctop"><span>{i + 1} of {cards.length}</span>{!end && <button onClick={() => setStop(!stop)} aria-label={stop ? 'Play' : 'Pause'}>{stop ? <Sym n="play" size={24} /> : <span className="pause" />}</button>}<button aria-label="Close" onClick={() => ref.current?.close()}><Sym n="x" size={24} /></button></div>
    <div className="face2" key={c.id} onPointerDown={e => { if ((e.target as HTMLElement).closest('button,label')) return; down.current = { x: e.clientX, t: Date.now() }; setHeld(true) }} onPointerCancel={() => { down.current = null; setHeld(false) }} onPointerLeave={() => setHeld(false)}
      onPointerUp={e => { setHeld(false); const d = down.current; down.current = null; if (!d) return; const by = e.clientX - d.x; if (Math.abs(by) > 40) go(by < 0 ? 1 : -1); else if (Date.now() - d.t < 350) go(e.clientX < innerWidth * .3 ? -1 : 1) }}>
      <div className="rings" aria-hidden="true"><i /><i /><i /></div><Me p={c.pose} className="hero2" />
      <div className="words" aria-live="polite"><p>{c.small}</p><h2 className={c.big.length > 16 ? 'long' : ''}>{c.big}</h2>{c.line && <p>{c.line}</p>}{list && <ol>{list.map(([a, b]) => <li key={a}><span>{a}</span><b>{b}</b></li>)}</ol>}
        {end && <><div className="row">{able && <button className="main" onClick={() => share(true)}><Sym n="up" />Share it</button>}<button className={able ? 'quiet' : 'main'} onClick={() => share(false)}><Sym n="down" />Save as a picture</button><button className="quiet" onClick={() => setI(0)}><Sym n="repeat" />Again</button></div>
          {yearFacts(y).spent.total > 0 && <label className="check"><input type="checkbox" checked={cash} onChange={e => setCash(e.target.checked)} /><span>Show what I spent on the picture</span></label>}</>}</div></div>
    <div className="cnav"><button aria-label="Card before" disabled={!i} onClick={() => go(-1)}><Sym n="prev" size={26} /></button><button aria-label="Next card" disabled={end} onClick={() => go(1)}><Sym n="next" size={26} /></button></div>
  </dialog>
}
/** On Today, from 20 December to the end of January. */
export function StoryReady() {
  const [open, setOpen] = useState<number | null>(null), y = storyWaiting()
  if (open) return <Story y={open} close={() => setOpen(null)} />
  if (!y) return null
  return <section className="strip storystrip"><Me p="party" className="face tall" /><p><b>Your {y} story is here!</b><span className="soft">Your streaks, your favourites and who you were this year.</span></p><div className="row"><button className="main" onClick={() => setOpen(y)}><Sym n="play" />Watch it</button><button className="quiet" onClick={() => setPrefs({ story: y })}>Not now</button></div></section>
}
/** In Stats, any time. */
export function StoryCard() {
  const [open, setOpen] = useState<number | null>(null), y = storyYear() ?? new Date().getFullYear()
  return <section className="panel head storycard"><div><h2 className="with"><Sym n="play" size={24} />Your {y} story</h2><p className="soft">{hasStory(y) ? 'The whole year in a few cards, with a picture to share at the end.' : 'Finish a few things and it will start to fill.'}</p></div><button className="main" disabled={!hasStory(y)} onClick={() => setOpen(y)}>Watch it</button>{open && <Story y={open} close={() => setOpen(null)} />}</section>
}
