import { useId } from 'react'
import { formatPrice, formatUsd } from '../analytics/math'
import type { MarketSnapshot } from '../domain/types'

export function PriceChart({ market }: { market: MarketSnapshot }) {
  const gradientId = useId().replace(/:/g, '')
  const points = market.priceSeries
  if (points.length < 2) return <section className="panel price-panel"><PanelHead market={market} /><div className="empty-state"><i className="pulse-ring" /><strong>Gerçek işlem akışı bekleniyor</strong><span>Bağlanan borsalardan ilk normalize işlem geldiğinde grafik oluşur.</span></div></section>

  const width = 900, height = 210, padX = 10, padTop = 18, padBottom = 30
  const prices = points.map((point) => point.price)
  let min = Math.min(...prices), max = Math.max(...prices)
  const padding = Math.max((max - min) * 0.18, max * 0.0001)
  min -= padding; max += padding
  const x = (index: number) => padX + (index / (points.length - 1)) * (width - padX * 2)
  const y = (price: number) => padTop + ((max - price) / (max - min || 1)) * (height - padTop - padBottom)
  const path = points.map((point, index) => `${index ? 'L' : 'M'} ${x(index).toFixed(1)} ${y(point.price).toFixed(1)}`).join(' ')
  const area = `${path} L ${x(points.length - 1)} ${height - padBottom} L ${x(0)} ${height - padBottom} Z`
  const maxVolume = Math.max(...points.map((point) => point.buyVolume + point.sellVolume), 1)

  return <section className="panel price-panel">
    <PanelHead market={market} />
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="BTC USD fiyat ve agresif hacim grafiği">
        <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9f8cff" stopOpacity=".28"/><stop offset="1" stopColor="#9f8cff" stopOpacity="0"/></linearGradient></defs>
        {[0.2, 0.5, 0.8].map((ratio) => <line key={ratio} x1="0" x2={width} y1={padTop + ratio * (height - padTop - padBottom)} y2={padTop + ratio * (height - padTop - padBottom)} className="chart-grid" />)}
        {points.map((point, index) => {
          const total = point.buyVolume + point.sellVolume
          const barHeight = (total / maxVolume) * 24
          return <rect key={point.timestamp} x={x(index) - 1.5} y={height - padBottom - barHeight} width="3" height={barHeight} fill={point.buyVolume >= point.sellVolume ? '#70ddc2' : '#ef87ac'} opacity=".32" />
        })}
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={path} className="price-line" />
        <circle cx={x(points.length - 1)} cy={y(points.at(-1)!.price)} r="3.5" className="last-dot" />
      </svg>
      <span className="chart-high">{formatPrice(max - padding)}</span><span className="chart-low">{formatPrice(min + padding)}</span>
    </div>
  </section>
}

function PanelHead({ market }: { market: MarketSnapshot }) {
  return <div className="panel-head"><div><span className="eyebrow">CONSOLIDATED TAPE</span><h2>Fiyat & işlem akışı</h2></div><div className="chart-legend"><span><i className="dot buy"/>Agg. buy {formatUsd(market.buyVolume)}</span><span><i className="dot sell"/>Agg. sell {formatUsd(market.sellVolume)}</span></div></div>
}
