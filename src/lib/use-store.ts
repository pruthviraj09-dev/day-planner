'use client'
import { useSyncExternalStore } from 'react'
import { edition, subscribe } from './store'
export const useStore = () => useSyncExternalStore(subscribe, edition, () => 0)
