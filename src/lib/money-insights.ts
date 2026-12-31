import { add, date, fmt, today } from './time'
import { lastDay, monthOf } from './buy'
import { CATS, limitsOf, catName, catOf, forecast, safe } from './budget'
import { bag, bills, budgetOf, money, perMonth, pic, unpaid } from './money'
import { entries, monthBefore, type Entry } from './review'
import { landed, owed, splitOf } from './payday'
import { day as plannerDay } from './store'
import { piggy } from './piggy'

/** The same finding at a glance: one number, a few words and at most one tiny picture. The full sentence is in `detail`. */
export type Glance = {
  e: string; big: string; small: string
  /** two amounts next to each other */ bars?: [string, number][]
  /** how a whole splits up */ parts?: [string, number][]
  /** a share from 0 to 100 */ pct?: number
  /** how much of today is used, from 0 to 100 */ used?: number
  /** averages from Sunday to Saturday */ days?: number[]
  /** this many payments */ pile?: number
  /** lowest, likely, highest */ range?: [number, number, number]
}
export type Insight = { title: string; detail: string; look: Glance }
type Guidance = Insight & { summary: string }
const sum = (rows: Entry[]) => rows.reduce((total, row) => total + row.p, 0)
const shortDate = (day: string) => fmt(day, { month: 'short', day: 'numeric' })

