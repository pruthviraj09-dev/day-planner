import { today, uid } from './time'
import { put, saved } from './store'

/** A note to yourself, delivered on day `k`. */
export type Letter = { id: string; t: string; k: string; /** the day it was written */ from: string; read?: boolean }
export const letters = (): Letter[] => saved<Letter[]>('letters') ?? []
const set = (items: Letter[]) => put('letters', { items })
export const write = (t: string, k: string) => set([...letters(), { id: uid(), t: t.trim(), k, from: today() }])
export const tear = (id: string) => set(letters().filter(l => l.id !== id))
export const readIt = (id: string) => set(letters().map(l => l.id === id ? { ...l, read: true } : l))
export const arrived = () => letters().filter(l => !l.read && l.k <= today()).sort((a, b) => a.k.localeCompare(b.k))
export const onTheWay = () => letters().filter(l => !l.read && l.k > today()).sort((a, b) => a.k.localeCompare(b.k))
