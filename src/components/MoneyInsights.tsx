import styles from './MoneyInsights.module.css'
import type { Insight } from '@/lib/money-insights'

export function MoneyInsights({ insights, guidance }: { insights: Insight[]; guidance: Insight[] }) {
  return <section className={`panel stack ${styles.insights}`} aria-labelledby="money-insights-heading">
    <h2 id="money-insights-heading">Spending insights</h2>
    {insights.length ? <>
      <div><h3>{insights[0].title}</h3><p>{insights[0].detail}</p></div>
      {insights.length > 1 && <details><summary>More spending insights ({insights.length - 1})</summary>
        <div className="stack">{insights.slice(1).map(item => <div key={item.title}><h3>{item.title}</h3><p>{item.detail}</p></div>)}</div>
      </details>}
    </> : <p className="soft">Record an expense or add a recurring bill to see your spending patterns.</p>}
    {guidance.length > 0 && <details><summary>Your companion’s budget briefing</summary>
      <div className="stack">{guidance.map(item => <div key={item.title}><h3>{item.title}</h3><p>{item.detail}</p></div>)}</div>
    </details>}
  </section>
}
