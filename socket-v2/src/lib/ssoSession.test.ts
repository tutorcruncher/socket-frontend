import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SsoSession } from '@/api/types'
import { readSession, ssoExpiry, storageKey } from './useAppointmentAuth'

/** `sso_data` as TutorCruncher signs it: URL-safe base64 of the JSON payload, padded. */
const ssoData = (payload: object) => Buffer.from(JSON.stringify(payload)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_')

/** A Storage holding what it's given, enough for readSession. */
function memoryStorage(items: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(items))
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  }
}

const NOW = Date.UTC(2026, 11, 9, 12)

function stored(exp: number | undefined) {
  const session = {
    sso_data: ssoData({ client: 7, widget: 'pk_test', ...(exp === undefined ? {} : { exp }) }),
    signature: 'abc',
    client: { id: 7, name: 'Helen Carter' },
  } as unknown as SsoSession
  return memoryStorage({ [storageKey('pk_test')]: JSON.stringify(session) })
}

afterEach(() => vi.useRealTimers())

describe('ssoExpiry', () => {
  it("reads the payload's exp", () => {
    expect(ssoExpiry(ssoData({ exp: 1765281600 }))).toBe(1765281600)
  })

  it('reads URL-safe characters and missing padding', () => {
    // "?>~" in the payload encodes to "+" and "/" in base64, which URL-safe base64 sends as "-" and "_".
    const data = ssoData({ exp: 1765281600, name: '?>?>~~~' })
    expect(data).toMatch(/[-_]/)
    expect(ssoExpiry(data)).toBe(1765281600)
    expect(ssoExpiry(data.replace(/=+$/, ''))).toBe(1765281600)
  })

  it("is null for a payload that isn't one", () => {
    expect(ssoExpiry('not base64 json')).toBeNull()
    expect(ssoExpiry(ssoData({ client: 7 }))).toBeNull()
    expect(ssoExpiry(ssoData({ exp: '1765281600' }))).toBeNull()
  })
})

describe('readSession', () => {
  it('keeps a sign-in that has not run out', () => {
    vi.useFakeTimers({ now: NOW })
    const storage = stored(NOW / 1000 + 3600)
    expect(readSession('pk_test', storage)?.client).toEqual({ id: 7, name: 'Helen Carter' })
  })

  it('drops a sign-in that has run out', () => {
    vi.useFakeTimers({ now: NOW })
    const storage = stored(NOW / 1000 - 1)
    expect(readSession('pk_test', storage)).toBeNull()
    expect(storage.getItem(storageKey('pk_test'))).toBeNull()
  })

  it('drops a sign-in without an expiry', () => {
    const storage = stored(undefined)
    expect(readSession('pk_test', storage)).toBeNull()
    expect(storage.length).toBe(0)
  })

  it("keeps each widget's sign-in apart", () => {
    vi.useFakeTimers({ now: NOW })
    expect(readSession('pk_other', stored(NOW / 1000 + 3600))).toBeNull()
  })

  it('is null for a stored value that is not JSON', () => {
    expect(readSession('pk_test', memoryStorage({ [storageKey('pk_test')]: '{' }))).toBeNull()
  })
})
