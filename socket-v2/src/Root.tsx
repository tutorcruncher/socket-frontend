import { StrictMode, useEffect, useState, type MutableRefObject, type ReactNode } from 'react'
import { HashRouter, MemoryRouter, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import type { ResolvedConfig } from './config/types'
import type { Api } from './api/client'
import { SocketProvider } from './config/context'
import { App } from './components/App'
import { ErrorView } from './components/shared/ErrorView'

export type NavRef = MutableRefObject<((path: string) => void) | null>

/** Captures react-router's navigate so the mounted widget can expose goto(). */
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

export const newQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 } },
  })

/**
 * A widget: its router, query cache and config. `makeApi` replaces the network,
 * as the editor's preview page does with example data; `queryClient` is passed
 * when the caller re-renders with new settings and needs to refresh the cache.
 */
export function Root({
  config,
  error,
  navRef,
  makeApi,
  queryClient,
  initialPath = '',
  children,
}: {
  config: ResolvedConfig
  error: string | null
  navRef: NavRef
  makeApi?: (config: ResolvedConfig) => Api
  queryClient?: QueryClient
  /** Where an in-memory router starts, as the editor's preview opens a screen: a hash router reads the page's URL. */
  initialPath?: string
  /** Rendered after the widget, inside its providers. */
  children?: ReactNode
}) {
  // One cache for the widget's life, not one per render.
  const [ownClient] = useState(newQueryClient)
  // `memory` keeps routing entirely in memory (no URL change); `hash` is refresh-safe on any host.
  const router =
    config.router_mode === 'memory'
      ? { Router: MemoryRouter, props: { initialEntries: ['/' + initialPath] } }
      : { Router: HashRouter, props: {} }
  return (
    <StrictMode>
      <QueryClientProvider client={queryClient ?? ownClient}>
        <router.Router {...router.props}>
          <NavBridge navRef={navRef} />
          <SocketProvider config={config} makeApi={makeApi}>
            {error ? <ErrorView>{error}</ErrorView> : <App />}
            {children}
          </SocketProvider>
        </router.Router>
      </QueryClientProvider>
    </StrictMode>
  )
}
