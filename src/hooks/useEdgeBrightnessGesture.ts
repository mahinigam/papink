import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { useSettings } from '../store/settings'

type GesturePhase = 'idle' | 'arming' | 'dragging' | 'settling'

interface UseEdgeBrightnessGestureOptions {
  sheetRef: RefObject<HTMLElement | null>
  enabled: boolean
}

export function useEdgeBrightnessGesture({
  sheetRef,
  enabled,
}: UseEdgeBrightnessGestureOptions) {
  const brightness = useSettings((s) => s.brightness)
  const setBrightness = useSettings((s) => s.setBrightness)

  const [phase, setPhase] = useState<GesturePhase>('idle')
  const [hudVisible, setHudVisible] = useState(false)

  const phaseRef = useRef<GesturePhase>('idle')
  const activePointersRef = useRef<Set<number>>(new Set())
  const trackingIdRef = useRef<number | null>(null)
  const startYRef = useRef(0)
  const startXRef = useRef(0)
  const startBrightnessRef = useRef(0)
  const sheetHeightRef = useRef(600)
  const lastHapticStopRef = useRef<number | null>(null)
  const suppressTapUntilRef = useRef(0)
  const fadeTimerRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)
  const pendingValueRef = useRef<number | null>(null)

  const setPhaseSync = useCallback((next: GesturePhase) => {
    phaseRef.current = next
    setPhase(next)
  }, [])

  const clearFadeTimer = useCallback(() => {
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current)
      fadeTimerRef.current = null
    }
  }, [])

  const scheduleHudFade = useCallback(() => {
    clearFadeTimer()
    fadeTimerRef.current = window.setTimeout(() => {
      setHudVisible(false)
      setPhaseSync('idle')
    }, 900)
  }, [clearFadeTimer, setPhaseSync])

  /** Allows keyboard shortcuts or external controls to flash the same HUD pill. */
  const flashHud = useCallback(() => {
    setHudVisible(true)
    setPhaseSync('settling')
    scheduleHudFade()
  }, [scheduleHudFade, setPhaseSync])

  const consumeSuppressedTap = useCallback(() => {
    return performance.now() < suppressTapUntilRef.current
  }, [])

  useEffect(() => {
    const el = sheetRef.current
    if (!el || !enabled) return

    const cancelGesture = (pointerId?: number) => {
      if (pointerId !== undefined && el.hasPointerCapture(pointerId)) {
        el.releasePointerCapture(pointerId)
      }
      trackingIdRef.current = null
      if (phaseRef.current === 'dragging') {
        scheduleHudFade()
      } else {
        setPhaseSync('idle')
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      activePointersRef.current.add(e.pointerId)

      if (activePointersRef.current.size > 1) {
        if (trackingIdRef.current !== null) cancelGesture(trackingIdRef.current)
        return
      }

      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return

      const target = e.target as HTMLElement | null
      if (
        target?.closest('button, a, input, textarea, [data-no-gesture="true"]')
      ) {
        return
      }
      if (window.getSelection()?.toString().trim()) return

      const rect = el.getBoundingClientRect()
      const edgeWidth = Math.min(64, Math.max(36, rect.width * 0.12))
      const localX = e.clientX - rect.left

      if (localX < 0 || localX > edgeWidth) return

      clearFadeTimer()
      trackingIdRef.current = e.pointerId
      startXRef.current = e.clientX
      startYRef.current = e.clientY
      startBrightnessRef.current = useSettings.getState().brightness
      sheetHeightRef.current = Math.max(320, rect.height)
      lastHapticStopRef.current = null
      setPhaseSync('arming')
    }

    const onPointerMove = (e: PointerEvent) => {
      if (trackingIdRef.current !== e.pointerId) return

      const dx = e.clientX - startXRef.current
      const dy = e.clientY - startYRef.current

      if (phaseRef.current === 'arming') {
        if (Math.abs(dx) >= 10 && Math.abs(dx) >= Math.abs(dy)) {
          cancelGesture(e.pointerId)
          return
        }
        if (Math.abs(dy) >= 10 && Math.abs(dy) > Math.abs(dx) * 1.4) {
          el.setPointerCapture(e.pointerId)
          setPhaseSync('dragging')
          setHudVisible(true)
        } else {
          return
        }
      }

      if (phaseRef.current === 'dragging') {
        const travel = sheetHeightRef.current * 0.6
        const delta = -dy / travel
        const next = Math.min(
          1,
          Math.max(0, startBrightnessRef.current + delta),
        )
        pendingValueRef.current = next

        const stop =
          next <= 0.005
            ? 0
            : next >= 0.995
              ? 100
              : Math.abs(next - 0.5) < 0.012
                ? 50
                : null
        if (stop !== null && stop !== lastHapticStopRef.current) {
          lastHapticStopRef.current = stop
          navigator.vibrate?.(6)
        }

        if (rafRef.current === null) {
          rafRef.current = window.requestAnimationFrame(() => {
            rafRef.current = null
            if (pendingValueRef.current !== null) {
              setBrightness(pendingValueRef.current)
              pendingValueRef.current = null
            }
          })
        }
      }
    }

    const onPointerUpOrCancel = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId)
      if (trackingIdRef.current !== e.pointerId) return

      const wasDragging = phaseRef.current === 'dragging'
      if (el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId)
      }
      trackingIdRef.current = null

      if (wasDragging) {
        suppressTapUntilRef.current = performance.now() + 260
        setPhaseSync('settling')
        scheduleHudFade()
      } else {
        setPhaseSync('idle')
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      if (phaseRef.current === 'dragging') {
        e.preventDefault()
      }
    }

    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', onPointerUpOrCancel)
    el.addEventListener('pointercancel', onPointerUpOrCancel)
    el.addEventListener('touchmove', onTouchMove, { passive: false })

    return () => {
      clearFadeTimer()
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', onPointerUpOrCancel)
      el.removeEventListener('pointercancel', onPointerUpOrCancel)
      el.removeEventListener('touchmove', onTouchMove)
    }
  }, [sheetRef, enabled, setBrightness, scheduleHudFade, clearFadeTimer, setPhaseSync])

  return {
    isDragging: phase === 'dragging',
    hudVisible,
    brightnessPct: Math.round(brightness * 100),
    consumeSuppressedTap,
    flashHud,
  }
}
