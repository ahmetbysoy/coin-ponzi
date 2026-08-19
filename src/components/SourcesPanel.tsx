import { CircleOff, RefreshCw, Router } from 'lucide-react'
import type { SourceStatus } from '../domain/types'

const statusLabel: Record<SourceStatus['status'], string> = { idle: 'IDLE', queued: 'QUEUE', connecting: 'LINK', live: 'LIVE', stale: 'STALE', error: 'ERROR', stopped: 'STOP' }

export function SourcesPanel({ sources, onRetry }: { sources: SourceStatus[]; onRetry: (id: string) => void }) {
  const live = sources.filter((source) => source.status === 'live').length
  return <aside className="panel sources-panel">
    <div className="panel-head compact"><div><span className="eyebrow">VENUE ROUTER</span><h2>Data sources</h2></div><span className="count-badge">{live} LIVE</span></div>
    <div className="source-list">
      {sources.map((source) => <div className="source-row" key={source.id}>
        <div className={`source-icon ${source.status}`}><Router size={14} /></div>
        <div className="source-copy"><strong>{source.label}</strong><span>{source.market} · {source.accepted.toLocaleString('en-US')} events</span></div>
        <div className="source-actions">
          <span className={`source-status ${source.status}`}><i />{statusLabel[source.status]}</span>
          {(source.status === 'error' || source.status === 'stale') && <button className="row-icon-button" title={`${source.label} yeniden bağla`} onClick={() => onRetry(source.id)}><RefreshCw size={13}/></button>}
        </div>
      </div>)}
    </div>
    {!sources.length && <div className="mini-empty"><CircleOff size={16}/>Kaynak tanımlı değil</div>}
    <div className="panel-note">Her kaynak bağımsız reconnect, stale-check ve exponential backoff uygular.</div>
  </aside>
}
