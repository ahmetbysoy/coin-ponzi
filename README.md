# Ramazan Flow

**Canlı terminal:** https://coin-ponzi.vercel.app

Gerçek zamanlı, salt-okunur BTC/USD market-microstructure terminali. React + Vite + TypeScript ile modüler olarak yeniden yazıldı. Sentetik veri, mock işlem veya rastgele fiyat üretmez.

## Çalıştırma

```bash
npm install
npm run dev
```

Üretim kontrolü:

```bash
npm run build
npm run preview
```

## Veri kaynakları

- Binance Spot
- Binance Futures
- Bybit Spot
- OKX Spot
- Coinbase Advanced Trade
- Kraken WebSocket v2
- Bitstamp Spot
- Gate.io Spot
- Bitfinex Spot

Her adapter kendi endpoint, abonelik mesajı ve payload parser'ına sahiptir. Exchange sembolleri ve alanları ortak `NormalizedTrade` şemasına dönüştürülür.

> Bazı borsalar istemcinin ülkesine/IP bölgesine göre WebSocket erişimini kısıtlayabilir. Böyle bir durumda ilgili kaynak hata durumuna geçer; diğer kaynakların akışı devam eder.

## Mimari

```text
Exchange WebSockets
  → BaseExchangeAdapter (health check / reconnect / backoff)
  → ExchangeManager (staggered connection scheduler)
  → IngestionPipeline (validation / dedupe / bounded queue / micro-batch)
  → MarketStore (rolling window / normalized state)
  → SignalEngine + Analytics
  → React external-store subscribers
  → SVG + DPR-aware Canvas UI
```

### Veri korumaları

- Fiyat, miktar ve timestamp şema doğrulaması
- Kaynak + trade ID tabanlı dedupe
- 25.000 olaylık bounded ingestion queue
- 2.000 olaylık micro-batch tüketimi
- 60.000 işlem rolling buffer
- Connection concurrency ve stagger limiti
- Exponential backoff + jitter
- Reconnect token bucket
- 20 saniyelik stale stream recovery
- UI yayınlarının 250 ms ile coalesce edilmesi

## Gerçek analizler

- 60 logaritmik USD işlem-boyutu kovası
- Ayrı agresif alış/satış profili
- Rolling VWAP ve notional imbalance
- Trade velocity (10 saniye)
- Exchange timestamp latency
- Büyük piyasa emri tespiti
- 120 ms parçalı emir/burst tespiti
- 20 saniyelik order-flow dengesizliği
- Borsalar arası taze fiyat ayrışması
- Hacim ivmesi

## Önemli sınır

Bu proje bir emir yürütme sistemi veya gerçek HFT motoru değildir. Tarayıcı WebSocket akışlarını analiz eden read-only terminaldir; yatırım tavsiyesi vermez ve emir göndermez. Gerçek düşük-gecikmeli yürütme için co-located backend, exchange-native binary feeds, clock synchronization, risk engine ve authenticated order gateways gerekir.
