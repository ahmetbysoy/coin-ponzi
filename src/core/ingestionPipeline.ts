import { MARKET } from '../config'
import type { NormalizedTrade } from '../domain/types'

interface PipelineStats { accepted: number; rejected: number; dropped: number }

export class IngestionPipeline {
  private queue: NormalizedTrade[] = []
  private seen = new Map<string, number>()
  private scheduled = false
  private stopped = false
  private stats: PipelineStats = { accepted: 0, rejected: 0, dropped: 0 }

  constructor(private readonly consume: (batch: NormalizedTrade[]) => void) {}

  push(trade: NormalizedTrade): boolean {
    if (this.stopped || !this.validate(trade)) {
      this.stats.rejected += 1
      return false
    }
    const key = `${trade.source}:${trade.id}`
    if (this.seen.has(key)) {
      this.stats.rejected += 1
      return false
    }
    this.seen.set(key, trade.receivedAt)
    if (this.queue.length >= MARKET.pipelineQueueLimit) {
      const overflow = this.queue.length - MARKET.pipelineQueueLimit + 1
      this.queue.splice(0, overflow)
      this.stats.dropped += overflow
    }
    this.queue.push(trade)
    this.stats.accepted += 1
    this.scheduleFlush()
    return true
  }

  start(): void { this.stopped = false }
  stop(): void { this.stopped = true; this.queue = []; this.scheduled = false }
  getStats(): PipelineStats { return { ...this.stats } }

  private scheduleFlush(): void {
    if (this.scheduled) return
    this.scheduled = true
    window.setTimeout(() => this.flush(), 16)
  }

  private flush(): void {
    this.scheduled = false
    if (this.stopped || this.queue.length === 0) return
    const batch = this.queue.splice(0, MARKET.pipelineBatchSize)
    this.consume(batch)
    this.pruneSeen()
    if (this.queue.length > 0) this.scheduleFlush()
  }

  private validate(trade: NormalizedTrade): boolean {
    const now = Date.now()
    return Number.isFinite(trade.price) && Number.isFinite(trade.baseQuantity) &&
      trade.price >= MARKET.minPrice && trade.price <= MARKET.maxPrice &&
      trade.baseQuantity > 0 && trade.quoteQuantity >= MARKET.minQuoteSize &&
      trade.timestamp <= now + MARKET.maxFutureSkewMs &&
      trade.timestamp >= now - MARKET.maxPastAgeMs
  }

  private pruneSeen(): void {
    if (this.seen.size < 100_000) return
    const cutoff = Date.now() - 120_000
    for (const [key, timestamp] of this.seen) if (timestamp < cutoff) this.seen.delete(key)
  }
}
