'use client'
import { useState } from 'react'
import type { Glance, Insight } from '@/lib/money-insights'
import { money } from '@/lib/money'
import type { Pose } from '@/lib/me'
import { Me } from './Me'
import { Sym } from './Sym'
import styles from './MoneyInsights.module.css'

const FIRST = 6, R = 2 * Math.PI * 15
const FACE: Record<string, Pose> = { 'Budget recovery': 'umbrella', 'Payday briefing': 'party', 'Goal reached': 'trophy', 'Coming up': 'plan', 'Category limits': 'detective', 'Daily allowance': 'coffee', 'Monthly story': 'read' }
/** The tiny picture on a card. The number and the words beside it say the same, so it is hidden from screen readers. */
function Doodle({ look: g }: { look: Glance }) {
  if (g.used != null) return <span className={styles.battery} data-low={g.used >= 80}><i style={{ width: `${100 - g.used}%` }} /></span>
  if (g.pct != null) return <svg className={styles.ring} viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" /><circle cx="20" cy="20" r="15" strokeDasharray={`${Math.min(100, g.pct) / 100 * R} ${R}`} /></svg>
  if (g.bars) { const top = Math.max(1, ...g.bars.map(x => x[1])); return <span className={styles.bars}>{g.bars.map(([t, v]) => <span key={t}><small>{t}</small><i style={{ width: `${v / top * 100}%` }} /></span>)}</span> }
  if (g.parts) { const l = g.parts.filter(x => x[1] > 0), all = l.reduce((s, x) => s + x[1], 0) || 1; return <span className={styles.parts}>{l.map(([t, v]) => <span key={t} data-part={t} style={{ flexGrow: v / all }}><i /><small>{t}</small></span>)}</span> }
  if (g.days) { const top = Math.max(1, ...g.days); return <span className={styles.days}>{g.days.map((v, i) => <span key={i} data-top={v === top}><i style={{ height: `${Math.max(6, v / top * 100)}%` }} /><small>{'SMTWTFS'[i]}</small></span>)}</span> }
  if (g.range) return <span className={styles.range}><i /><span><small>{money(g.range[0])}</small><small>{money(g.range[2])}</small></span></span>
  if (g.pile) return <span className={styles.pile}>{Array.from({ length: Math.min(g.pile, 9) }, (_, i) => <i key={i} />)}{g.pile > 9 && <small>+{g.pile - 9}</small>}</span>
  return null
}
/** One finding: a number, a few words and a picture. A tap turns it over to the full sentence. */
function Card({ x, lead }: { x: Insight; lead?: boolean }) {
  const [back, setBack] = useState(false), g = x.look
  return <li className={lead ? styles.lead : undefined}><button aria-expanded={back} onClick={() => setBack(!back)}>
    {back ? <span className={styles.back} key="back"><b>{x.title}</b><span>{x.detail}</span></span>
      : <span className={styles.front} key="front">{lead ? <Me p={FACE[x.title] ?? 'money'} /> : <span className={styles.e} aria-hidden="true">{g.e}</span>}
        <span className={styles.say}><strong>{g.big}</strong><span>{g.small}</span></span><span className={styles.doodle} aria-hidden="true"><Doodle look={g} /></span></span>}
  </button></li>
}
export function MoneyInsights({ insights, guidance }: { insights: Insight[]; guidance: Insight[] }) {
  const [all, setAll] = useState(false), l = [...guidance, ...insights], shown = all ? l : l.slice(0, FIRST)
  return <section className={`panel ${styles.insights}`} aria-labelledby="money-insights-heading">
    <h2 id="money-insights-heading">Spending insights</h2>
    {l.length > 0 && <><p className="soft small">Tap a card to turn it over.</p><ul className={styles.wall}>{shown.map((x, i) => <Card key={x.title} x={x} lead={!i && guidance.length > 0} />)}</ul></>}
    {l.length > FIRST && <button className="quiet gapt" aria-expanded={all} onClick={() => setAll(!all)}><Sym n="tip" />{all ? 'Show fewer' : `${l.length - FIRST} more`}</button>}
    {!insights.length && <p className="soft gapt">Record an expense or add a recurring bill to see your spending patterns.</p>}
  </section>
}
