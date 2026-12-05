import { create } from 'zustand'

export interface ToastItem {
  id: string
  message: string
  kind: 'info' | 'error'
}

interface ToastState {
  toasts: ToastItem[]
  push: (message: string, kind?: 'info' | 'error') => void
  dismiss: (id: string) => void
  clear: () => void
}

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (message, kind = 'info') => {
    const id = crypto.randomUUID()
    set((s) => ({ toasts: [...s.toasts, { id, message, kind }] }))
    window.setTimeout(
      () => get().dismiss(id),
      kind === 'error' ? 6500 : 3800,
    )
  },
  dismiss: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  clear: () => set({ toasts: [] }),
}))
