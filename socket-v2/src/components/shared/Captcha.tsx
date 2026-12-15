import { useLayoutEffect, useRef, useState } from 'react'
import { useConfig } from '@/config/context'

/** The message TutorCruncher's captcha frame posts: a token, or '' once it expires or fails. */
const TOKEN_MESSAGE = 'tc-turnstile'

/**
 * Cloudflare Turnstile, in a frame on TutorCruncher's own domain (options'
 * `captcha_url`), the only domain its key allows. The frame posts its token to this
 * page's origin, and only when that origin is one of the company's websites.
 *
 * A token passes once, so the form remounts this (`key`) after every attempt to get
 * a fresh one. `onToken('')` means there is no usable token.
 */
export function Captcha({ onToken }: { onToken: (token: string) => void }) {
  const config = useConfig()
  const frameRef = useRef<HTMLIFrameElement>(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken
  const [solved, setSolved] = useState(false)

  const src = (() => {
    if (!config.captcha_url) return null
    const url = new URL(config.captcha_url, window.location.href)
    url.searchParams.set('origin', window.location.origin)
    return url
  })()
  const frameOrigin = src?.origin

  // Listening before the frame can load, so a token it posts at once isn't missed.
  useLayoutEffect(() => {
    if (!frameOrigin) return
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== frameOrigin || event.source !== frameRef.current?.contentWindow) return
      if (event.data?.type !== TOKEN_MESSAGE) return
      const token = typeof event.data.token === 'string' ? event.data.token : ''
      setSolved(!!token)
      onTokenRef.current(token)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [frameOrigin])

  if (!src) return null
  return (
    <iframe
      ref={frameRef}
      src={src.toString()}
      title={config.get_text('captcha_title')}
      // Turnstile's widget is 300x65; a little room stops its border clipping.
      className="tw:block tw:w-[304px] tw:max-w-full tw:h-[70px] tw:border-0"
      data-solved={solved || undefined}
    />
  )
}
