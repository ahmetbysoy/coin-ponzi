export type TradeSide = 'buy' | 'sell'
export type ConnectionStatus = 'idle' | 'queued' | 'connecting' | 'live' | 'stale' | 'error' | 'stopped'
export type Timeframe = 60_000 | 300_000 | 900_000 | 3_600_000

export interface NormalizedTrade {
  id: string
  source: string
  symbol: 'BTC/USD'
  price: number
  baseQuantity: number
  quoteQuantity: number
  side: TradeSide
  timestamp: number
  receivedAt: number
  latencyMs: number
}

export interface SourceStatus {
  id: string
  label: string
  market: string
  status: ConnectionStatus
  accepted: number
  rejected: number
  reconnects: number
  lastTradeAt: number
  message?: string
}

export interface FlowBucket {
  low: number
  high: number
  center: number
  buy: number
  sell: number
  count: number
}

export type SignalKind = 'flow' | 'whale' | 'burst' | 'spread' | 'velocity'
export interface MarketSignal {
  id: string
  kind: SignalKind
  side: TradeSide
  title: string
  detail: string
  strength: number
  timestamp: number
  source?: string
}

export interface PricePoint {
  timestamp: number
  price: number
  buyVolume: number
  sellVolume: number
}

export interface VenueQuote {
  source: string
  price: number
  timestamp: number
}

export interface MarketSnapshot {
  revision: number
  running: boolean
  timeframe: Timeframe
  updatedAt: number
  firstTradeAt: number
  lastPrice: number
  priceChange: number
  tradeCount: number
  totalVolume: number
  buyVolume: number
  sellVolume: number
  imbalance: number
  vwap: number
  avgLatency: number
  maxLatency: number
  tradesPerSecond: number
  whaleThreshold: number
  whaleCount: number
  droppedTrades: number
  buckets: FlowBucket[]
  priceSeries: PricePoint[]
  tape: NormalizedTrade[]
  signals: MarketSignal[]
  sources: SourceStatus[]
  quotes: VenueQuote[]
}

export interface ExchangeAdapterEvents {
  trade: NormalizedTrade
  status: SourceStatus
}
