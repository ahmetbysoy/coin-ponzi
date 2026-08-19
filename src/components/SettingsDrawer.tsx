import { ShieldCheck, SlidersHorizontal, X } from 'lucide-react'
import { formatUsd } from '../analytics/math'

interface Props { open: boolean; threshold: number; onClose: () => void; onThreshold: (value: number) => void }
const presets = [100_000, 250_000, 500_000, 1_000_000]

export function SettingsDrawer({ open, threshold, onClose, onThreshold }: Props) {
  return <div className={`settings-layer ${open ? 'open' : ''}`} aria-hidden={!open}>
    <button className="settings-backdrop" onClick={onClose} aria-label="Ayarları kapat" />
    <aside className="settings-drawer" role="dialog" aria-modal="true" aria-label="Terminal ayarları">
      <div className="settings-head"><div><SlidersHorizontal size={18}/><div><span className="eyebrow">RUNTIME CONFIG</span><h2>Terminal ayarları</h2></div></div><button className="icon-button" onClick={onClose} title="Kapat"><X size={18}/></button></div>
      <div className="setting-group"><label>Büyük işlem eşiği <strong>{formatUsd(threshold, 0)}</strong></label><p>Whale sinyali ve sayaç için kullanılan gerçek USD notional sınırı.</p><input type="range" min="50000" max="2000000" step="50000" value={threshold} onChange={(event) => onThreshold(Number(event.target.value))}/><div className="preset-row">{presets.map((value) => <button key={value} className={threshold === value ? 'active' : ''} onClick={() => onThreshold(value)}>{formatUsd(value, 0)}</button>)}</div></div>
      <div className="architecture-box"><ShieldCheck size={18}/><div><strong>Koruma katmanları aktif</strong><span>Şema doğrulama · trade dedupe · 25K kuyruk limiti · 2K micro-batch · reconnect token bucket · stale stream recovery</span></div></div>
      <div className="settings-note"><strong>Veri politikası</strong><p>Bu terminal sentetik veri üretmez. Bağlantı yoksa grafikler boş kalır; son fiyat veya işlem uydurulmaz.</p></div>
    </aside>
  </div>
}
