import { useEffect, useRef } from 'react'
import { Braces, SplitSquareVertical } from 'lucide-react'
import { formatUsd } from '../analytics/math'
import type { FlowBucket, MarketSnapshot } from '../domain/types'

export function FlowDistribution({ market }: { market: MarketSnapshot }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const targetRef = useRef<FlowBucket[]>(market.buckets)
  const currentRef = useRef(market.buckets.map((bucket) => ({ ...bucket, buy: 0, sell: 0 })))
  targetRef.current = market.buckets

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    let frame = 0
    let raf = 0
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()

    const draw = () => {
      raf = requestAnimationFrame(draw)
      frame += 1
      const width = canvas.clientWidth, height = canvas.clientHeight
      if (!width || !height) return
      context.clearRect(0, 0, width, height)
      const target = targetRef.current
      if (currentRef.current.length !== target.length) currentRef.current = target.map((bucket) => ({ ...bucket, buy: 0, sell: 0 }))
      const current = currentRef.current
      let max = 1
      for (let index = 0; index < target.length; index++) {
        current[index].buy += (target[index].buy - current[index].buy) * 0.12
        current[index].sell += (target[index].sell - current[index].sell) * 0.12
        max = Math.max(max, current[index].buy, current[index].sell)
      }
      const center = width / 2
      const labelSpace = width < 560 ? 54 : 74
      const sideWidth = center - labelSpace - 18
      const top = 16, bottom = 22
      const row = (height - top - bottom) / target.length
      context.strokeStyle = 'rgba(150, 160, 184, .14)'
      context.setLineDash([3, 4])
      context.beginPath(); context.moveTo(center, top); context.lineTo(center, height - bottom); context.stroke(); context.setLineDash([])

      for (let index = 0; index < target.length; index++) {
        const reverseIndex = target.length - 1 - index
        const bucket = current[reverseIndex]
        const y = top + index * row
        const buyWidth = Math.sqrt(bucket.buy / max) * sideWidth
        const sellWidth = Math.sqrt(bucket.sell / max) * sideWidth
        const alphaBuy = .22 + .7 * Math.sqrt(bucket.buy / max)
        const alphaSell = .22 + .7 * Math.sqrt(bucket.sell / max)
        context.fillStyle = `rgba(112, 221, 194, ${alphaBuy})`
        context.fillRect(center - labelSpace - buyWidth, y + .5, buyWidth, Math.max(1, row - 1))
        context.fillStyle = `rgba(239, 135, 172, ${alphaSell})`
        context.fillRect(center + labelSpace, y + .5, sellWidth, Math.max(1, row - 1))

        if (index % 10 === 0 || index === target.length - 1) {
          context.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
          context.fillStyle = 'rgba(180, 187, 205, .72)'
          context.textAlign = 'center'
          context.textBaseline = 'middle'
          context.fillText(formatUsd(bucket.center, 0).replace('$', ''), center, y + row / 2)
          context.strokeStyle = 'rgba(150, 160, 184, .08)'
          context.beginPath(); context.moveTo(10, y); context.lineTo(width - 10, y); context.stroke()
        }
      }
      if (frame % 120 === 0) frame = 0
    }
    draw()
    return () => { cancelAnimationFrame(raf); observer.disconnect() }
  }, [])

  const maxBucket = Math.max(...market.buckets.map((bucket) => Math.max(bucket.buy, bucket.sell)), 0)
  return <section className="panel flow-panel">
    <div className="panel-head">
      <div><span className="eyebrow">LOG SIZE DISTRIBUTION · 60 BUCKETS</span><h2>Agresif order flow profili</h2></div>
      <div className="flow-summary"><span className="buy"><i/>BUY</span><span className="axis-pill"><SplitSquareVertical size={13}/>USD SIZE</span><span className="sell"><i/>SELL</span></div>
    </div>
    <div className="flow-canvas-wrap"><canvas ref={canvasRef}/>{!market.tradeCount && <div className="canvas-empty"><Braces size={21}/><span>Normalize edilmiş akış bekleniyor</span></div>}</div>
    <div className="flow-footer"><span>Ölçek: log10($1—$10M)</span><span>Genişlik: √notional</span><span>Peak bucket: {formatUsd(maxBucket)}</span></div>
  </section>
}
