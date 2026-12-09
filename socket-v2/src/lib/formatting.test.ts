import { describe, expect, it, vi } from 'vitest'
import { STRINGS } from '@/config/strings'
import { format_dt, format_duration, format_money, get_text, parseTs, type FormatContext } from './formatting'

const ctx: FormatContext = { messages: STRINGS, currency: { code: 'GBP', symbol: '£' }, timezone: 'Europe/London' }

describe('parseTs', () => {
  it("reads TutorCruncher's UTC timestamps", () => {
    expect(parseTs('2026-12-10T09:00:00Z').getTime()).toBe(Date.UTC(2026, 11, 10, 9))
  })

  it('reads a timestamp without a zone as UTC', () => {
    expect(parseTs('2026-12-10T09:00:00').getTime()).toBe(Date.UTC(2026, 11, 10, 9))
  })

  it('keeps an explicit offset', () => {
    expect(parseTs('2026-12-10T09:00:00+01:00').getTime()).toBe(Date.UTC(2026, 11, 10, 8))
  })

  it('reads a date alone as midnight UTC', () => {
    expect(parseTs('2026-12-10').getTime()).toBe(Date.UTC(2026, 11, 10))
  })
})

describe('format_money', () => {
  const money = format_money.bind(ctx)

  it("leaves off pence when there aren't any", () => {
    expect(money('45.00')).toBe('£45')
  })

  it('shows pence and groups thousands', () => {
    expect(money(1234.5)).toBe('£1,234.50')
    expect(money('0.5')).toBe('£0.50')
  })

  it('has no symbol without a currency', () => {
    expect(format_money.call({ messages: STRINGS }, 12)).toBe('12')
  })
})

describe('format_duration', () => {
  const duration = format_duration.bind(ctx)
  const start = '2026-12-10T09:00:00Z'
  const endAfter = (minutes: number) => new Date(Date.UTC(2026, 11, 10, 9, minutes)).toISOString()

  it.each([
    [45, '45 mins'],
    [60, '1 hour'],
    [90, '1 hour 30 mins'],
    [120, '2 hours'],
    [150, '2 hours 30 mins'],
  ])('%i minutes is "%s"', (minutes, expected) => {
    expect(duration(endAfter(minutes), start)).toBe(expected)
  })
})

describe('format_dt', () => {
  it('shows the day in the given timezone', () => {
    // 02:00 UTC on the 10th is still the 9th in New York.
    const dt = format_dt.bind({ ...ctx, timezone: 'America/New_York' })
    expect(dt('2026-12-10T02:00:00Z', 'day')).toBe('9')
  })
})

describe('get_text', () => {
  const text = get_text.bind(ctx)

  it('fills in replacements', () => {
    expect(text('diff_hours_minutes', { hours: 2, minutes: 15 })).toBe('2 hours 15 mins')
  })

  it('falls back to the name of a missing string', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(text('not_a_string')).toBe('not_a_string')
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})
