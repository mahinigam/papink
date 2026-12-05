import { create } from 'zustand'

interface PwaState {
  needRefresh: boolean
  offlineReady: boolean
  checking: boolean
  installing: boolean
  installProgress: number
  statusMessage: string | null
  registration: ServiceWorkerRegistration | null
  update: (() => Promise<void>) | null
  setNeedRefresh: (value: boolean) => void
  setOfflineReady: (value: boolean) => void
  setRegistration: (reg: ServiceWorkerRegistration | null) => void
  setUpdate: (fn: (() => Promise<void>) | null) => void
  checkForUpdates: () => Promise<void>
}

export const usePwa = create<PwaState>((set, get) => ({
  needRefresh: false,
  offlineReady: false,
  checking: false,
  installing: false,
  installProgress: 0,
  statusMessage: null,
  registration: null,
  update: null,

  setNeedRefresh: (value) => set({ needRefresh: value }),
  setOfflineReady: (value) => set({ offlineReady: value }),
  setRegistration: (registration) => set({ registration }),
  setUpdate: (fn) => set({ update: fn }),

  checkForUpdates: async () => {
    const { checking, installing, needRefresh, update, registration } = get()
    if (checking || installing) return

    if (needRefresh && update) {
      set({
        installing: true,
        installProgress: 1,
        statusMessage: 'Installing update…',
      })
      await update()
      return
    }

    if (!registration) {
      set({
        statusMessage: 'Updates are only available in the installed app.',
      })
      return
    }

    set({
      checking: true,
      installing: false,
      installProgress: 0.1,
      statusMessage: 'Checking for updates…',
    })

    try {
      await registration.update()

      if (registration.waiting) {
        set({
          checking: false,
          installing: true,
          needRefresh: true,
          installProgress: 1,
          statusMessage: 'Installing update…',
        })
        await get().update?.()
        return
      }

      const incoming = registration.installing
      if (incoming) {
        set({
          checking: false,
          installing: true,
          installProgress: 0.2,
          statusMessage: 'Downloading update…',
        })

        const progressTimer = window.setInterval(() => {
          set((state) => {
            if (!state.installing) return state
            const next = Math.min(0.92, state.installProgress + 0.08)
            return { installProgress: next }
          })
        }, 250)

        const onStateChange = () => {
          if (incoming.state === 'installed') {
            window.clearInterval(progressTimer)
            incoming.removeEventListener('statechange', onStateChange)
            set({
              installing: true,
              needRefresh: true,
              installProgress: 1,
              statusMessage: 'Installing update…',
            })
            void get().update?.()
          } else if (incoming.state === 'redundant') {
            window.clearInterval(progressTimer)
            incoming.removeEventListener('statechange', onStateChange)
            set({
              installing: false,
              installProgress: 0,
              statusMessage: 'Update failed. Please try again.',
            })
          }
        }

        incoming.addEventListener('statechange', onStateChange)
        return
      }

      set({
        checking: false,
        installing: false,
        installProgress: 0,
        statusMessage: 'You’re on the latest version.',
      })
    } catch {
      set({
        checking: false,
        installing: false,
        installProgress: 0,
        statusMessage: 'Could not check for updates while offline.',
      })
    }
  },
}))
