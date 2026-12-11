/**
 * Analytics on the company's own website. The widget editor's Widget settings take
 * a Google Tag Manager container id; when set, the widget loads that container (once
 * per page, and only if the page hasn't already) and pushes its events to the
 * `dataLayer`, where the company's tags pick them up.
 */

declare global {
  interface Window {
    dataLayer?: unknown[]
  }
}

// TutorCruncher validates the id the same way; this keeps a bad one out of a script URL.
const GTM_ID = /^GTM-[A-Z0-9]+$/

export function loadGtm(containerId: string | null | undefined): void {
  if (!containerId || !GTM_ID.test(containerId)) return
  if (document.querySelector(`script[src*="googletagmanager.com/gtm.js?id=${containerId}"]`)) return
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtm.js?id=${containerId}`
  document.head.appendChild(script)
}

/** A widget event, as `tc_widget_<name>`, for the company's tags. Data stays out: it can hold a visitor's details. */
export function pushEvent(name: string, kind: string): void {
  window.dataLayer?.push({ event: `tc_widget_${name}`, tc_widget_kind: kind })
}
