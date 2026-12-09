/**
 * TutorCruncher's widget editor preview (`preview.html`). The editor frames this
 * page and posts it the unsaved settings on every change:
 *
 *   {type: 'tc-widget-preview', version: 1, kind, name, key, config, labels, branch, screen}
 *
 * The widget is drawn from those settings and example data (`api/example.ts`):
 * it never calls the API and never sends anything. `screen` opens the part of the
 * widget the editor's current step is about. The page asks for the settings with
 * `tc-widget-preview-ready` in case it loads after the editor first sent them.
 *
 * Messages are accepted only from the parent frame on a TutorCruncher origin.
 * The host must also send `frame-ancestors` naming only TutorCruncher's origins,
 * so no other site can frame this page.
 */
import { useEffect } from 'react'
import { render } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'

import './styles/socket.css'
import type { BranchOptions, WidgetConfig, WidgetKind, WidgetOptions } from './api/types'
import type { ResolvedConfig } from './config/types'
import { buildConfig } from './config/buildConfig'
import { Root, newQueryClient, type NavRef } from './Root'
import { exampleApi, EXAMPLE_PROFILE_ID, type PreviewLabels } from './api/example'

const PREVIEW_MESSAGE = 'tc-widget-preview'
const READY_MESSAGE = 'tc-widget-preview-ready'

interface PreviewMessage {
  type: typeof PREVIEW_MESSAGE
  version: number
  kind: WidgetKind
  name: string
  key: string | null
  config: WidgetConfig
  labels: PreviewLabels
  branch: BranchOptions
  /** The screen the editor's step is about, or null for the widget as a visitor first sees it. */
  screen: 'profile' | 'contact' | 'request' | null
}

// Origins besides TutorCruncher's own an editor may run on, e.g. a staging server.
const EXTRA_ORIGINS = [
  ...(import.meta.env.VITE_PREVIEW_PARENT_ORIGINS ?? '').split(','),
  ...(import.meta.env.DEV ? ['http://localhost:8000', 'http://127.0.0.1:8000'] : []),
]
  .map((o: string) => o.trim().replace(/\/$/, ''))
  .filter(Boolean)

/** TutorCruncher's own origins (app., secure. and any other subdomain, over https), and those configured. */
export function isEditorOrigin(origin: string): boolean {
  if (EXTRA_ORIGINS.includes(origin)) return true
  try {
    const { protocol, hostname, port } = new URL(origin)
    return protocol === 'https:' && !port && (hostname === 'tutorcruncher.com' || hostname.endsWith('.tutorcruncher.com'))
  } catch {
    return false
  }
}

/** The path that opens a screen the editor asks for. */
function screenPath(screen: PreviewMessage['screen']): string {
  if (screen === 'profile') return `${EXAMPLE_PROFILE_ID}`
  if (screen === 'contact') return `${EXAMPLE_PROFILE_ID}/contact`
  if (screen === 'request') return 'request'
  return ''
}

/**
 * Draws the example data again when the settings change. An effect, placed after
 * the widget, so it runs once the widget's queries have the new settings' API.
 */
function RefreshOnChange({ config }: { config: ResolvedConfig }) {
  const queryClient = useQueryClient()
  useEffect(() => {
    void queryClient.invalidateQueries()
  }, [config, queryClient])
  return null
}

const el = document.getElementById('preview')!
const queryClient = newQueryClient()
const navRef: NavRef = { current: null }
// Undefined until the first message, so its screen always opens.
let shownScreen: PreviewMessage['screen'] | undefined
let drawing = Promise.resolve()

async function draw(msg: PreviewMessage) {
  const options: WidgetOptions = {
    kind: msg.kind,
    name: msg.name,
    config: msg.config ?? {},
    // The preview runs no company code and signs nobody in.
    branch: { ...msg.branch, gtm_container_id: null, auth_url: null },
    guest_booking: null,
    payment: null,
    custom: null,
    captcha_url: null,
  }
  const { config, error } = await buildConfig(
    msg.key || 'pk_preview',
    // In memory, so the preview never changes this page's address.
    { element: el, router_mode: 'memory' },
    async () => options,
    { preview: true },
  )
  const labels = msg.labels ?? {}
  el.classList.add('tcs-root')
  render(
    <Root
      config={config}
      error={error}
      navRef={navRef}
      queryClient={queryClient}
      makeApi={(c) => exampleApi(c, labels)}
    >
      <RefreshOnChange config={config} />
    </Root>,
    el,
  )
  if (msg.screen !== shownScreen) {
    shownScreen = msg.screen
    openScreen(screenPath(msg.screen))
  }
}

/** Navigate once the router is mounted: on the first message it may not be yet. */
function openScreen(path: string, tries = 20) {
  if (navRef.current) navRef.current(path)
  else if (tries > 0) setTimeout(() => openScreen(path, tries - 1), 25)
}

window.addEventListener('message', (event: MessageEvent) => {
  const data = event.data as Partial<PreviewMessage> | null
  if (event.source !== window.parent || !isEditorOrigin(event.origin)) return
  if (data?.type !== PREVIEW_MESSAGE || data.version !== 1) return
  // One at a time, so a quick run of edits draws in the order they were made.
  drawing = drawing.then(() => draw(data as PreviewMessage)).catch((e) => console.error('preview', e))
})

// Ask for the settings, in case the editor sent them before this page was listening.
if (window.parent !== window) {
  // Chrome and Safari name the framing page's origin; elsewhere the referrer does, unless TutorCruncher withholds it.
  const parentOrigin =
    window.location.ancestorOrigins?.[0] ?? (document.referrer ? new URL(document.referrer).origin : null)
  if (parentOrigin && isEditorOrigin(parentOrigin)) window.parent.postMessage({ type: READY_MESSAGE }, parentOrigin)
} else {
  el.innerHTML = '<p class="waiting">This page shows the widget editor’s preview inside TutorCruncher.</p>'
}
