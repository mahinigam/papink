import { useEffect, useMemo, useState } from 'react'
import { autoLightingCurve, resolvePaperSurface } from '../lib/lighting'
import { useSettings } from '../store/settings'

export function useEffectiveLighting() {
  const paper = useSettings((s) => s.paper)
  const brightness = useSettings((s) => s.brightness)
  const manualWarmth = useSettings((s) => s.warmth)
  const contrast = useSettings((s) => s.contrast)
  const grain = useSettings((s) => s.grain)
  const vignette = useSettings((s) => s.vignette)
  const inkBleed = useSettings((s) => s.inkBleed)
  const autoWarmth = useSettings((s) => s.autoWarmth)
  const schedule = useSettings((s) => s.autoWarmthSchedule)

  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    if (!autoWarmth) return

    const tick = () => setNow(new Date())

    const msUntilNextMin = (60 - new Date().getSeconds()) * 1000 + 50
    let intervalId: number | undefined
    const timeoutId = window.setTimeout(() => {
      tick()
      intervalId = window.setInterval(tick, 60_000)
    }, msUntilNextMin)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.clearTimeout(timeoutId)
      if (intervalId !== undefined) window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [autoWarmth])

  const effectiveWarmth = useMemo(
    () => (autoWarmth ? autoLightingCurve(now, schedule) : manualWarmth),
    [autoWarmth, now, schedule, manualWarmth],
  )

  const surface = useMemo(
    () =>
      resolvePaperSurface({
        paper,
        brightness,
        warmth: effectiveWarmth,
        contrast,
        grain,
        vignette,
        inkBleed,
      }),
    [paper, brightness, effectiveWarmth, contrast, grain, vignette, inkBleed],
  )

  return { surface, effectiveWarmth }
}
