export class TokenBucket {
  private tokens: number
  private lastRefill = performance.now()

  constructor(private readonly capacity: number, private readonly refillPerSecond: number) {
    this.tokens = capacity
  }

  tryTake(count = 1): boolean {
    this.refill()
    if (this.tokens < count) return false
    this.tokens -= count
    return true
  }

  private refill(): void {
    const now = performance.now()
    const elapsed = (now - this.lastRefill) / 1000
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerSecond)
    this.lastRefill = now
  }
}

export class ConnectionScheduler {
  private queue: Array<() => Promise<void>> = []
  private active = 0
  private timer: number | undefined

  constructor(private readonly concurrency: number, private readonly staggerMs: number) {}

  schedule(task: () => Promise<void>): void {
    this.queue.push(task)
    this.pump()
  }

  clear(): void {
    this.queue = []
    if (this.timer) window.clearTimeout(this.timer)
  }

  private pump(): void {
    if (this.active >= this.concurrency || this.queue.length === 0) return
    const task = this.queue.shift()!
    this.active += 1
    task().catch(() => undefined).finally(() => {
      this.active -= 1
      this.timer = window.setTimeout(() => this.pump(), this.staggerMs)
    })
    if (this.active < this.concurrency && this.queue.length > 0) {
      this.timer = window.setTimeout(() => this.pump(), this.staggerMs)
    }
  }
}
