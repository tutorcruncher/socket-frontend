import { useCallback } from 'react'
import { useConfig } from '@/config/context'
import { pushEvent } from './analytics'

/**
 * Reports a widget event: to the host page's `event_callback`, and to the
 * company's Tag Manager `dataLayer` when the page has one.
 */
export function useEventCallback() {
  const config = useConfig()
  return useCallback(
    (name: string, data: unknown) => {
      if (config.preview) return
      pushEvent(name, config.kind)
      try {
        config.event_callback(name, data)
      } catch (e) {
        console.error('event_callback threw', e)
      }
    },
    [config],
  )
}
