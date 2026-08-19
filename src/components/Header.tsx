import { Activity, Pause, Play, Radio, Settings2 } from 'lucide-react'
import { TIMEFRAMES } from '../config'
import { formatPrice } from '../analytics/math'
import type { MarketSnapshot, Timeframe } from '../domain/types'

interface Props {
  market: MarketSnapshot
  onToggle: () => void
  onTimeframe: (timeframe: Timeframe) => void
  onSettings: () => void
}

export function Header({ market, onToggle, onTimeframe, onSettings }: Props) {
  const liveCount = market.sources.filter((source) => source.status === 'live').length
  return <header className="topbar">
    <div className="brand-block">
      <div className="brand-mark"><Activity size={17} strokeWidth={2.3} /></div>
      <div><strong>RAMAZAN FLOW</strong><span>MARKET MICROSTRUCTURE</span></div>
    </div>

    <div className="instrument-block">
      <div className="instrument-title"><span>BTC / USD</span><small>CONSOLIDATED</small></div>
      <div className="price-block">
        <strong>{formatPrice(market.lastPrice)}</strong>
        <span className={market.priceChange >= 0 ? 'positive' : 'negative'}>{market.lastPrice ? `${market.priceChange >= 0 ? '+' : ''}${(market.priceChange * 100).toFixed(2)}%` : 'WAITING'}</span>
      </div>
    </div>

    <div className="header-actions">
      <div className="timeframe-control" aria-label="Zaman aralığı">
        {TIMEFRAMES.map((item) => <button key={item.value} className={market.timeframe === item.value ? 'active' : ''} onClick={() => onTimeframe(item.value)}>{item.label}</button>)}
      </div>
      <button className="icon-button" onClick={onSettings} title="Terminal ayarları" aria-label="Terminal ayarları"><Settings2 size={17} /></button>
      <button className={`live-control ${market.running ? 'is-live' : ''}`} onClick={onToggle} title={market.running ? 'Akışı durdur' : 'Akışı başlat'}>
        {market.running ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
        <span>{market.running ? 'LIVE' : 'START'}</span>
      </button>
      <div className="venue-health" title={`${liveCount} canlı kaynak`}><Radio size={15} /><span>{liveCount}/{market.sources.length}</span></div>
    </div>
  </header>
}
