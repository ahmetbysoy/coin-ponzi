import { MARKET } from '../config'
import type { FlowBucket, NormalizedTrade, PricePoint } from '../domain/types'

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0

export function bucketizeTrades(trades: NormalizedTrade[]): FlowBucket[] {
  const logMin = Math.log10(MARKET.bucketMinUsd)
  const logMax = Math.log10(MARKET.bucketMaxUsd)
  const range = logMax - logMin
  const buckets: FlowBucket[] = Array.from({ length: MARKET.bucketCount }, (_, index) => {
    const low = 10 ** (logMin + (index / MARKET.bucketCount) * range)
    const high = 10 ** (logMin + ((index + 1) / MARKET.bucketCount) * range)
    return { low, high, center: Math.sqrt(low * high), buy: 0, sell: 0, count: 0 }
  })
  for (const trade of trades) {
    const normalized = (Math.log10(Math.max(MARKET.bucketMinUsd, trade.quoteQuantity)) - logMin) / range
    const index = clamp(Math.floor(normalized * MARKET.bucketCount), 0, MARKET.bucketCount - 1)
    buckets[index][trade.side] += trade.quoteQuantity
    buckets[index].count += 1
  }
  return buckets
}

export function buildPriceSeries(trades: NormalizedTrade[], timeframe: number): PricePoint[] {
  if (!trades.length) return []
  const interval = Math.max(1_000, Math.ceil(timeframe / 150 / 1_000) * 1_000)
  const groups = new Map<number, PricePoint>()
  for (const trade of trades) {
    const timestamp = Math.floor(trade.timestamp / interval) * interval
    const point = groups.get(timestamp) ?? { timestamp, price: trade.price, buyVolume: 0, sellVolume: 0 }
    point.price = trade.price
    if (trade.side === 'buy') point.buyVolume += trade.quoteQuantity
    else point.sellVolume += trade.quoteQuantity
    groups.set(timestamp, point)
  }
  return [...groups.values()].sort((a, b) => a.timestamp - b.timestamp).slice(-180)
}

export function coefficientOfVariation(values: number[]): number {
  if (values.length === 0) return Infinity
  const average = mean(values)
  if (average === 0) return Infinity
  const variance = mean(values.map((value) => (value - average) ** 2))
  return Math.sqrt(variance) / average
}

export function formatUsd(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) >= 1e9) return `$${(value / 1e9).toFixed(digits)}B`
  if (Math.abs(value) >= 1e6) return `$${(value / 1e6).toFixed(digits)}M`
  if (Math.abs(value) >= 1e3) return `$${(value / 1e3).toFixed(digits)}K`
  return `$${value.toFixed(value >= 100 ? 0 : 2)}`
}

export const formatPrice = (value: number) => value ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) : '—'
export const formatCount = (value: number) => new Intl.NumberFormat('en-US', { notation: value > 999_999 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(value)
