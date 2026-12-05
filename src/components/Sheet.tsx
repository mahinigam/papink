import { useEffect, useRef, type ReactNode } from 'react'

interface SheetProps {
  open: boolean
  onClose: () => void
  side: 'left' | 'right'
  labelledBy: string
  children: ReactNode
}

/**
 * A native <dialog> styled as a side sheet or bottom sheet. Using showModal
 * gives us a focus trap, Escape-to-close, and an inert background for free.
 */
export function Sheet({
  open,
  onClose,
  side,
  labelledBy,
  children,
}: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const handleClose = () => onClose()
    dialog.addEventListener('close', handleClose)
    return () => dialog.removeEventListener('close', handleClose)
  }, [onClose])

  return (
    <dialog
      ref={ref}
      className="sheet-dialog"
      aria-labelledby={labelledBy}
      onPointerDown={(event) => {
        if (event.target === ref.current) onClose()
      }}
    >
      <div className="sheet-panel" data-side={side}>
        {children}
      </div>
    </dialog>
  )
}
