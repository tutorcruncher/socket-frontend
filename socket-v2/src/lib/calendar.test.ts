import { afterEach, describe, expect, it } from 'vitest'
import { addMonths, buildMonthGrid, dayKey, monthKey } from './calendar'
import { browserTimezone, setDisplayTimezone } from './formatting'

afterEach(() => setDisplayTimezone(browserTimezone))

describe('dayKey', () => {
  it("files a lesson under its day in the display timezone, not UTC's", () => {
    // 00:30 UTC on the 10th is 19:30 on the 9th in New York.
    setDisplayTimezone('America/New_York')
    expect(dayKey('2026-12-10T00:30:00Z')).toBe('2026-12-09')
    setDisplayTimezone('Europe/London')
    expect(dayKey('2026-12-10T00:30:00Z')).toBe('2026-12-10')
  })

  it('reads a timestamp without a zone as UTC', () => {
    setDisplayTimezone('America/New_York')
    expect(dayKey('2026-12-10T00:30:00')).toBe('2026-12-09')
  })

  it('crosses into the next day east of UTC', () => {
    // 23:30 UTC on the 9th is 10:30 on the 10th in Sydney.
    setDisplayTimezone('Australia/Sydney')
    expect(dayKey('2026-12-09T23:30:00Z')).toBe('2026-12-10')
  })
})

describe('monthKey', () => {
  it('is the day without its day of the month', () => {
    expect(monthKey('2026-12-09')).toBe('2026-12')
  })
})

describe('buildMonthGrid', () => {
  const days = (month: string) => buildMonthGrid(month).map((c) => c.day)

  it('starts on Monday, with blanks before the 1st', () => {
    // 1 Dec 2026 is a Tuesday.
    const grid = days('2026-12')
    expect(grid[0]).toBeNull()
    expect(grid[1]).toBe('2026-12-01')
  })

  it('pads the last week and holds every day once', () => {
    // 1 Feb 2026 is a Sunday: six blanks, then 28 days, then one more to finish the week.
    const grid = days('2026-02')
    expect(grid.length % 7).toBe(0)
    expect(grid.slice(0, 6)).toEqual([null, null, null, null, null, null])
    expect(grid[6]).toBe('2026-02-01')
    expect(grid.filter(Boolean)).toHaveLength(28)
  })

  it('has 29 days in a leap February', () => {
    expect(days('2028-02').filter(Boolean)).toHaveLength(29)
  })

  it('needs no blanks for a month that starts on Monday', () => {
    // 1 Jun 2026 is a Monday and June has 30 days: five weeks.
    const grid = days('2026-06')
    expect(grid[0]).toBe('2026-06-01')
    expect(grid).toHaveLength(35)
  })
})

describe('addMonths', () => {
  it.each([
    ['2026-12', 1, '2027-01'],
    ['2026-01', -1, '2025-12'],
    ['2026-03', -14, '2025-01'],
    ['2026-08', 0, '2026-08'],
  ])('%s %+d is %s', (month, n, expected) => {
    expect(addMonths(month, n)).toBe(expected)
  })
})
