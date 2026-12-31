import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { EXAMPLE, reset } from './store'
import { addSpend, setBudget } from './money'
import { safe } from './budget'
import { moneyInsights } from './money-insights'

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); vi.setSystemTime(new Date(2027, 0, 12, 12)); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('every finding keeps its full sentence and also has a short look', () => {
  expect(moneyInsights(safe()).insights).toEqual([])
  setBudget(32000); addSpend('Coffee', 123); addSpend('Lunch', 100)
  const { insights, guidance } = moneyInsights(safe()), at = (t: string) => [...insights, ...guidance].find(x => x.title === t)!
  expect(at('Top expense name').detail).toMatch(/^Coffee totals .*123 across 1 recorded payment this month\.$/); expect(at('Top expense name').look).toMatchObject({ pile: 1 })
  expect(at('Small purchases').look).toMatchObject({ pile: 2, small: 'from 2 little buys' }); expect(at('Spending mix').look).toMatchObject({ big: '100%', parts: [['Needs', 223], ['Fun', 0], ['Other', 0]] })
  expect(at('Daily allowance').look).toMatchObject({ small: 'left for today' }); expect(at('Daily allowance').look.used).toBeGreaterThan(0)
  for (const x of [...insights, ...guidance]) { expect(x.detail.length).toBeGreaterThan(20); expect(x.look.big && x.look.small && x.look.e).toBeTruthy(); expect(x.look.small.length).toBeLessThan(60) }
})
