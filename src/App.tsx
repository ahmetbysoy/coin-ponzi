import { useEffect, useState } from 'react'
import { Header } from './components/Header'
import { MetricStrip } from './components/MetricStrip'
import { PriceChart } from './components/PriceChart'
import { FlowDistribution } from './components/FlowDistribution'
import { SourcesPanel } from './components/SourcesPanel'
import { SignalsPanel } from './components/SignalsPanel'
import { TapeTable } from './components/TapeTable'
import { SettingsDrawer } from './components/SettingsDrawer'
import { SystemFooter } from './components/SystemFooter'
import { useMarket } from './hooks/useMarket'
import { marketStore } from './store/marketStore'

export default function App() {
  const market = useMarket()
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    marketStore.start()
    return () => marketStore.stop()
  }, [])

  return <div className="app-shell">
    <Header market={market} onToggle={() => marketStore.toggle()} onTimeframe={(value) => marketStore.setTimeframe(value)} onSettings={() => setSettingsOpen(true)} />
    <MetricStrip market={market} />
    <main className="dashboard-grid">
      <SourcesPanel sources={market.sources} onRetry={(id) => marketStore.restartSource(id)} />
      <div className="center-stack"><PriceChart market={market} /><FlowDistribution market={market} /><TapeTable trades={market.tape} /></div>
      <SignalsPanel signals={market.signals} />
    </main>
    <SystemFooter market={market} />
    <SettingsDrawer open={settingsOpen} threshold={market.whaleThreshold} onClose={() => setSettingsOpen(false)} onThreshold={(value) => marketStore.setWhaleThreshold(value)} />
  </div>
}
