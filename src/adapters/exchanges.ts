import { BaseExchangeAdapter } from './base'
import type { TypedEventBus } from '../core/eventBus'
import type { ExchangeAdapterEvents, NormalizedTrade } from '../domain/types'

type Bus = TypedEventBus<ExchangeAdapterEvents>
type Obj = Record<string, unknown>
const object = (value: unknown): Obj | null => value !== null && typeof value === 'object' ? value as Obj : null
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : []

export class BinanceAdapter extends BaseExchangeAdapter {
  constructor(bus: Bus, futures = false) {
    super(futures ? 'binance-futures' : 'binance-spot', futures ? 'Binance Futures' : 'Binance Spot', futures ? 'Perpetual' : 'Spot', futures ? 'wss://fstream.binance.com/ws/btcusdt@aggTrade' : 'wss://stream.binance.com:9443/ws/btcusdt@aggTrade', bus)
  }
  protected onOpen(): void {}
  protected parseMessage(payload: unknown): NormalizedTrade[] {
    const p = object(payload)
    if (!p || p.e !== 'aggTrade') return []
    const trade = this.trade(String(p.a), p.p, p.q, p.m ? 'sell' : 'buy', p.T)
    return trade ? [trade] : []
  }
}

export class BybitAdapter extends BaseExchangeAdapter {
  constructor(bus: Bus) { super('bybit-spot', 'Bybit', 'Spot', 'wss://stream.bybit.com/v5/public/spot', bus) }
  protected onOpen(): void { this.send({ op: 'subscribe', args: ['publicTrade.BTCUSDT'] }) }
  protected onPing(): void { this.send({ op: 'ping' }) }
  protected parseMessage(payload: unknown): NormalizedTrade[] {
    const p = object(payload)
    if (!p || typeof p.topic !== 'string' || !p.topic.startsWith('publicTrade.')) return []
    return array(p.data).flatMap((raw) => {
      const row = object(raw); if (!row) return []
      const trade = this.trade(String(row.i ?? `${row.T}-${row.p}`), row.p, row.v, row.S === 'Buy' ? 'buy' : 'sell', row.T)
      return trade ? [trade] : []
    })
  }
}

export class OKXAdapter extends BaseExchangeAdapter {
  constructor(bus: Bus) { super('okx-spot', 'OKX', 'Spot', 'wss://ws.okx.com:8443/ws/v5/public', bus) }
  protected onOpen(): void { this.send({ op: 'subscribe', args: [{ channel: 'trades', instId: 'BTC-USDT' }] }) }
  protected onPing(): void { this.send('ping') }
  protected parseMessage(payload: unknown): NormalizedTrade[] {
    const p = object(payload); const arg = object(p?.arg)
    if (!p || arg?.channel !== 'trades') return []
    return array(p.data).flatMap((raw) => {
      const row = object(raw); if (!row) return []
      const trade = this.trade(String(row.tradeId), row.px, row.sz, row.side === 'buy' ? 'buy' : 'sell', row.ts)
      return trade ? [trade] : []
    })
  }
}

export class CoinbaseAdapter extends BaseExchangeAdapter {
  constructor(bus: Bus) { super('coinbase-spot', 'Coinbase', 'Spot', 'wss://advanced-trade-ws.coinbase.com', bus) }
  protected onOpen(): void { this.send({ type: 'subscribe', product_ids: ['BTC-USD'], channel: 'market_trades' }) }
  protected parseMessage(payload: unknown): NormalizedTrade[] {
    const p = object(payload)
    if (!p || p.channel !== 'market_trades') return []
    return array(p.events).flatMap((event) => array(object(event)?.trades)).flatMap((raw) => {
      const row = object(raw); if (!row) return []
      const trade = this.trade(String(row.trade_id), row.price, row.size, String(row.side).toUpperCase() === 'BUY' ? 'buy' : 'sell', row.time)
      return trade ? [trade] : []
    })
  }
}

