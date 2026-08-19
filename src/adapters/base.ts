import { MARKET } from '../config'
import { TokenBucket } from '../core/rateLimiter'
import { TypedEventBus } from '../core/eventBus'
import type { ExchangeAdapterEvents, NormalizedTrade, SourceStatus, TradeSide } from '../domain/types'

export abstract class BaseExchangeAdapter {
  protected socket: WebSocket | null = null
  protected intentionallyStopped = true
  protected reconnectAttempt = 0
  protected pingTimer: number | undefined
  protected staleTimer: number | undefined
  protected reconnectTimer: number | undefined
  protected handshakeTimer: number | undefined
  protected lastTradeAt = 0
  protected lastMessageAt = 0
  protected accepted = 0
  protected rejected = 0
  protected lastStatusEmit = 0
  protected status: SourceStatus['status'] = 'idle'
  private readonly reconnectLimiter = new TokenBucket(4, 0.1)

  constructor(
    readonly id: string,
    readonly label: string,
    readonly market: string,
    protected readonly url: string,
    protected readonly bus: TypedEventBus<ExchangeAdapterEvents>,
  ) {}

  connect(): Promise<void> {
    this.intentionallyStopped = false
    this.clearTimers()
    this.socket?.close()
    this.setStatus('connecting')

    return new Promise((resolve, reject) => {
      let settled = false
      try {
        const socket = new WebSocket(this.url)
        this.socket = socket
        this.handshakeTimer = window.setTimeout(() => {
          if (socket.readyState !== WebSocket.OPEN) {
            settled = true
            socket.close()
            reject(new Error('Handshake timeout'))
          }
        }, 10_000)

        socket.onopen = () => {
          if (this.handshakeTimer) window.clearTimeout(this.handshakeTimer)
          this.reconnectAttempt = 0
          this.lastMessageAt = Date.now()
          this.setStatus('live')
          this.onOpen()
          this.startHealthChecks()
          if (!settled) { settled = true; resolve() }
        }
        socket.onmessage = (event) => this.handleRawMessage(event.data)
        socket.onerror = () => this.setStatus('error', 'WebSocket bağlantı hatası')
        socket.onclose = () => {
          this.stopHealthChecks()
          this.socket = null
          if (!settled) { settled = true; reject(new Error('Socket closed before ready')) }
          if (this.intentionallyStopped) this.setStatus('stopped')
          else this.scheduleReconnect()
        }
      } catch (error) {
        this.setStatus('error', error instanceof Error ? error.message : 'Bağlantı kurulamadı')
        reject(error)
      }
    })
  }

  disconnect(): void {
    this.intentionallyStopped = true
    this.clearTimers()
    this.socket?.close(1000, 'client stop')
    this.socket = null
    this.setStatus('stopped')
  }

  getStatus(): SourceStatus {
    return {
      id: this.id,
      label: this.label,
      market: this.market,
      status: this.status,
      accepted: this.accepted,
      rejected: this.rejected,
      reconnects: this.reconnectAttempt,
      lastTradeAt: this.lastTradeAt,
    }
  }

  protected abstract onOpen(): void
  protected abstract parseMessage(payload: unknown): NormalizedTrade[]
  protected onPing(): void {}

  protected send(payload: object | string): void {
    if (this.socket?.readyState !== WebSocket.OPEN) return
    this.socket.send(typeof payload === 'string' ? payload : JSON.stringify(payload))
  }

  protected trade(id: string | number, priceValue: unknown, quantityValue: unknown, side: TradeSide, timestampValue: unknown): NormalizedTrade | null {
    const price = Number(priceValue)
    const baseQuantity = Number(quantityValue)
    const timestamp = this.toMilliseconds(timestampValue)
    if (!Number.isFinite(price) || !Number.isFinite(baseQuantity) || !timestamp) return null
    const receivedAt = Date.now()
    return {
      id: String(id), source: this.id, symbol: 'BTC/USD', price, baseQuantity,
      quoteQuantity: price * baseQuantity, side, timestamp, receivedAt,
      latencyMs: Math.max(0, receivedAt - timestamp),
    }
  }

  private handleRawMessage(raw: string | Blob | ArrayBuffer): void {
    this.lastMessageAt = Date.now()
    if (typeof raw !== 'string') { this.rejected += 1; return }
    if (raw === 'pong' || raw === 'ping') { if (raw === 'ping') this.send('pong'); return }
    try {
      const payload: unknown = JSON.parse(raw)
      const trades = this.parseMessage(payload)
      if (trades.length === 0) return
      for (const trade of trades) {
        this.accepted += 1
        this.lastTradeAt = trade.receivedAt
        this.bus.emit('trade', trade)
      }
      if (Date.now() - this.lastStatusEmit > 1_000) this.emitStatus()
    } catch {
      this.rejected += 1
    }
  }

  private startHealthChecks(): void {
    this.pingTimer = window.setInterval(() => this.onPing(), 15_000)
    this.staleTimer = window.setInterval(() => {
      if (this.lastMessageAt > 0 && Date.now() - this.lastMessageAt > MARKET.staleAfterMs) {
        this.setStatus('stale', 'Veri akışı gecikti')
        this.socket?.close(4000, 'stale stream')
      }
    }, 5_000)
  }

  private stopHealthChecks(): void {
    if (this.pingTimer) window.clearInterval(this.pingTimer)
    if (this.staleTimer) window.clearInterval(this.staleTimer)
  }

  private scheduleReconnect(): void {
    this.reconnectAttempt += 1
    if (!this.reconnectLimiter.tryTake()) {
      this.setStatus('error', 'Yeniden bağlanma sınırı')
      this.reconnectTimer = window.setTimeout(() => this.scheduleReconnect(), 10_000)
      return
    }
    const delay = Math.min(30_000, 1_000 * 2 ** Math.min(this.reconnectAttempt, 5)) * (0.75 + Math.random() * 0.5)
    this.setStatus('queued', `${Math.ceil(delay / 1000)} sn sonra yeniden bağlanacak`)
    this.reconnectTimer = window.setTimeout(() => this.connect().catch(() => undefined), delay)
  }

  private clearTimers(): void {
    this.stopHealthChecks()
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer)
    if (this.handshakeTimer) window.clearTimeout(this.handshakeTimer)
  }

  private setStatus(status: SourceStatus['status'], message?: string): void {
    this.status = status
    this.bus.emit('status', { ...this.getStatus(), message })
  }

  private emitStatus(): void { this.lastStatusEmit = Date.now(); this.bus.emit('status', this.getStatus()) }

  private toMilliseconds(value: unknown): number {
    if (typeof value === 'string' && /[T:-]/.test(value)) return new Date(value).getTime()
    const numeric = Number(value)
    if (!Number.isFinite(numeric)) return 0
    if (numeric > 1e18) return Math.floor(numeric / 1e6)
    if (numeric > 1e15) return Math.floor(numeric / 1e3)
    if (numeric < 1e11) return Math.floor(numeric * 1000)
    return Math.floor(numeric)
  }
}
