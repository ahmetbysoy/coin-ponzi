import { coefficientOfVariation } from './math'
import type { MarketSignal, NormalizedTrade, TradeSide, VenueQuote } from '../domain/types'

export class SignalEngine {
  private signals: MarketSignal[] = []
  private cooldowns = new Map<string, number>()
  private serial = 0
  private lastAnalysisAt = 0

  process(history: NormalizedTrade[], incoming: NormalizedTrade[], quotes: VenueQuote[], whaleThreshold: number): MarketSignal[] {
    const created: MarketSignal[] = []
    const now = Date.now()

    const whales = incoming
      .filter((trade) => trade.quoteQuantity >= whaleThreshold)
      .sort((a, b) => b.quoteQuantity - a.quoteQuantity)
      .slice(0, 2)
    for (const trade of whales) {
      created.push(this.make(
        'whale', trade.side, 'Büyük piyasa emri',
        `${trade.source.replace('-spot', '').replace('-futures', '')} · $${Math.round(trade.quoteQuantity).toLocaleString('en-US')}`,
        Math.min(99, 70 + (trade.quoteQuantity / whaleThreshold) * 8), trade.source,
      ))
    }

    // Whale prints remain immediate; more expensive rolling rules run at most 4×/second.
    if (now - this.lastAnalysisAt < 250) {
      this.commit(created)
      return created
    }
    this.lastAnalysisAt = now
    const analysisHistory = history.slice(-20_000)

    const burstWindow = analysisHistory.filter((trade) => now - trade.timestamp <= 120)
    for (const side of ['buy', 'sell'] as TradeSide[]) {
      const sameSide = burstWindow.filter((trade) => trade.side === side)
      if (sameSide.length >= 4 && coefficientOfVariation(sameSide.slice(-8).map((trade) => trade.quoteQuantity)) < 0.38 && this.ready(`burst:${side}`, 3_000)) {
        const total = sameSide.reduce((sum, trade) => sum + trade.quoteQuantity, 0)
        created.push(this.make('burst', side, 'Parçalı emir kümesi', `${sameSide.length} işlem / 120ms · $${Math.round(total).toLocaleString('en-US')}`, 78))
      }
    }

    const flowWindow = analysisHistory.filter((trade) => now - trade.timestamp <= 20_000)
    if (flowWindow.length >= 80 && this.ready('flow', 8_000)) {
      const buy = flowWindow.filter((trade) => trade.side === 'buy').reduce((sum, trade) => sum + trade.quoteQuantity, 0)
      const sell = flowWindow.filter((trade) => trade.side === 'sell').reduce((sum, trade) => sum + trade.quoteQuantity, 0)
      const imbalance = (buy - sell) / Math.max(1, buy + sell)
      if (Math.abs(imbalance) >= 0.34) {
        const side: TradeSide = imbalance > 0 ? 'buy' : 'sell'
        created.push(this.make('flow', side, 'Akış dengesizliği', `20sn agresif ${side === 'buy' ? 'alış' : 'satış'} payı %${Math.round((Math.abs(imbalance) + 1) * 50)}`, Math.min(92, 55 + Math.abs(imbalance) * 80)))
      }
    }

    const freshQuotes = quotes.filter((quote) => now - quote.timestamp < 3_000)
    if (freshQuotes.length >= 3 && this.ready('spread', 10_000)) {
      const low = freshQuotes.reduce((a, b) => a.price < b.price ? a : b)
      const high = freshQuotes.reduce((a, b) => a.price > b.price ? a : b)
      const basisPoints = ((high.price - low.price) / low.price) * 10_000
      if (basisPoints >= 8) created.push(this.make('spread', 'buy', 'Borsalar arası ayrışma', `${low.source} → ${high.source} · ${basisPoints.toFixed(1)} bp`, Math.min(95, 50 + basisPoints * 2)))
    }

    const recent5 = analysisHistory.filter((trade) => now - trade.timestamp <= 5_000)
    const prior20 = analysisHistory.filter((trade) => now - trade.timestamp > 5_000 && now - trade.timestamp <= 25_000)
    if (recent5.length >= 20 && prior20.length >= 30 && this.ready('velocity', 10_000)) {
      const recentRate = recent5.reduce((sum, trade) => sum + trade.quoteQuantity, 0) / 5
      const priorRate = prior20.reduce((sum, trade) => sum + trade.quoteQuantity, 0) / 20
      const ratio = priorRate ? recentRate / priorRate : 0
      if (ratio >= 2.4) {
        const buy = recent5.filter((trade) => trade.side === 'buy').reduce((sum, trade) => sum + trade.quoteQuantity, 0)
        const sell = recent5.filter((trade) => trade.side === 'sell').reduce((sum, trade) => sum + trade.quoteQuantity, 0)
        created.push(this.make('velocity', buy >= sell ? 'buy' : 'sell', 'Hacim ivmesi', `5sn akış hızı ${ratio.toFixed(1)}× baz oran`, Math.min(94, 55 + ratio * 10)))
      }
    }

    this.commit(created)
    return created
  }

  getSignals(): MarketSignal[] { return this.signals }

  private commit(created: MarketSignal[]): void {
    if (created.length) this.signals = [...created.reverse(), ...this.signals].slice(0, 60)
  }

  private ready(key: string, cooldown: number): boolean {
    const now = Date.now()
    if (now - (this.cooldowns.get(key) ?? 0) < cooldown) return false
    this.cooldowns.set(key, now)
    return true
  }

  private make(kind: MarketSignal['kind'], side: TradeSide, title: string, detail: string, strength: number, source?: string): MarketSignal {
    return { id: `${Date.now()}-${this.serial++}`, kind, side, title, detail, strength, timestamp: Date.now(), source }
  }
}
