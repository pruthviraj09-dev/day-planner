import { add, today, uid } from './time'
import { put, saved } from './store'

/* The cooling-off shelf: something big waits here for a few days before you decide. It does not count for the budget meanwhile. */
export type Cool = { id: string; t: string; p: number; /** the day it was put there */ k: string }
export const WAIT = 3
export const shelf = (): Cool[] => saved<Cool[]>('shelf') ?? []
export const cool = (t: string, p: number) => put('shelf', { items: [...shelf(), { id: uid(), t: t.trim(), p, k: today() }] })
export const offShelf = (id: string) => put('shelf', { items: shelf().filter(x => x.id !== id) })
export const until = (x: Cool) => add(x.k, WAIT)
export const cooled = () => shelf().filter(x => until(x) <= today())
