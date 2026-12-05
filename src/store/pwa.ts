import { create } from 'zustand'

interface PwaState {
  needRefresh: boolean
  offlineReady: boolean
  update: (() => Promise<void>) | null
  setNeedRefresh: (value: boolean) => void
  setOfflineReady: (value: boolean) => void
  setUpdate: (fn: (() => Promise<void>) | null) => void
}

export const usePwa = create<PwaState>((set) => ({
  needRefresh: false,
  offlineReady: false,
  update: null,
  setNeedRefresh: (value) => set({ needRefresh: value }),
  setOfflineReady: (value) => set({ offlineReady: value }),
  setUpdate: (fn) => set({ update: fn }),
}))
