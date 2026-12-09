import type { ResolvedConfig } from '@/config/types'
import { mockPost } from './mock'

export interface RequestOptions {
  args?: Record<string, unknown>
  sendData?: unknown
  expectedStatuses?: number[]
  headers?: Record<string, string>
  signal?: AbortSignal
}

/**
 * A refused or failed request. `body` is TutorCruncher's error body when it sent
 * JSON: `{detail}`, or `{field: [messages]}` for a form.
 */
export interface ApiError {
  msg: string
  url: string
  status: number
  body?: Record<string, unknown> | null
}

export interface ApiResult<T> {
  status: number
  data: T
}

/** The first message in an error body, for a banner: `detail`, else the first field's. */
export function errorMessage(err: unknown, fallback: string): string {
  const body = (err as ApiError | null)?.body
  if (body) {
    if (typeof body.detail === 'string') return body.detail
    for (const value of Object.values(body)) {
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
    }
  }
  return fallback
}

/**
 * `/widgets/<public_key>/<path>/`. Django's routes end in a slash, and a GET
 * without one is a redirect the browser's CORS check then refuses.
 */
export function buildUrl(config: Pick<ResolvedConfig, 'api_root' | 'public_key'>, path: string, args?: Record<string, unknown>): string {
  const trimmed = path.replace(/^\/|\/$/g, '')
  let url = `${config.api_root}/${config.public_key}/${trimmed}/`
  if (args) {
    const params = new URLSearchParams()
    for (const [name, value] of Object.entries(args)) {
      if (Array.isArray(value)) {
        value.forEach((v) => params.append(name, String(v)))
      } else if (value !== null && value !== undefined && value !== '') {
        params.append(name, String(value))
      }
    }
    const qs = params.toString()
    if (qs) url += `?${qs}`
  }
  return url
}

/**
 * The single HTTP entry point for the widget. Throws an {@link ApiError} on an
 * unexpected status or a network failure.
 */
export async function request<T>(
  config: ResolvedConfig,
  method: string,
  path: string,
  opts: RequestOptions = {},
): Promise<ApiResult<T>> {
  const expected = opts.expectedStatuses ?? [200]
  const url = buildUrl(config, path, opts.args)

  let res: Response
  try {
    res = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(opts.sendData !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...opts.headers,
      },
      body: opts.sendData !== undefined ? JSON.stringify(opts.sendData) : undefined,
      signal: opts.signal,
      // The visitor's TutorCruncher session is never sent: a signed-in client is
      // named by the X-Widget-SSO header alone.
      credentials: 'omit',
    })
  } catch (e) {
    // An aborted request (React Query cancelling on unmount) is not an error.
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    const err: ApiError = { msg: `Network error requesting ${url}: ${e}`, url, status: 0 }
    console.error('request error', err)
    throw err
  }

  if (!expected.includes(res.status)) {
    const text = await res.text().catch(() => '')
    let body: Record<string, unknown> | null = null
    try {
      const parsed = JSON.parse(text)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed
    } catch {
      /* not JSON */
    }
    const err: ApiError = {
      msg: `wrong response code ${res.status}, Response: ${text.substring(0, 500)}`,
      url,
      status: res.status,
      body,
    }
    // A form refused or a sign-in that ran out is the flow's to handle, not a fault.
    if (res.status >= 500 || res.status === 0) console.error('request error', err)
    throw err
  }

  const data = (await res.json()) as T
  return { status: res.status, data }
}

/** Convenience helpers bound to a resolved config. */
export function createApi(config: ResolvedConfig) {
  return {
    get: <T>(path: string, args?: Record<string, unknown>, opts: RequestOptions = {}) =>
      request<T>(config, 'GET', path, { ...opts, args }),
    post: <T>(path: string, sendData?: unknown, opts: RequestOptions = {}) => {
      // Endpoints TutorCruncher doesn't serve yet (packages) run on the mock layer.
      const mocked = mockPost<T>(path, sendData)
      if (mocked) return mocked
      if (config.preview) {
        // TutorCruncher refuses anything the editor's preview sends: nothing there is saved.
        const err: ApiError = { msg: 'The preview does not send anything.', url: path, status: 403 }
        return Promise.reject(err)
      }
      return request<T>(config, 'POST', path, {
        ...opts,
        sendData,
        expectedStatuses: opts.expectedStatuses ?? [201],
      })
    },
  }
}

export type Api = ReturnType<typeof createApi>
