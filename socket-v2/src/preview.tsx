/**
 * TutorCruncher's widget editor preview (`preview.html`). The editor frames this
 * page and posts it the unsaved settings on every change:
 *
 *   {type: 'tc-widget-preview', version: 1, kind, name, key, config, labels, branch, screen}
 *
 * The widget is drawn from those settings and example data (`api/example.ts`):
 * it never calls the API and never sends anything. `screen` opens the part of the
 * widget the editor's current step is about, starting the widget afresh there. The
 * page asks for the settings with `tc-widget-preview-ready` in case it loads after
 * the editor first sent them, and when a click or key press in the preview takes
 * the widget to another screen it tells the editor with
 * `{type: 'tc-widget-preview-screen', screen}`, so the editor shows the step about
 * that screen. A screen the settings change (requests switched off) isn't told.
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
import { isEditorOrigin } from './lib/editorOrigin'
import { PREVIEW_SCREEN_EVENT, type PreviewScreen } from './lib/previewScreen'

const PREVIEW_MESSAGE = 'tc-widget-preview'
const READY_MESSAGE = 'tc-widget-preview-ready'
const SCREEN_MESSAGE = 'tc-widget-preview-screen'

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
  screen: PreviewScreen
}

/** The path that opens a screen the editor asks for. */
function screenPath(screen: PreviewScreen): string {
  if (screen === 'profile') return `${EXAMPLE_PROFILE_ID}`
  if (screen === 'contact') return `${EXAMPLE_PROFILE_ID}/contact`
  if (screen === 'request') return 'request'
  if (screen === 'lessons') return 'lessons'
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
// The editor's page, the only one this page talks to: Chrome and Safari name it; elsewhere the referrer does, unless
// TutorCruncher withholds it.
const ancestor = window.location.ancestorOrigins?.[0] ?? (document.referrer ? new URL(document.referrer).origin : null)
const parentOrigin = window.parent !== window && ancestor && isEditorOrigin(ancestor) ? ancestor : null
// The screen the widget shows: undefined until the first message, so its screen always opens.
let shownScreen: PreviewScreen | undefined
// Whether the admin has clicked or typed in the preview since it last drew the editor's settings. Only then is a new
// screen theirs to tell the editor about: a screen the settings change (requests switched off) is not.
let visitorActed = false
// Bumped to start the widget afresh on a screen the editor asks for, from `startPath`.
let mount = 0
let startPath = ''
let drawing = Promise.resolve()

async function draw(msg: PreviewMessage) {
  visitorActed = false
  const options: WidgetOptions = {
    kind: msg.kind,
    name: msg.name,
    config: msg.config ?? {},
    // The preview runs no company code and signs nobody in.
    branch: { ...msg.branch, gtm_container_id: null, auth_url: null },
    // The editor's tick: it refuses to save it unless the branch takes guests.
    guest_booking: msg.kind === 'services' ? !!msg.config?.guest_booking : null,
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
  if (msg.screen !== shownScreen) {
    shownScreen = msg.screen
    mount += 1
    startPath = screenPath(msg.screen)
  }
  el.classList.add('tcs-root')
  render(
    <Root
      key={mount}
      initialPath={startPath}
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
}

for (const type of ['pointerdown', 'click', 'keydown']) {
  document.addEventListener(type, () => (visitorActed = true), true)
}

// A click in the preview took the widget to another screen: the editor shows the step about it. Remembered as shown,
// so the editor's next message, which names it, doesn't start the widget afresh. A screen the editor's settings
// changed is left unremembered, so the screen the editor asked for comes back when the setting does.
window.addEventListener(PREVIEW_SCREEN_EVENT, (event: Event) => {
  const screen = (event as CustomEvent<PreviewScreen>).detail
  if (!visitorActed || screen === shownScreen || shownScreen === undefined) return
  shownScreen = screen
  if (parentOrigin) window.parent.postMessage({ type: SCREEN_MESSAGE, screen }, parentOrigin)
})

window.addEventListener('message', (event: MessageEvent) => {
  const data = event.data as Partial<PreviewMessage> | null
  if (event.source !== window.parent || !isEditorOrigin(event.origin)) return
  if (data?.type !== PREVIEW_MESSAGE || data.version !== 1) return
  // One at a time, so a quick run of edits draws in the order they were made.
  drawing = drawing.then(() => draw(data as PreviewMessage)).catch((e) => console.error('preview', e))
})

// Ask for the settings, in case the editor sent them before this page was listening.
if (window.parent !== window) {
  if (parentOrigin) window.parent.postMessage({ type: READY_MESSAGE }, parentOrigin)
} else {
  el.innerHTML = '<p class="waiting">This page shows the widget editor’s preview inside TutorCruncher.</p>'
}
