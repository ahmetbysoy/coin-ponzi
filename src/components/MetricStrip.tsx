import { CircleDollarSign, Gauge, Layers3, TimerReset, Waves } from 'lucide-react'
import { formatCount, formatUsd } from '../analytics/math'
import type { MarketSnapshot } from '../domain/types'

export function MetricStrip({ market }: { market: MarketSnapshot }) {
  const metrics = [
    { icon: Waves, label: 'Notional Flow', value: formatUsd(market.totalVolume), sub: `${formatCount(market.tradeCount)} prints` },
    { icon: Layers3, label: 'Flow Delta', value: `${market.imbalance >= 0 ? '+' : ''}${(market.imbalance * 100).toFixed(1)}%`, sub: market.imbalance >= 0 ? 'buy aggressive' : 'sell aggressive', tone: market.imbalance >= 0 ? 'buy' : 'sell' },
    { icon: Gauge, label: 'Velocity', value: `${market.tradesPerSecond.toFixed(1)}/s`, sub: '10s rolling' },
    { icon: CircleDollarSign, label: 'Large Prints', value: String(market.whaleCount), sub: `≥ ${formatUsd(market.whaleThreshold, 0)}` },
    { icon: TimerReset, label: 'Avg Route', value: market.avgLatency ? `${Math.round(market.avgLatency)}ms` : '—', sub: 'exchange timestamp' },
  ]
  return <section className="metric-strip">
    {metrics.map(({ icon: Icon, label, value, sub, tone }) => <div className="metric" key={label}>
      <Icon size={15} />
      <div><span>{label}</span><strong className={tone}>{value}</strong><small>{sub}</small></div>
    </div>)}
  </section>
}
