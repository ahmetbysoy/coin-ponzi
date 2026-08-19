import { DEFAULT_WHALE_THRESHOLD, MARKET } from '../config'
import { buildPriceSeries, bucketizeTrades } from '../analytics/math'
import { SignalEngine } from '../analytics/signalEngine'
import { TypedEventBus } from '../core/eventBus'
import { IngestionPipeline } from '../core/ingestionPipeline'
import type { MarketSnapshot, NormalizedTrade, SourceStatus, Timeframe, VenueQuote } from '../domain/types'
import { ExchangeManager } from '../services/exchangeManager'

interface ManagerEvents { trade: NormalizedTrade; statuses: SourceStatus[] }

const emptyBuckets = () => bucketizeTrades([])
const initial: MarketSnapshot = {
  revision: 0, running: false, timeframe: 300_000, updatedAt: 0, firstTradeAt: 0,
  lastPrice: 0, priceChange: 0, tradeCount: 0, totalVolume: 0, buyVolume: 0,
  sellVolume: 0, imbalance: 0, vwap: 0, avgLatency: 0, maxLatency: 0,
  tradesPerSecond: 0, whaleThreshold: DEFAULT_WHALE_THRESHOLD, whaleCount: 0,
  droppedTrades: 0, buckets: emptyBuckets(), priceSeries: [], tape: [], signals: [], sources: [], quotes: [],
}

export class MarketStore {
  private snapshot: MarketSnapshot = initial
  private listeners = new Set<() => void>()
  private trades: NormalizedTrade[] = []
  private quotes = new Map<string, VenueQuote>()
  private statuses: SourceStatus[] = []
  private publishTimer: number | undefined
  private revision = 0
  private signalEngine = new SignalEngine()
  private managerBus = new TypedEventBus<ManagerEvents>()
  private manager = new ExchangeManager(this.managerBus)
  private pipeline = new IngestionPipeline((batch) => this.consume(batch))

  constructor() {
    this.statuses = this.manager.getStatuses()
    this.managerBus.on('trade', (trade) => this.pipeline.push(trade))
    this.managerBus.on('statuses', (statuses) => { this.statuses = statuses; this.schedulePublish() })
    this.snapshot = { ...this.snapshot, sources: this.statuses }
  }

  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  getSnapshot = (): MarketSnapshot => this.snapshot

  start(): void {
    if (this.snapshot.running) return
    this.pipeline.start()
    this.manager.start()
    this.snapshot = { ...this.snapshot, running: true }
    this.emit()
  }

  stop(): void {
    this.manager.stop()
    this.pipeline.stop()
    this.snapshot = { ...this.snapshot, running: false }
    this.emit()
  }

  toggle(): void { this.snapshot.running ? this.stop() : this.start() }
  restartSource(id: string): void { this.manager.restartSource(id) }

  setTimeframe(timeframe: Timeframe): void {
    this.snapshot = { ...this.snapshot, timeframe }
    this.publish()
  }

  setWhaleThreshold(value: number): void {
    const whaleThreshold = Math.max(10_000, Math.min(5_000_000, value))
    this.snapshot = { ...this.snapshot, whaleThreshold }
    this.publish()
  }

  private consume(batch: NormalizedTrade[]): void {
    if (!batch.length) return
    this.trades.push(...batch)
    if (this.trades.length > MARKET.maxBufferedTrades) {
      this.trades.splice(0, this.trades.length - MARKET.maxBufferedTrades)
    }
    const cutoff = Date.now() - 3_660_000
    const firstFresh = this.trades.findIndex((trade) => trade.timestamp >= cutoff)
    if (firstFresh > 0) this.trades.splice(0, firstFresh)
    for (const trade of batch) this.quotes.set(trade.source, { source: trade.source, price: trade.price, timestamp: trade.timestamp })
    this.signalEngine.process(this.trades, batch, [...this.quotes.values()], this.snapshot.whaleThreshold)
    this.schedulePublish()
  }

  private schedulePublish(): void {
    if (this.publishTimer) return
    this.publishTimer = window.setTimeout(() => { this.publishTimer = undefined; this.publish() }, MARKET.publishIntervalMs)
  }

  private publish(): void {
    const now = Date.now()
    const cutoff = now - this.snapshot.timeframe
    const filtered = this.trades.filter((trade) => trade.timestamp >= cutoff)
    const buyVolume = filtered.reduce((sum, trade) => sum + (trade.side === 'buy' ? trade.quoteQuantity : 0), 0)
    const sellVolume = filtered.reduce((sum, trade) => sum + (trade.side === 'sell' ? trade.quoteQuantity : 0), 0)
    const totalVolume = buyVolume + sellVolume
    const totalBase = filtered.reduce((sum, trade) => sum + trade.baseQuantity, 0)
    const vwap = totalBase ? filtered.reduce((sum, trade) => sum + trade.price * trade.baseQuantity, 0) / totalBase : 0
    const firstPrice = filtered[0]?.price ?? 0
    const lastPrice = filtered.at(-1)?.price ?? this.snapshot.lastPrice
    const latencies = filtered.slice(-2_000).map((trade) => trade.latencyMs).filter((value) => value < 60_000)
    const recentTenSeconds = filtered.filter((trade) => trade.timestamp >= now - 10_000).length
    const pipelineStats = this.pipeline.getStats()
    const quotes = [...this.quotes.values()].filter((quote) => now - quote.timestamp < 30_000).sort((a, b) => a.price - b.price)

    this.snapshot = {
      revision: ++this.revision,
      running: this.snapshot.running,
      timeframe: this.snapshot.timeframe,
      updatedAt: now,
      firstTradeAt: filtered[0]?.timestamp ?? 0,
      lastPrice,
      priceChange: firstPrice ? (lastPrice - firstPrice) / firstPrice : 0,
      tradeCount: filtered.length,
      totalVolume,
      buyVolume,
      sellVolume,
      imbalance: totalVolume ? (buyVolume - sellVolume) / totalVolume : 0,
      vwap,
      avgLatency: latencies.length ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length : 0,
      maxLatency: latencies.length ? Math.max(...latencies) : 0,
      tradesPerSecond: recentTenSeconds / 10,
      whaleThreshold: this.snapshot.whaleThreshold,
      whaleCount: filtered.filter((trade) => trade.quoteQuantity >= this.snapshot.whaleThreshold).length,
      droppedTrades: pipelineStats.dropped,
      buckets: bucketizeTrades(filtered),
      priceSeries: buildPriceSeries(filtered, this.snapshot.timeframe),
      tape: filtered.filter((trade) => trade.quoteQuantity >= Math.min(25_000, this.snapshot.whaleThreshold)).slice(-50).reverse(),
      signals: this.signalEngine.getSignals(),
      sources: this.statuses,
      quotes,
    }
    this.emit()
  }

  private emit(): void { this.listeners.forEach((listener) => listener()) }
}

export const marketStore = new MarketStore()
