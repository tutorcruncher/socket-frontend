import type { WidgetOptions } from './types'

/** Messages TutorCruncher sends with a refusal, which a host page's developer needs to see. */
const REFUSALS: Record<number, string> = {
  403: "This website isn't allowed to load this widget. Add it to the allowed websites in TutorCruncher (Settings, Integrations, Widgets, Widget settings).",
  404: 'No widget was found for this key. Check the snippet, and that the widget is active in TutorCruncher.',
}

/** GET options: what the widget is and how to draw it, the first call every widget makes. */
export async function getWidgetOptions(publicKey: string, apiRoot: string): Promise<WidgetOptions> {
  const url = `${apiRoot}/${publicKey}/options/`
  const res = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit' })
  if (res.status !== 200) {
    const body = await res.text().catch(() => '')
    console.error(`TutorCruncher widget: GET ${url} answered ${res.status}: ${body.substring(0, 300)}`)
    throw new Error(REFUSALS[res.status] ?? `The widget could not load (${res.status}).`)
  }
  return (await res.json()) as WidgetOptions
}
