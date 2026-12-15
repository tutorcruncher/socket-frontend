import type { ResolvedConfig, RouterMode, SocketMode, UserConfig } from './types'
import type { WidgetKind, WidgetOptions } from '@/api/types'
import { ROUTER_MODES, STRINGS } from './strings'
import {
  browserTimezone,
  currencySymbol,
  format_dt,
  format_duration,
  format_money,
  get_text,
  setDisplayTimezone,
  type FormatContext,
} from '@/lib/formatting'
import { mockPaymentConfig } from '@/api/mock'

const env = import.meta.env

/**
 * TutorCruncher's widget API. Widget calls go to the main domain, never a company's
 * custom one. A build for another environment sets `VITE_WIDGETS_API_ROOT`, and an
 * embed can override it with `api_root` (or `data-api-root` on its element).
 */
export const DEFAULT_API_ROOT =
  env.VITE_WIDGETS_API_ROOT || 'https://app.tutorcruncher.com/widgets'

export interface BuildConfigResult {
  config: ResolvedConfig
  error: string | null
}

/** What a widget of this kind draws. An enquiry kind's `display` puts it in a pop-up. */
export function modeFor(kind: WidgetKind, display?: string): SocketMode {
  switch (kind) {
    case 'contractors':
      return 'tutors'
    case 'services':
      return 'appointments'
    case 'enquiry':
      return display === 'modal' ? 'enquiry-modal' : 'enquiry'
    case 'subject_enquiry':
      return display === 'modal' ? 'subject-enquiry-modal' : 'subject-enquiry'
    case 'packages':
      return 'packages'
  }
}

/** Modes that never navigate keep routing in memory, adding nothing to the host URL. */
const IN_MEMORY: SocketMode[] = ['enquiry', 'subject-enquiry', 'subject-enquiry-modal', 'packages']

/**
 * Resolve a widget's GET options and the host page's config into the config the
 * app runs on. `loadOptions` is injected so the editor's preview page can supply
 * options from its message instead of the API.
 */
export async function buildConfig(
  publicKey: string,
  user: UserConfig | undefined,
  loadOptions: (publicKey: string, apiRoot: string) => Promise<WidgetOptions>,
  { preview = false } = {},
): Promise<BuildConfigResult> {
  const u: UserConfig = user ?? {}
  let error: string | null = null
  const apiRoot = (u.api_root || DEFAULT_API_ROOT).replace(/\/$/, '')

  let options: WidgetOptions | null = null
  try {
    options = await loadOptions(publicKey, apiRoot)
  } catch (e) {
    error = e instanceof Error ? e.message : String(e)
  }
  const widget = options?.config ?? {}
  const branch = options?.branch ?? {
    currency: 'GBP',
    timezone: browserTimezone,
    distance_units: 'miles' as const,
    name_display: 'first_name',
    gtm_container_id: null,
    terms_url: null,
    auth_url: null,
  }
  const kind: WidgetKind = options?.kind ?? 'enquiry'
  const mode = modeFor(kind, widget.display)

  // `hash` is refresh-safe on any host and lets a tutor's profile be linked to;
  // `memory` touches the URL not at all. A legacy `history` is read as `hash`.
  let routerMode: RouterMode = IN_MEMORY.includes(mode) ? 'memory' : 'hash'
  const requested = u.router_mode as string | undefined
  if (requested && requested !== 'history') {
    if (ROUTER_MODES.includes(requested as RouterMode)) routerMode = requested as RouterMode
    else console.warn(`TutorCruncher widget: unknown router_mode "${requested}", using "${routerMode}"`)
  }

  const timezone = u.timezone || browserTimezone
  setDisplayTimezone(timezone)

  const config: ResolvedConfig = {
    public_key: publicKey,
    element: u.element ?? '#socket',
    kind,
    mode,
    router_mode: routerMode,
    api_root: apiRoot,
    modal_container: u.modal_container,
    name: options?.name ?? '',
    widget,
    branch,
    display_mode: widget.layout ?? (kind === 'services' ? 'list' : 'grid'),
    pagination: Math.min(u.pagination ?? 100, 100),
    show_stars: widget.show_stars ?? true,
    show_hours: widget.show_hours ?? true,
    show_labels: widget.show_labels ?? true,
    show_location_search: widget.show_location_search ?? true,
    show_category_filter: widget.show_category_filter ?? true,
    show_contact: widget.show_contact ?? true,
    show_requests: widget.show_requests ?? true,
    thank_you: widget.thank_you?.trim() || null,
    terms_link: branch.terms_url ?? undefined,
    timezone,
    currency: { code: branch.currency, symbol: currencySymbol(branch.currency) },
    distance_units: branch.distance_units === 'km' ? 'km' : 'miles',
    auth_url: branch.auth_url ?? undefined,
    guest_booking: kind === 'services' && options?.guest_booking === true,
    captcha_url: options?.captcha_url ?? undefined,
    // Lessons are invoiced as usual until TutorCruncher's payment stage; only
    // packages, still on the mock, take a card.
    payment: options?.payment ?? (kind === 'packages' ? mockPaymentConfig() : undefined),
    preview,
    messages: { ...STRINGS, ...(u.messages ?? {}) },
    event_callback: u.event_callback ?? (() => null),
    random_id: Math.random().toString(36).substring(2, 10),
    // placeholders, bound below
    format_dt: format_dt as ResolvedConfig['format_dt'],
    format_duration: format_duration as ResolvedConfig['format_duration'],
    format_money: format_money as ResolvedConfig['format_money'],
    get_text: get_text as ResolvedConfig['get_text'],
  }

  // Bind format helpers to the config so they can read currency/timezone/messages.
  const ctx: FormatContext = config
  config.format_dt = (u.format_dt ?? format_dt).bind(ctx)
  config.format_duration = (u.format_duration ?? format_duration).bind(ctx)
  config.format_money = (u.format_money ?? format_money).bind(ctx)
  config.get_text = (u.get_text ?? get_text).bind(ctx)

  return { config, error }
}
