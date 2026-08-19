import { useSyncExternalStore } from 'react'
import { marketStore } from '../store/marketStore'

export const useMarket = () => useSyncExternalStore(marketStore.subscribe, marketStore.getSnapshot, marketStore.getSnapshot)