function mix(need: number, fun: number, rest: number): Glance {
  const all = need + fun + rest, share = all > 0 ? Math.round(need / all * 100) : 0
  return { e: '🥧', big: `${share}%`, small: 'on things you need', parts: [['Needs', need], ['Fun', fun], ['Other', rest]] }
}
export function moneyInsights(balance: ReturnType<typeof safe>) {
  const day = today()
  const month = monthOf(day)
  const previous = monthBefore(month)
  const rows = entries(month).filter(row => row.d <= day)
  const last = entries(previous)
  const comparableDays = Math.min(+day.slice(8), +lastDay(previous).slice(8))
  const throughCutoff = (row: Entry) => +row.d.slice(8) <= comparableDays
  const prior = last.filter(throughCutoff)
  const current = rows.filter(throughCutoff)
  const monthlyLimits = limitsOf(month)
  const limits = CATS.map(([c]) => ({
    c, limit: monthlyLimits[c] ?? 0,
    spent: sum(rows.filter(row => catOf(row.t, row.kind) === c))
  }))
  const insights: Insight[] = []
  const guidance: Guidance[] = []
  const insight = (title: string, detail: string, look: Glance) => insights.push({ title, detail, look })
  const guide = (title: string, summary: string, detail: string, look: Glance) => guidance.push({ title, summary, detail, look })

  if (prior.length && current.length) {
    const changes = limits.map(category => {
      const matches = (row: Entry) => catOf(row.t, row.kind) === category.c
      const before = sum(prior.filter(matches))
      const currentTotal = sum(current.filter(matches))
      return { ...category, before, change: currentTotal - before }
    }).sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    const top = changes[0]
    if (top?.change) insight('Largest category change', `${catName(top.c)} spending is ${money(Math.abs(top.change))} ${top.change > 0 ? 'higher' : 'lower'} across the first ${comparableDays} days compared with last month.`, { e: top.change > 0 ? '📈' : '📉', big: money(Math.abs(top.change)), small: `${top.change > 0 ? 'more' : 'less'} on ${catName(top.c)} than last month`, bars: [['Last month', top.before], ['Now', top.before + top.change]] })
  }

  const older = monthBefore(previous)
  const periods = [previous, older, monthBefore(older)]
  const cutoff = Math.min(comparableDays, ...periods.map(period => +lastDay(period).slice(8)))
  const dailyThrough = (items: Entry[]) => items.filter(item => item.kind === 'Daily expenses' && +item.d.slice(8) <= cutoff)
  const historical = [last, entries(older), entries(periods[2])].map(dailyThrough).filter((items, index) => {
    if (items.length) return true
    // A completely tracked zero-spend window is a valid zero baseline.
    for (let offset = 0; offset < cutoff; offset++) {
      if (!plannerDay(add(periods[index] + '-01', offset)).noSpend) return false
    }
    return true
  })
  if (historical.length >= 2) {
    const average = historical.reduce((total, items) => total + sum(items), 0) / historical.length
    const current = sum(dailyThrough(rows))
    if (current >= average * 1.25 && average > 0) insight('Above your usual pace',
      `Daily expenses through day ${cutoff} total ${money(current)}, versus ${money(average)} on average through the same day in ${historical.length} recent months with records.`, { e: '🏃', big: money(current - average), small: 'more than usual by now', bars: [['Usual', average], ['Now', current]] })
  }

  if (rows.length) {
    const daily = rows.filter(row => row.kind === 'Daily expenses')
    const labels = new Map<string, { name: string; amount: number; count: number }>()
    for (const row of daily) {
      const key = row.t.trim().toLowerCase()
      const group = labels.get(key) ?? { name: row.t, amount: 0, count: 0 }
      group.amount += row.p
      group.count++
      labels.set(key, group)
    }
    const largest = [...labels.values()].sort((a, b) => b.amount - a.amount)[0]
    if (largest) insight('Top expense name', `${largest.name} totals ${money(largest.amount)} across ${largest.count} recorded ${largest.count === 1 ? 'payment' : 'payments'} this month.`, { e: bag(largest.name), big: money(largest.amount), small: `${largest.name}, your top spend`, pile: largest.count })
    const small = daily.filter(row => balance.budget > 0 && row.p <= balance.budget * .01)
    if (small.length >= 2) insight('Small purchases', `${small.length} purchases at or below 1% of your budget added up to ${money(sum(small))}.`, { e: '🪙', big: money(sum(small)), small: `from ${small.length} little buys`, pile: small.length })
    const byDay = new Map<string, number>()
    for (const row of daily) byDay.set(row.d, (byDay.get(row.d) ?? 0) + row.p)
    const weekdays = Array.from({ length: 7 }, () => ({ count: 0, total: 0, name: '' }))
    for (let k = month + '-01'; k <= day; k = add(k, 1)) {
      if (!byDay.has(k) && !plannerDay(k).noSpend) continue
      const bucket = weekdays[date(k).getDay()]
      bucket.count++
      bucket.name = fmt(k, { weekday: 'long' })
      bucket.total += byDay.get(k) ?? 0
    }
    const ranked = weekdays.filter(bucket => bucket.count >= 2)
      .sort((a, b) => b.total / b.count - a.total / a.count)
    const [peak, second] = ranked
    if (second && peak.total / peak.count > second.total / second.count) {
      insight('Weekday spending pattern', `Among weekdays with at least two logged days, ${peak.name} has the highest average: ${money(peak.total / peak.count)} across ${peak.count} logged days, including confirmed no-spend days.`, { e: '📅', big: peak.name, small: `${money(peak.total / peak.count)} on average`, days: weekdays.map(bucket => bucket.count ? bucket.total / bucket.count : 0) })
    }
    const essentials = sum(rows.filter(row => ['home','health','food','travel'].includes(catOf(row.t, row.kind))))
    const optional = sum(rows.filter(row => ['fun','shop'].includes(catOf(row.t, row.kind))))
    insight('Spending mix', `Food, travel, health and home account for ${money(essentials)}. Fun and shopping account for ${money(optional)}. Other categories account for ${money(sum(rows) - essentials - optional)}.`, mix(essentials, optional, sum(rows) - essentials - optional))
  }

  const recurring = bills().filter(bill => !bill.off && bill.every > 0 && bill.from <= month)
  const largestBill = recurring.sort((a, b) => b.p / b.every - a.p / a.every)[0]
  if (largestBill) insight('Largest recurring cost', `${largestBill.t} averages ${money(largestBill.p / largestBill.every)} per month at its recorded price.`, { e: pic(largestBill.t, largestBill.sub), big: money(largestBill.p / largestBill.every), small: `${largestBill.t}, every month` })
  const subscriptions = recurring.filter(bill => bill.sub)
  if (subscriptions.length) insight('Annual subscription cost', `${money(perMonth(subscriptions) * 12)} per year if your ${subscriptions.length} active ${subscriptions.length === 1 ? 'subscription keeps its current price' : 'subscriptions keep their current prices'}.`, { e: '📺', big: money(perMonth(subscriptions) * 12), small: `a year for ${subscriptions.length} ${subscriptions.length === 1 ? 'subscription' : 'subscriptions'}` })
  const salary = splitOf(month)
  if (salary && salary.salary > 0) insight('Recorded savings rate', `${Math.round(100 * (salary.moved?.save ? salary.save : 0) / salary.salary)}% of this month’s planned salary has been marked as moved to savings.`, { e: '🌱', big: `${Math.round(100 * (salary.moved?.save ? salary.save : 0) / salary.salary)}%`, small: 'of your salary saved', pct: 100 * (salary.moved?.save ? salary.save : 0) / salary.salary })
  const previousBudget = budgetOf(previous)
  if (last.length && previousBudget) {
    const difference = Math.abs(sum(last) - previousBudget)
    insight('Last month’s budget accuracy', `${Math.max(0, Math.round(100 * (1 - difference / previousBudget)))}% match. Recorded spending was ${money(sum(last))} against a budget of ${money(previousBudget)}. The score measures closeness to plan.`, { e: '🎯', big: `${Math.max(0, Math.round(100 * (1 - difference / previousBudget)))}%`, small: 'on target last month', pct: Math.max(0, 100 * (1 - difference / previousBudget)) })
    guide('Monthly story', `Your monthly story is ready.`, `In ${fmt(previous + '-01', { month: 'long' })}, you recorded ${money(sum(last))} against ${money(previousBudget)} planned. ${difference ? `${money(difference)} ${sum(last) > previousBudget ? 'above' : 'below'} plan.` : 'Exactly on plan.'}`, { e: '📖', big: money(sum(last)), small: `spent in ${fmt(previous + '-01', { month: 'long' })}`, bars: [['Planned', previousBudget], ['Spent', sum(last)]] })
  }
  if (last.length && !previousBudget) guide('Monthly story', `Your monthly story is ready.`, `In ${fmt(previous + '-01', { month: 'long' })}, you recorded ${last.length} payments totalling ${money(sum(last))}.`, { e: '📖', big: money(sum(last)), small: `spent in ${fmt(previous + '-01', { month: 'long' })}`, pile: last.length })
  // Match the forecast’s lookback, including the previous month for early-month estimates.
  const lookback = add(day, -13)
  const from = lookback < month + '-01' ? lookback : month + '-01'
  const observed = new Set([...last, ...rows].filter(row => row.kind === 'Daily expenses' && row.d >= from).map(row => row.d))
  const estimate = balance.days > 1 && observed.size >= 3 ? forecast() : null
  if (estimate) {
    const daysLeft = balance.days - 1
    insight('Month-end scenarios', `At the current pace: ${money(estimate.total)}. With daily spending 20% lower or higher for the remaining ${daysLeft} days: ${money(estimate.total - .2 * estimate.pace * daysLeft)} to ${money(estimate.total + .2 * estimate.pace * daysLeft)}. Based on expenses logged on ${observed.size} days since ${shortDate(from)}. These are pace scenarios, not a probability range.`, { e: '🔮', big: money(estimate.total), small: 'where this month may end', range: [estimate.total - .2 * estimate.pace * daysLeft, estimate.total, estimate.total + .2 * estimate.pace * daysLeft] })
  }

  const goal = piggy()
  if (goal.full) guide('Goal reached', `You reached your savings goal!`, `You reached ${money(goal.goal)} for ${goal.t || 'your savings goal'}. That is worth celebrating!`, { e: '🎉', big: money(goal.goal), small: `reached for ${goal.t || 'your goal'}`, pct: 100 })
  const paydayMonth = landed()
  if (paydayMonth) guide('Payday briefing', `Your next salary plan is ready.`, `Your ${fmt(paydayMonth + '-01', { month: 'long' })} payday plan is ready to fill in. Known bills total ${money(owed(paydayMonth))}.`, { e: '💰', big: 'Payday', small: 'Your plan is ready to fill in' })
  const upcoming = new Map<string, number>()
  for (const charge of bills().flatMap(bill => unpaid(bill, add(day, 6)))) {
    if (charge.k >= day) upcoming.set(charge.k, (upcoming.get(charge.k) ?? 0) + charge.p)
  }
  const peakDay = [...upcoming].sort((a, b) => b[1] - a[1])[0]
  if (peakDay) guide('Coming up', `Bills totalling ${money(peakDay[1])} are due on ${shortDate(peakDay[0])}.`, `${shortDate(peakDay[0])} has the largest total due from today through ${shortDate(add(day, 6))}: ${money(peakDay[1])} in scheduled payments.`, { e: '🔔', big: money(peakDay[1]), small: `due on ${shortDate(peakDay[0])}` })
  if (balance.budget) {
    guide('Daily allowance', `Today’s share is ${money(balance.share)}. You’ve used ${money(balance.used)}.`, `After spending and setting aside ${money(balance.due + balance.wish + balance.pig)} for bills, planned purchases and your piggy bank, today’s share is ${money(balance.share)}. Today’s recorded expenses use ${money(balance.used)} of that share, ${balance.now < 0 ? `putting you ${money(-balance.now)} over today’s share` : `leaving ${money(balance.now)} available`}.`, { e: '🔋', big: money(Math.abs(balance.now)), small: balance.now < 0 ? 'over for today' : 'left for today', used: balance.share > 0 ? Math.min(100, balance.used / balance.share * 100) : 100 })
    if (balance.left < 0) guide('Budget recovery', `This month’s plan is over budget by ${money(-balance.left)}.`, `Recorded and planned costs exceed the monthly budget by ${money(-balance.left)}. ${balance.wish ? 'Review the purchases still on your buying list.' : balance.due ? 'Check the bills still due this month.' : 'Review recorded expenses for any corrections.'}`, { e: '🩹', big: money(-balance.left), small: 'over this month’s budget' })
    else if (balance.now < 0 && balance.later != null) guide('Budget recovery', `Tomorrow’s daily share is ${money(balance.later)}.`, `Today went over its share by ${money(-balance.now)}. Tomorrow’s recalculated daily allowance is ${money(balance.later)}.`, { e: '🌤️', big: money(balance.later), small: 'a day from tomorrow' })
  }
  const over = limits.filter(row => row.limit && row.spent > row.limit).sort((a,b) => (b.spent-b.limit)-(a.spent-a.limit))[0]
  const spare = limits.filter(row => row.limit > row.spent).sort((a,b) => (b.limit-b.spent)-(a.limit-a.spent))[0]
  if (over && spare) guide('Category limits', `${catName(over.c)} is over its limit. There’s room in ${catName(spare.c)}.`, `If your remaining plans allow it, shifting ${money(Math.min(over.spent-over.limit, spare.limit-spare.spent))} of limit from ${catName(spare.c)} to ${catName(over.c)} would cover part or all of the overage. You can adjust both limits under Spent.`, { e: '⚖️', big: money(over.spent - over.limit), small: `over on ${catName(over.c)}, room in ${catName(spare.c)}` })
  const priority = ['Budget recovery','Payday briefing','Goal reached','Coming up','Category limits','Daily allowance','Monthly story']
  guidance.sort((a,b) => priority.indexOf(a.title) - priority.indexOf(b.title))
  return { insights, guidance }
}
