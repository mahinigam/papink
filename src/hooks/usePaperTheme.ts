import { useEffect, useMemo } from 'react'
import { getPaperNoise } from '../lib/noise'
import { buildTheme, PAPERS } from '../lib/papers'
import { useSettings } from '../store/settings'
import { useEffectiveLighting } from './useEffectiveLighting'

export function usePaperTheme() {
  const settings = useSettings()
  const noise = useMemo(() => getPaperNoise(), [])
  const { surface, effectiveWarmth } = useEffectiveLighting()
  const style = useMemo(
    () => buildTheme(settings, noise, surface),
    [settings, noise, surface],
  )
  const preset = PAPERS[settings.paper]

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', surface.paperHex)
    document.documentElement.style.background = surface.paperHex
  }, [surface.paperHex])

  return { style, preset, settings, noise, surface, effectiveWarmth }
}
