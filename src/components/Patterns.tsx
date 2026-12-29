'use client'
import { noted, patterns, WANT } from '@/lib/patterns'
import { Me } from './Me'
import { Sym } from './Sym'

/** Links between sleep, mood, money and habits. */
export function PatternCard() {
  const l = patterns(), n = noted()
  return <section className="panel"><h2 className="with"><Sym n="tip" size={24} />What goes together</h2><p className="soft">From your last 90 days. These things happen together, which does not prove that one causes the other.</p>
    {l.length ? <ul className="faults pats">{l.map(p => <li key={p.id} className={p.good ? 'fine' : ''}><span aria-hidden="true">{p.e}</span><div><b>{p.title}</b><p className="soft">{p.detail}</p>{p.tip && <p>{p.tip}</p>}</div></li>)}</ul>
      : <div className="nopat"><Me p="study" /><div><p><b>{n.every(x => x[1] >= WANT) ? 'No clear pattern yet.' : 'I need a little more to go on.'}</b> {n.every(x => x[1] >= WANT) ? 'Your days do not show a link that I can be sure of. I keep looking.' : 'After about two weeks of notes I can start to see links.'}</p><ul>{n.map(([t, x]) => <li key={t}><span>{t}</span><div className="toward"><i style={{ width: `${Math.min(100, x / WANT * 100)}%` }} /></div><b>{Math.min(x, WANT)} of {WANT}</b></li>)}</ul></div></div>}</section>
}
