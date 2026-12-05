import { useCallback, useEffect, useState } from 'react'

export function useFullscreen() {
  const supported =
    typeof document !== 'undefined' && Boolean(document.fullscreenEnabled)
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  )

  useEffect(() => {
    if (!supported) return
    const onChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [supported])

  const enter = useCallback(async () => {
    if (!supported || document.fullscreenElement) return false
    try {
      await document.documentElement.requestFullscreen()
      return true
    } catch {
      return false
    }
  }, [supported])

  const exit = useCallback(async () => {
    if (!document.fullscreenElement) return
    try {
      await document.exitFullscreen()
    } catch {
      /* ignore exit errors */
    }
  }, [])

  const toggle = useCallback(async () => {
    if (document.fullscreenElement) {
      await exit()
      return false
    }
    return enter()
  }, [enter, exit])

  return { supported, isFullscreen, enter, exit, toggle }
}
