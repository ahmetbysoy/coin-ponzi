import type { Timeframe } from './domain/types'

export const MARKET = {
  canonicalSymbol: 'BTC/USD' as const,
  minPrice: 1_000,
  maxPrice: 1_000_000,
  minQuoteSize: 0.01,
  maxFutureSkewMs: 5_000,
  maxPastAgeMs: 60_000,
  bucketMinUsd: 1,
  bucketMaxUsd: 10_000_000,
  bucketCount: 60,
  maxBufferedTrades: 60_000,
  pipelineQueueLimit: 25_000,
  pipelineBatchSize: 2_000,
  publishIntervalMs: 250,
  staleAfterMs: 20_000,
  connectStaggerMs: 350,
  maxConcurrentConnections: 3,
}

export const TIMEFRAMES: Array<{ value: Timeframe; label: string }> = [
  { value: 60_000, label: '1M' },
  { value: 300_000, label: '5M' },
  { value: 900_000, label: '15M' },
  { value: 3_600_000, label: '1H' },
]

export const DEFAULT_WHALE_THRESHOLD = 250_000
