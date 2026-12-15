import type {
  BranchOptions,
  PaymentConfig,
  WidgetConfig,
  WidgetKind,
  WidgetOptions,
} from '@/api/types'

/**
 * What a widget draws. TutorCruncher decides it from the widget's `kind` (and an
 * enquiry's `display`): see `modeFor` in buildConfig.
 */
export type SocketMode =
  | 'tutors'
  | 'enquiry'
  | 'enquiry-modal'
  | 'subject-enquiry'
  | 'subject-enquiry-modal'
  | 'appointments'
  | 'packages'
export type RouterMode = 'hash' | 'memory'
/** Visual variant. `classic` is the TutorCruncher look; the others adapt to the host page. */

/** A translatable string: either a literal, or a function of replacement values. */
export type Message = string | ((replacements: Record<string, unknown>) => string)
export type Messages = Record<string, Message>

/** Format helpers, bound to the resolved config so they can read currency/timezone. */
export interface FormatHelpers {
  format_dt: (ts: string, fmt: DateFormat) => string
  format_duration: (ts1: string, ts2: string) => string
  format_money: (amount: number | string) => string
  get_text: (name: string, replacements?: Record<string, unknown>) => string
}

export type DateFormat =
  | 'full'
  | 'month'
  | 'month_year'
  | 'month_day'
  | 'day'
  | 'weekday'
  | 'time'

export interface Currency {
  symbol: string
  code?: string
}

/**
 * What a host page may pass to `window.socket(public_key, config)`. All optional:
 * TutorCruncher's widget editor decides everything a widget shows, so these only
 * place and dress it. A snippet (`<div data-tc-widget="pk_...">`) passes none.
 */
export interface UserConfig {
  element?: string | Element
  router_mode?: RouterMode
  /** TutorCruncher's widget API, e.g. `https://app.tutorcruncher.com/widgets`. */
  api_root?: string | null
  /** Tutors per page on the tutor list (TutorCruncher caps it at 100). */
  pagination?: number
  /** Where modals portal to. Defaults to a container at the end of <body>. */
  modal_container?: string
  /** Display timezone; defaults to the visitor's. */
  timezone?: string
  messages?: Messages
  event_callback?: (name: string, data: unknown) => void
  format_dt?: FormatHelpers['format_dt']
  format_duration?: FormatHelpers['format_duration']
  format_money?: FormatHelpers['format_money']
  get_text?: FormatHelpers['get_text']
}

/** Fully-resolved config used internally throughout the app. */
export interface ResolvedConfig extends FormatHelpers {
  public_key: string
  element: string | Element
  kind: WidgetKind
  mode: SocketMode
  router_mode: RouterMode
  api_root: string
  modal_container?: string
  /** The widget's name in TutorCruncher, which it can show as its heading. */
  name: string
  /** The widget's config from GET options, as its editor saved it. */
  widget: WidgetConfig
  branch: BranchOptions

  /** Opening view of the tutor list or lessons; the visitor can switch it. */
  display_mode: 'grid' | 'list'
  pagination: number
  show_stars: boolean
  show_hours: boolean
  show_labels: boolean
  show_location_search: boolean
  show_category_filter: boolean
  /** The Contact button on a tutor (contractors) and "request another time" (services). */
  show_contact: boolean
  show_requests: boolean
  /** The message shown once an enquiry is sent, when the editor set one. */
  thank_you: string | null

  /** The terms a visitor agrees to with an enquiry; unset when the branch has none. */
  terms_link?: string
  /** The display timezone: the visitor's, unless the host page set one. */
  timezone: string
  currency: Currency
  distance_units: 'miles' | 'km'
  /** A services widget's sign-in pop-up. */
  auth_url?: string
  /** A services widget lets a visitor book without signing in, becoming a new client. */
  guest_booking: boolean
  captcha_url?: string
  /** Arrives with TutorCruncher's payment stage; packages use the mock's meanwhile. */
  payment?: PaymentConfig
  /** True on TutorCruncher's editor preview page, which may read but never send. */
  preview: boolean

  messages: Messages
  event_callback: (name: string, data: unknown) => void
  /** A stable random id for this widget instance (used for DOM/aria ids). */
  random_id: string
}

/** What GET options returns, re-exported for the config layer. */
export type CompanyOptions = WidgetOptions

/** The handle returned from window.socket(...) for external use. */
export interface SocketInstance {
  goto: (path: string) => void
  config: ResolvedConfig
}
