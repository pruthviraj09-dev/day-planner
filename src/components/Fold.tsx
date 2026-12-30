'use client'
import { useSyncExternalStore } from 'react'
import { Sym, type SymName } from './Sym'

const Q = '(max-width:860px)'
export const useSmall = () => useSyncExternalStore(f => { const m = matchMedia(Q); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, () => matchMedia(Q).matches, () => false)
/** On a phone a panel becomes one row that opens on tap. On a bigger screen it is simply there. */
export function Fold({ n, t, line, children }: { n: SymName; t: string; line: string; children: React.ReactNode }) {
  return useSmall() ? <details className="panel fold"><summary><Sym n={n} size={22} /><b>{t}</b><span className="soft">{line}</span></summary>{children}</details> : <>{children}</>
}
