import { useCallback, useRef, useState } from 'react'
import type { Point } from './classrooms'

export type LocateStatus = 'idle' | 'locating' | 'located' | 'failed'

/**
 * Where the visitor is, from their browser, once they ask. The point stays in the
 * page: it is only compared with places the widget already has, never sent anywhere.
 * `supported` is false where the browser has no geolocation (or no secure context).
 */
export function useVisitorLocation() {
  const supported = typeof navigator !== 'undefined' && 'geolocation' in navigator
  const [status, setStatus] = useState<LocateStatus>('idle')
  const [point, setPoint] = useState<Point | null>(null)
  // Each ask's number: an answer to one since cancelled, or replaced, is ignored.
  const asked = useRef(0)

  const locate = useCallback(() => {
    if (!supported) return
    const ask = ++asked.current
    setStatus('locating')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (ask !== asked.current) return
        setPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setStatus('located')
      },
      () => ask === asked.current && setStatus('failed'),
      // A rough fix is plenty to rank venues, and a cached one saves asking the GPS again.
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 },
    )
  }, [supported])

  // Also cancels an ask: a permission prompt left unanswered never calls back, and
  // `timeout` doesn't count the time it waits there.
  const clear = useCallback(() => {
    asked.current++
    setPoint(null)
    setStatus('idle')
  }, [])

  return { supported, status, point, locate, clear }
}
