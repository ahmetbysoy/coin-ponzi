import { MARKET } from '../config'
import { TypedEventBus } from '../core/eventBus'
import { ConnectionScheduler } from '../core/rateLimiter'
import type { ExchangeAdapterEvents, NormalizedTrade, SourceStatus } from '../domain/types'
import { createAdapters } from '../adapters/exchanges'

interface ManagerEvents { trade: NormalizedTrade; statuses: SourceStatus[] }

export class ExchangeManager {
  private readonly adapterBus = new TypedEventBus<ExchangeAdapterEvents>()
  private readonly scheduler = new ConnectionScheduler(MARKET.maxConcurrentConnections, MARKET.connectStaggerMs)
  private readonly adapters = createAdapters(this.adapterBus)
  private readonly statuses = new Map<string, SourceStatus>()
  private running = false

  constructor(private readonly bus: TypedEventBus<ManagerEvents>) {
    for (const adapter of this.adapters) this.statuses.set(adapter.id, adapter.getStatus())
    this.adapterBus.on('trade', (trade) => this.bus.emit('trade', trade))
    this.adapterBus.on('status', (status) => {
      this.statuses.set(status.id, status)
      this.bus.emit('statuses', this.getStatuses())
    })
  }

  start(): void {
    if (this.running) return
    this.running = true
    for (const adapter of this.adapters) {
      const status = { ...adapter.getStatus(), status: 'queued' as const }
      this.statuses.set(adapter.id, status)
      this.scheduler.schedule(() => adapter.connect())
    }
    this.bus.emit('statuses', this.getStatuses())
  }

  stop(): void {
    this.running = false
    this.scheduler.clear()
    for (const adapter of this.adapters) adapter.disconnect()
    this.bus.emit('statuses', this.getStatuses())
  }

  restartSource(id: string): void {
    const adapter = this.adapters.find((item) => item.id === id)
    if (!adapter) return
    adapter.disconnect()
    this.scheduler.schedule(() => adapter.connect())
  }

  isRunning(): boolean { return this.running }
  getStatuses(): SourceStatus[] { return this.adapters.map((adapter) => this.statuses.get(adapter.id) ?? adapter.getStatus()) }
}
