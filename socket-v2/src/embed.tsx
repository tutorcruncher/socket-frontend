import { render } from 'react-dom'

import './styles/socket.css'
import type { SocketInstance, UserConfig } from './config/types'
import { buildConfig } from './config/buildConfig'
import { getWidgetOptions } from './api/options'
import { Root, type NavRef } from './Root'
import { installErrorReporter } from './lib/errorReporter'
import { loadGtm } from './lib/analytics'

installErrorReporter()

/** Mount a widget into `el`, drawn from TutorCruncher's GET options. */
export async function mountWidget(
  el: Element,
  publicKey: string,
  userConfig: UserConfig = {},
): Promise<SocketInstance> {
  const { config, error } = await buildConfig(publicKey, { ...userConfig, element: el }, getWidgetOptions)
  el.classList.add('tcs-root')
  if (!error) loadGtm(config.branch.gtm_container_id)

  const navRef: NavRef = { current: null }
  // preact/compat exposes the legacy render(vnode, container) API (not createRoot).
  render(<Root config={config} error={error} navRef={navRef} />, el)
  return { goto: (path: string) => navRef.current?.(path), config }
}

/**
 * Programmatic embed: `tcWidgets.mount(public_key, {element, ...})`, also `window.socket(...)` as Socket v1 named it.
 * The snippet TutorCruncher gives companies needs none of this: see `mountAll`.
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
    tcWidgets?: { mount: typeof socket; mountAll: typeof mountAll }
  }
}

window.socket = socket
window.tcWidgets = { mount: socket, mountAll }

// The snippet's script is `async`, so the page may or may not have parsed yet.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => mountAll())
} else {
  mountAll()
}
// Site builders (Wix, Squarespace) and single-page sites add the div after load.
new MutationObserver(() => mountAll()).observe(document.documentElement, { childList: true, subtree: true })
