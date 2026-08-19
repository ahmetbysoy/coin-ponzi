import { BellRing, CircleAlert } from 'lucide-react'
import type { MarketSignal } from '../domain/types'

export function SignalsPanel({ signals }: { signals: MarketSignal[] }) {
  return <aside className="panel signals-panel">
    <div className="panel-head compact"><div><span className="eyebrow">DETECTION ENGINE</span><h2>Live signals</h2></div><BellRing size={16}/></div>
    <div className="signal-list">
      {signals.slice(0, 18).map((signal) => <article className={`signal-row ${signal.side}`} key={signal.id}>
        <div className="signal-top"><span className="signal-kind">{signal.kind}</span><time>{new Date(signal.timestamp).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time></div>
        <strong>{signal.title}</strong><p>{signal.detail}</p>
        <div className="strength-track"><i style={{ width: `${Math.min(100, signal.strength)}%` }}/><span>{Math.round(signal.strength)}</span></div>
      </article>)}
      {!signals.length && <div className="side-empty"><CircleAlert size={20}/><strong>Aktif sinyal yok</strong><span>Kurallar yalnızca gerçek işlemler yeterli örnek oluşturduğunda tetiklenir.</span></div>}
    </div>
  </aside>
}
