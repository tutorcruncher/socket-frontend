import type { Currency, DateFormat, Messages } from '@/config/types'

const intlOptions = Intl.DateTimeFormat().resolvedOptions()
const locale = intlOptions.locale || 'en-US'
export const browserTimezone = intlOptions.timeZone || 'UTC'

/**
 * The timezone lesson days are grouped in, set from the config when a widget mounts.
 * Every widget on a page shows the visitor's clock, so one value serves them all.
 */
let displayTimezone = browserTimezone
export const setDisplayTimezone = (tz: string) => {
  displayTimezone = tz
}
export const getDisplayTimezone = () => displayTimezone

/**
 * An API timestamp as a Date. TutorCruncher sends UTC with a trailing `Z`; one
 * without (the mock's, or a date alone) is read as UTC too.
 */
export function parseTs(ts: string): Date {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(ts) || ts.length <= 10 ? ts : `${ts}Z`)
}

/** "£" for GBP: the narrow symbol, so a tenant's own currency never reads "US$". */
export function currencySymbol(code: string): string {
  try {
    return (
      new Intl.NumberFormat(locale, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
        .formatToParts(0)
        .find((p) => p.type === 'currency')?.value ?? code
    )
  } catch {
    return code
  }
}

/** "Europe/London (BST)": the zone's name with what it is called right now. */
export function describeTimezone(timezone: string): string {
  try {
    const abbr = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, timeZoneName: 'short' })
      .formatToParts(new Date())
      .find((p) => p.type === 'timeZoneName')?.value
    return abbr ? `${timezone.replace(/_/g, ' ')} (${abbr})` : timezone
  } catch {
    return timezone
  }
}

const FORMAT_OPTIONS: Record<DateFormat, Intl.DateTimeFormatOptions> = {
  // Weekday included: for a lesson it is the first thing a parent checks.
  full: { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: 'numeric' },
  month: { month: 'short' },
  /** Month + year: for review dates, where a bare month is ambiguous. */
  month_year: { month: 'short', year: 'numeric' },
  /** Month + day, no time: compact enough for a grid card. */
  month_day: { month: 'short', day: 'numeric' },
  day: { day: 'numeric' },
  weekday: { weekday: 'short' },
  time: { hour: 'numeric', minute: 'numeric' },
}

/** Context object the format helpers are bound to. */
export interface FormatContext {
  messages: Messages
  currency?: Currency
  timezone?: string
}

export function get_text(
  this: FormatContext,
  name: string,
  replacements?: Record<string, unknown>,
): string {
  const s = this.messages[name]
  if (s === undefined) {
    console.warn(`no translation found for "${name}"`)
    return name
  }
  if (typeof s === 'function') {
    return s(replacements ?? {})
  }
  let out = s
  if (replacements) {
    for (const [k, v] of Object.entries(replacements)) {
      out = out.replace(`{${k}}`, String(v))
    }
  }
  return out
}

export function format_money(this: FormatContext, value: number | string): string {
  // Prices come as two-decimal strings ("45.00"), rounded as TutorCruncher's invoices round.
  const amount = typeof value === 'string' ? Number(value) : value
  const symbol = this.currency ? this.currency.symbol : ''
  // Grouped thousands (a year's package runs to four figures); pence only when present.
  const digits = amount % 1 === 0 ? 0 : 2
  return (
    symbol +
    amount.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })
  )
}

export function format_dt(this: FormatContext, ts: string, fmt: DateFormat): string {
  const d = parseTs(ts)
  const options = FORMAT_OPTIONS[fmt]
  if (!options) console.warn('unknown date format:', fmt)
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: this.timezone }).format(d)
}

export function format_duration(this: FormatContext, ts1: string, ts2: string): string {
  const d1 = parseTs(ts1)
  const d2 = parseTs(ts2)
  let minutes = Math.round((d1.getTime() - d2.getTime()) / 60000)
  const text = get_text.bind(this)
  if (minutes === 60) return text('diff_1hour')
  if (minutes < 60) return text('diff_minutes', { minutes })
  const hours = Math.floor(minutes / 60)
  minutes = minutes % 60
  if (hours === 1) return text('diff_1hour_minutes', { minutes })
  if (minutes === 0) return text('diff_hours', { hours })
  return text('diff_hours_minutes', { hours, minutes })
}
