'use client'
import { useState } from 'react'
import { fmt } from '@/lib/time'
import { change, cheer } from '@/lib/store'
import { inDays, money, next, perMonth, stopBill, type Bill } from '@/lib/money'
import { answer, nos, openCase } from '@/lib/detective'
import { Me } from './Me'

/** He looks into one subscription at a time. */
export function Detective() {
  const [held, setHeld] = useState<Bill | null>(null), b = held ?? openCase(); if (!b) return null
  const year = perMonth([b]) * 12, n = held ? nos(b.id) : 0
  return <div className="case"><Me p="detective" /><div><h3>{held ? 'Case closed?' : 'The case of the quiet subscription'}</h3>
    {held ? <p>{n > 1 ? `That is ${n} times in a row. ` : ''}{b.t} takes <b>{money(year)}</b> a year. Still worth it?</p> : <p>{b.t} costs {money(b.p)} and renews {inDays(next(b)!.k).startsWith('in ') ? inDays(next(b)!.k) : `on ${fmt(next(b)!.k, { day: 'numeric', month: 'long' })}`}. Did you use it in the last month?</p>}
    <div className="row">{held ? <><button className="main" onClick={() => { setHeld(null); change(() => stopBill(b.id), `${b.t} no longer counts here. Cancel it with ${b.t} itself too.`); cheer(`Case closed. ${money(year)} a year saved. 🔎`, 'detective') }}>Stop it</button><button className="quiet" onClick={() => setHeld(null)}>Keep it for now</button></>
      : <><button className="main" onClick={() => { answer(b.id, true); cheer('Good, then it earns its place. 🔎', 'detective') }}>Yes, I did</button><button className="quiet" onClick={() => { setHeld(b); answer(b.id, false) }}>Not really</button></>}</div></div></div>
}
