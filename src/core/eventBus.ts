type Listener<T> = (payload: T) => void

export class TypedEventBus<Events extends object> {
  private listeners = new Map<keyof Events, Set<Listener<never>>>()

  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    const group = this.listeners.get(event) ?? new Set<Listener<never>>()
    group.add(listener as Listener<never>)
    this.listeners.set(event, group)
    return () => this.off(event, listener)
  }

  off<K extends keyof Events>(event: K, listener: Listener<Events[K]>): void {
    this.listeners.get(event)?.delete(listener as Listener<never>)
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    this.listeners.get(event)?.forEach((listener) => {
      try { (listener as Listener<Events[K]>)(payload) } catch (error) { console.error(`[event:${String(event)}]`, error) }
    })
  }

  clear(): void { this.listeners.clear() }
}
