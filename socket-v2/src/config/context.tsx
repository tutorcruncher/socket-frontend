import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { ResolvedConfig } from './types'
import { createApi, type Api } from '@/api/client'

interface SocketContextValue {
  config: ResolvedConfig
  api: Api
  /** Prefix a relative path with the configured url base (for routing/links). */
  url: (path?: string) => string
}

const SocketContext = createContext<SocketContextValue | null>(null)

export function SocketProvider({
  config,
  makeApi = createApi,
  children,
}: {
  config: ResolvedConfig
  /** Replaces the network, as the editor's preview does with example data. */
  makeApi?: (config: ResolvedConfig) => Api
  children: ReactNode
}) {
  const value = useMemo<SocketContextValue>(() => {
    const api = makeApi(config)
    // hash and memory routing both resolve against a '/' base.
    const url = (path?: string) => '/' + (path || '')
    return { config, api, url }
  }, [config, makeApi])

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
}

export function useSocket(): SocketContextValue {
  const ctx = useContext(SocketContext)
  if (!ctx) throw new Error('useSocket must be used within a SocketProvider')
  return ctx
}

export const useConfig = () => useSocket().config
export const useApi = () => useSocket().api
export const useUrl = () => useSocket().url
