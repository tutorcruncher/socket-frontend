import { StrictMode, useEffect, type MutableRefObject } from 'react'
import { render } from 'react-dom'
import { HashRouter, MemoryRouter, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import './styles/socket.css'
import type { ResolvedConfig, SocketInstance, UserConfig } from './config/types'
import type { WidgetOptions } from './api/types'
import { buildConfig } from './config/buildConfig'
import { getWidgetOptions } from './api/options'
import { SocketProvider } from './config/context'
import { App } from './components/App'
import { ErrorView } from './components/shared/ErrorView'
import { installErrorReporter } from './lib/errorReporter'
import { loadGtm } from './lib/analytics'

installErrorReporter()

type NavRef = MutableRefObject<((path: string) => void) | null>

/** Captures react-router's navigate so the returned instance can expose goto(). */
function NavBridge({ navRef }: { navRef: NavRef }) {
  const navigate = useNavigate()
  useEffect(() => {
    navRef.current = (path: string) => navigate('/' + path)
    return () => {
      navRef.current = null
    }
  }, [navigate, navRef])
  return null
}

function Root({ config, error, navRef }: { config: ResolvedConfig; error: string | null; navRef: NavRef }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 } },
  })
  // `memory` keeps routing entirely in memory (no URL change); `hash` is refresh-safe on any host.
  const Router = config.router_mode === 'memory' ? MemoryRouter : HashRouter
  return (
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <Router>
          <NavBridge navRef={navRef} />
          <SocketProvider config={config}>{error ? <ErrorView>{error}</ErrorView> : <App />}</SocketProvider>
        </Router>
      </QueryClientProvider>
    </StrictMode>
  )
}

/**
 * Mount a widget into `el`. `loadOptions` defaults to TutorCruncher's GET options;
 * the editor's preview page passes the unsaved settings it is sent instead.
 */
export async function mountWidget(
  el: Element,
  publicKey: string,
  userConfig: UserConfig = {},
  { loadOptions = getWidgetOptions, preview = false }: { loadOptions?: (key: string, apiRoot: string) => Promise<WidgetOptions>; preview?: boolean } = {},
): Promise<SocketInstance> {
  const { config, error } = await buildConfig(publicKey, { ...userConfig, element: el }, loadOptions, { preview })
  el.classList.add('tcs-root')
  if (!preview && !error) loadGtm(config.branch.gtm_container_id)

  const navRef: NavRef = { current: null }
  // preact/compat exposes the legacy render(vnode, container) API (not createRoot).
  render(<Root config={config} error={error} navRef={navRef} />, el)
  return { goto: (path: string) => navRef.current?.(path), config }
}

/**
 * Programmatic embed: `window.socket(public_key, {element, ...})`. The
 * snippet TutorCruncher gives companies needs none of this: see `mountAll`.
 */
export async function socket(publicKey: string, userConfig: UserConfig = {}): Promise<SocketInstance | undefined> {
  const target = userConfig.element ?? '#socket'
  const el = typeof target === 'string' ? document.querySelector(target) : target
  if (!el) {
    console.error(`TutorCruncher widget: page element "${String(target)}" does not exist.`)
    return
  }
  return mountWidget(el, publicKey, userConfig)
}

const MOUNTED = 'data-tc-mounted'

/**
 * Mount every `<div data-tc-widget="pk_...">` on the page, the snippet TutorCruncher's
 * Install modal gives. Optional attribute: `data-api-root`.
 */
export function mountAll(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>(`[data-tc-widget]:not([${MOUNTED}])`).forEach((el) => {
    const key = el.dataset.tcWidget?.trim()
    if (!key) return
    el.setAttribute(MOUNTED, '')
    void mountWidget(el, key, {
      api_root: el.dataset.apiRoot || undefined,
    })
  })
}

declare global {
  interface Window {
    socket: typeof socket
    tcWidgets?: { mountAll: typeof mountAll }
  }
}

window.socket = socket
window.tcWidgets = { mountAll }

// The snippet's script is `async`, so the page may or may not have parsed yet.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => mountAll())
} else {
  mountAll()
}
// Site builders (Wix, Squarespace) and single-page sites add the div after load.
new MutationObserver(() => mountAll()).observe(document.documentElement, { childList: true, subtree: true })
