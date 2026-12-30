'use client'
import { useState } from 'react'
import { fmt } from '@/lib/time'
import { change, cheer } from '@/lib/store'
import { money } from '@/lib/money'
import { fund, setFund } from '@/lib/fund'
import { Me } from './Me'
import { Sym } from './Sym'

const digits = (v: string) => v.replace(/\D/g, '').slice(0, 9), nice = (n: number) => n >= 100 ? '100+' : n >= 10 ? String(Math.round(n)) : String(Math.floor(n * 10) / 10), GOALS = [3, 6, 12]
export const fundLine = () => { const f = fund(); return f.months == null || !f.have ? 'Not set' : `${nice(f.months)} months` }
/** How long the savings would last without a salary. */
export function FundCard() {
  const f = fund(), [edit, setEdit] = useState(false), [v, setV] = useState(''), l = f.living, full = f.months != null && f.months >= f.goal, form = edit || !f.p && !(f.pig && f.inPig)
  const save = (e: React.FormEvent) => { e.preventDefault(); const p = +v; if (!v) return; change(() => setFund({ p }), 'Your emergency fund is noted.'); setEdit(false); if (p > f.p) cheer('That umbrella just got bigger. ☂️', 'umbrella') }
  return <section className="panel fundcard"><div className="head"><h2 className="with"><Sym n="umbrella" size={24} />Emergency fund</h2></div>
    <div className="fundtop"><Me p={full ? 'calm' : 'umbrella'} className="wface" /><div>{f.months != null && f.have > 0 ? <><p><strong className="big">{nice(f.months)}</strong> {nice(f.months) === '1' ? 'month' : 'months'}</p><p className="soft">without a salary, living like you do now{f.until ? `. That is until about ${fmt(f.until, { month: 'long', year: 'numeric' })}` : ''}.</p></> : <p className="soft">{l ? 'How long could you live on your savings if no salary came? Tell me what you have put aside.' : 'Note what you spend for 3 days, or add your bills. Then I can tell you how long your savings would last.'}</p>}</div></div>
    {f.months != null && <div className="boxes" role="img" aria-label={`${nice(f.months)} of ${f.goal} months`} style={{ gridTemplateColumns: `repeat(${f.goal},1fr)` }}>{Array.from({ length: f.goal }, (_, i) => <span key={i}><i style={{ width: `${Math.max(0, Math.min(1, f.months! - i)) * 100}%` }} /></span>)}</div>}
    {l && f.have > 0 && <p>{full ? 'Your goal is reached. Whatever happens, you have time.' : `${money(f.short)} more for ${f.goal} months.${f.wait ? ` With the ${money(f.save)} from your payday plan, that takes ${f.wait === 1 ? 'one more payday' : `${f.wait} paydays`}.` : ''}`}{f.tight != null && f.tight - f.months! >= .1 ? ` With only food, home, health and travel, it lasts ${nice(f.tight)} months.` : ''}</p>}
    {form ? <form className="spendform fundform" onSubmit={save}><input inputMode="numeric" aria-label="Savings for emergencies" value={v} placeholder="Savings for emergencies" onChange={e => setV(digits(e.target.value))} /><button className="main" disabled={!v}><Sym n="save" />Save</button></form>
      : <button className="quiet gapt" onClick={() => { setV(f.p ? String(f.p) : ''); setEdit(true) }}>Change the amount</button>}
    <div className="row lens" role="group" aria-label="Your goal">{GOALS.map(g => <button key={g} aria-pressed={f.goal === g} onClick={() => setFund({ goal: g })}>{g} months</button>)}</div>
    {(f.inPig > 0 || f.pig) && <label className="check gapt"><input type="checkbox" checked={f.pig} onChange={e => setFund({ pig: e.target.checked })} /><span>Count the {money(f.inPig)} in my piggy bank too</span></label>}
    {l && <p className="soft small">{l.from === 'months' ? `You spend about ${money(l.all)} a month. That is from your last ${l.n === 1 ? 'full month' : `${l.n} full months`}` : l.from === 'guess' ? `This month is heading for about ${money(l.all)}. It gets more exact after a full month` : `Only your bills so far, ${money(l.all)} a month. Note your daily expenses to make it real`}. Trips and festivals are left out.</p>}</section>
}