export class KrakenAdapter extends BaseExchangeAdapter {
  constructor(bus: Bus) { super('kraken-spot', 'Kraken', 'Spot', 'wss://ws.kraken.com/v2', bus) }
  protected onOpen(): void { this.send({ method: 'subscribe', params: { channel: 'trade', symbol: ['BTC/USD'], snapshot: false } }) }
  protected onPing(): void { this.send({ method: 'ping', req_id: Date.now() }) }
  protected parseMessage(payload: unknown): NormalizedTrade[] {
    const p = object(payload)
    if (!p || p.channel !== 'trade') return []
    return array(p.data).flatMap((raw) => {
      const row = object(raw); if (!row) return []
      const trade = this.trade(String(row.trade_id ?? `${row.timestamp}-${row.price}`), row.price, row.qty, row.side === 'buy' ? 'buy' : 'sell', row.timestamp)
      return trade ? [trade] : []
    })
  }
}

export class BitstampAdapter extends BaseExchangeAdapter {
  constructor(bus: Bus) { super('bitstamp-spot', 'Bitstamp', 'Spot', 'wss://ws.bitstamp.net', bus) }
  protected onOpen(): void { this.send({ event: 'bts:subscribe', data: { channel: 'live_trades_btcusd' } }) }
  protected parseMessage(payload: unknown): NormalizedTrade[] {
    const p = object(payload); const row = object(p?.data)
    if (!p || p.event !== 'trade' || !row) return []
    const trade = this.trade(String(row.id), row.price, row.amount, Number(row.type) === 0 ? 'buy' : 'sell', Number(row.microtimestamp) / 1000)
    return trade ? [trade] : []
  }
}

export class GateAdapter extends BaseExchangeAdapter {
  constructor(bus: Bus) { super('gate-spot', 'Gate.io', 'Spot', 'wss://api.gateio.ws/ws/v4/', bus) }
  protected onOpen(): void { this.send({ time: Math.floor(Date.now() / 1000), channel: 'spot.trades', event: 'subscribe', payload: ['BTC_USDT'] }) }
  protected onPing(): void { this.send({ time: Math.floor(Date.now() / 1000), channel: 'spot.ping' }) }
  protected parseMessage(payload: unknown): NormalizedTrade[] {
    const p = object(payload)
    if (!p || p.channel !== 'spot.trades' || p.event !== 'update') return []
    return array(p.result).concat(Array.isArray(p.result) ? [] : [p.result]).flatMap((raw) => {
      const row = object(raw); if (!row) return []
      const trade = this.trade(String(row.id), row.price, row.amount, row.side === 'buy' ? 'buy' : 'sell', row.create_time_ms ?? row.create_time)
      return trade ? [trade] : []
    })
  }
}

export class BitfinexAdapter extends BaseExchangeAdapter {
  constructor(bus: Bus) { super('bitfinex-spot', 'Bitfinex', 'Spot', 'wss://api-pub.bitfinex.com/ws/2', bus) }
  protected onOpen(): void { this.send({ event: 'subscribe', channel: 'trades', symbol: 'tBTCUSD' }) }
  protected onPing(): void { this.send({ event: 'ping', cid: Date.now() }) }
  protected parseMessage(payload: unknown): NormalizedTrade[] {
    if (!Array.isArray(payload) || payload[1] !== 'te') return []
    const row = array(payload[2]); if (row.length < 4) return []
    const amount = Number(row[2])
    const trade = this.trade(String(row[0]), row[3], Math.abs(amount), amount >= 0 ? 'buy' : 'sell', row[1])
    return trade ? [trade] : []
  }
}

export const createAdapters = (bus: Bus): BaseExchangeAdapter[] => [
  new BinanceAdapter(bus), new BinanceAdapter(bus, true), new BybitAdapter(bus),
  new OKXAdapter(bus), new CoinbaseAdapter(bus), new KrakenAdapter(bus),
  new BitstampAdapter(bus), new GateAdapter(bus), new BitfinexAdapter(bus),
]
