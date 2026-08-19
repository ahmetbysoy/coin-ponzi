import { DatabaseZap, ShieldCheck } from 'lucide-react'
import type { MarketSnapshot } from '../domain/types'

export function SystemFooter({ market }: { market: MarketSnapshot }) {
  const live = market.sources.filter((source) => source.status === 'live').length
  const errors = market.sources.filter((source) => source.status === 'error').length
  return <footer className="system-footer">
    <div><DatabaseZap size={13}/><span>PIPELINE</span><strong>{market.running ? 'INGESTING' : 'PAUSED'}</strong></div>
    <div><span>VENUES</span><strong>{live} live / {errors} error</strong></div>
    <div><span>DROPPED</span><strong>{market.droppedTrades.toLocaleString('en-US')}</strong></div>
    <div><span>UPDATE</span><strong>{market.updatedAt ? new Date(market.updatedAt).toLocaleTimeString('tr-TR', { hour12: false }) : '—'}</strong></div>
    <div className="verified"><ShieldCheck size={13}/><span>REAL DATA ONLY · NO SIMULATION</span></div>
  </footer>
}
