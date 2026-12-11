import { useCallback, useEffect, useMemo, useState } from 'react'
import { useApi, useConfig } from '@/config/context'
import type { ApiError } from '@/api/client'
import type { CheckClientResponse, ClientDetails, SsoSession } from '@/api/types'
import { PREVIEW_SESSION } from '@/api/previewClient'

/** The message TutorCruncher's sign-in pop-up posts to the page that opened it. */
const SSO_MESSAGE = 'tc-widget-sso'

export interface AppointmentAuth {
  /** Who signed in and the students they can book for, or null when signed out. */
  client: ClientDetails | null
  /** The `X-Widget-SSO` header every signed-in request carries; empty when signed out. */
  headers: Record<string, string>
  /** Lesson id -> ids of the client's students already on it. */
  attendees: Record<number, number[]> | null
  /** The client's credit, when the company lets clients see it. */
  credit: { amount: string; currency: string } | null
  /** False when the company's Client login is off: there is no way to sign in. */
  canSignIn: boolean
  /** Why the last sign-in didn't open: the browser blocked the pop-up. */
  signinNote: 'popup_blocked' | null
  signin: () => void
  signout: () => void
  refreshAttendees: () => Promise<void>
  /** Call with a refused request: a 401 means the sign-in ran out, so drop it. */
  handleError: (err: unknown) => void
}

/** The signed payload's expiry, read without trusting it: the server checks the signature. */
export function ssoExpiry(ssoData: string): number | null {
  try {
    const json = atob(ssoData.replace(/-/g, '+').replace(/_/g, '/'))
    const exp = (JSON.parse(json) as { exp?: unknown }).exp
    return typeof exp === 'number' ? exp : null
  } catch {
    return null
  }
}

export const storageKey = (publicKey: string) => `_tcw_sso_${publicKey}`

/** This tab's sign-in for the widget, or null when there is none or it has run out (and is then dropped). */
export function readSession(publicKey: string, store?: Storage): SsoSession | null {
  try {
    // Inside the try: reading sessionStorage throws where the browser blocks storage.
    const storage = store ?? window.sessionStorage
    const raw = storage.getItem(storageKey(publicKey))
    if (!raw) return null
    const session = JSON.parse(raw) as SsoSession
    const exp = ssoExpiry(session.sso_data)
    // A day-long sign-in that has run out would only earn a 401.
    if (!exp || exp * 1000 < Date.now()) {
      storage.removeItem(storageKey(publicKey))
      return null
    }
    return session
  } catch {
    return null
  }
}

/**
 * A client's sign-in on a services widget. They sign in on TutorCruncher's own login
 * page in a pop-up (`branch.auth_url`), which posts a payload signed with the
 * company's secret key back to this page and closes. The payload travels in the
 * `X-Widget-SSO` header for a day, and is kept for this tab only (sessionStorage).
 */
export function useAppointmentAuth(): AppointmentAuth {
  const config = useConfig()
  const api = useApi()
  const publicKey = config.public_key
  const [session, setSession] = useState<SsoSession | null>(() =>
    // The preview starts signed out, whatever this browser signed in to elsewhere.
    config.preview ? null : readSession(publicKey),
  )
  const [check, setCheck] = useState<CheckClientResponse | null>(null)
  const [signinNote, setSigninNote] = useState<AppointmentAuth['signinNote']>(null)

  const headers = useMemo<Record<string, string>>(
    (): Record<string, string> =>
      session ? { 'X-Widget-SSO': `${session.sso_data}.${session.signature}` } : {},
    [session],
  )

  const signout = useCallback(() => {
    window.sessionStorage.removeItem(storageKey(publicKey))
    setSession(null)
    setCheck(null)
  }, [publicKey])

  const handleError = useCallback(
    (err: unknown) => {
      if ((err as ApiError | null)?.status === 401) signout()
    },
    [signout],
  )

  const refreshAttendees = useCallback(async () => {
    if (!session) return
    try {
      const { data } = await api.get<CheckClientResponse>('check-client', undefined, { headers })
      setCheck(data)
    } catch (e) {
      handleError(e)
    }
  }, [api, headers, session, handleError])

  useEffect(() => {
    void refreshAttendees()
  }, [refreshAttendees])

  const signin = useCallback(() => {
    // The editor's preview signs in a test client, kept in the page only, so the
    // admin can try booking as a parent would.
    if (config.preview) {
      setSession(PREVIEW_SESSION)
      return
    }
    if (!config.auth_url) return
    const authOrigin = new URL(config.auth_url, window.location.href).origin
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== authOrigin || event.data?.type !== SSO_MESSAGE) return
      window.removeEventListener('message', onMessage)
      const { sso_data, signature, client } = event.data as SsoSession & { type: string }
      const next: SsoSession = { sso_data, signature, client }
      window.sessionStorage.setItem(storageKey(publicKey), JSON.stringify(next))
      setSession(next)
    }
    window.addEventListener('message', onMessage)
    const url = new URL(config.auth_url, window.location.href)
    // The pop-up posts only to this origin, and only if it is one of the company's websites.
    url.searchParams.set('origin', window.location.origin)
    const popup = window.open(url.toString(), 'tc-widget-sign-in', 'width=520,height=720,left=100,top=100,scrollbars,resizable')
    setSigninNote(popup ? null : 'popup_blocked')
  }, [config.auth_url, config.preview, publicKey])

  const attendees = useMemo(() => {
    if (!check) return null
    const byLesson: Record<number, number[]> = {}
    for (const student of check.students) {
      for (const lesson of student.booked) (byLesson[lesson] ??= []).push(student.id)
    }
    return byLesson
  }, [check])

  return {
    client: session?.client ?? null,
    headers,
    attendees,
    credit: check?.credit_balance ?? null,
    // The preview offers sign-in as a visitor sees it, and signs in its test client.
    canSignIn: !!config.auth_url || config.preview,
    signinNote,
    signin,
    signout,
    refreshAttendees,
    handleError,
  }
}
