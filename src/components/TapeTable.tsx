import { ListFilter } from 'lucide-react'
import { formatPrice, formatUsd } from '../analytics/math'
import type { NormalizedTrade } from '../domain/types'

export function TapeTable({ trades }: { trades: NormalizedTrade[] }) {
  return <section className="panel tape-panel">
    <div className="panel-head compact"><div><span className="eyebrow">FILTERED TIME & SALES</span><h2>Large print tape</h2></div><ListFilter size={16}/></div>
    <div className="tape-table" role="table">
      <div className="tape-row tape-header" role="row"><span>TIME</span><span>VENUE</span><span>PRICE</span><span>NOTIONAL</span><span>SIDE</span></div>
      {trades.slice(0, 12).map((trade) => <div className="tape-row" role="row" key={`${trade.source}-${trade.id}`}>
        <time>{new Date(trade.timestamp).toLocaleTimeString('tr-TR', { hour12: false })}</time><span>{trade.source.replace('-spot', '').replace('-futures', ' perp')}</span><span>{formatPrice(trade.price)}</span><strong>{formatUsd(trade.quoteQuantity)}</strong><em className={trade.side}>{trade.side.toUpperCase()}</em>
      </div>)}
      {!trades.length && <div className="table-empty">Eşik üstü gerçek işlem bekleniyor.</div>}
    </div>
  </section>
}
