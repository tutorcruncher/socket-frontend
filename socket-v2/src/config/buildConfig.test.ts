import { describe, expect, it, vi } from 'vitest'
import type { BranchOptions, WidgetKind, WidgetOptions } from '@/api/types'
import { buildConfig, DEFAULT_API_ROOT, modeFor } from './buildConfig'

const branch: BranchOptions = {
  currency: 'GBP',
  timezone: 'Europe/London',
  distance_units: 'km',
  name_display: 'first_name',
  gtm_container_id: null,
  terms_url: 'https://app.tutorcruncher.com/terms/',
  auth_url: null,
}

function options(kind: WidgetKind, config: WidgetOptions['config'] = {}): WidgetOptions {
  return { kind, name: 'A widget', config, branch, guest_booking: null, payment: null, custom: null, captcha_url: null }
}

const load = (opts: WidgetOptions) => vi.fn(async () => opts)

describe('modeFor', () => {
  it.each([
    ['contractors', undefined, 'tutors'],
    ['services', undefined, 'appointments'],
    ['enquiry', undefined, 'enquiry'],
    ['enquiry', 'modal', 'enquiry-modal'],
    ['subject_enquiry', 'inline', 'subject-enquiry'],
    ['subject_enquiry', 'modal', 'subject-enquiry-modal'],
    ['packages', undefined, 'packages'],
  ] as const)('%s (%s) draws %s', (kind, display, mode) => {
    expect(modeFor(kind, display)).toBe(mode)
  })
})

describe('buildConfig', () => {
  it("asks for the widget's options from the API root, without a trailing slash", async () => {
    const loader = load(options('contractors'))
    const { config } = await buildConfig('pk_test', { api_root: 'https://example.com/widgets/' }, loader)
    expect(loader).toHaveBeenCalledWith('pk_test', 'https://example.com/widgets')
    expect(config.api_root).toBe('https://example.com/widgets')
  })

  it('uses the default API root when the page sets none', async () => {
    const { config } = await buildConfig('pk_test', undefined, load(options('contractors')))
    expect(config.api_root).toBe(DEFAULT_API_ROOT.replace(/\/$/, ''))
  })

  it("takes the widget's settings, with TutorCruncher's defaults for those it leaves out", async () => {
    const { config, error } = await buildConfig(
      'pk_test',
      {},
      load(options('contractors', { layout: 'list', show_stars: false })),
    )
    expect(error).toBeNull()
    expect(config.kind).toBe('contractors')
    expect(config.mode).toBe('tutors')
    expect(config.display_mode).toBe('list')
    expect(config.show_stars).toBe(false)
    expect(config.show_hours).toBe(true)
    expect(config.show_labels).toBe(true)
    expect(config.show_contact).toBe(true)
    expect(config.distance_units).toBe('km')
    expect(config.currency).toEqual({ code: 'GBP', symbol: '£' })
    expect(config.terms_link).toBe(branch.terms_url)
  })

  it('lists lessons by default and lays tutors out in a grid', async () => {
    expect((await buildConfig('pk', {}, load(options('services')))).config.display_mode).toBe('list')
    expect((await buildConfig('pk', {}, load(options('contractors')))).config.display_mode).toBe('grid')
  })

  it('routes in the URL hash where a visitor navigates, and in memory where they never do', async () => {
    expect((await buildConfig('pk', {}, load(options('contractors')))).config.router_mode).toBe('hash')
    expect((await buildConfig('pk', {}, load(options('enquiry')))).config.router_mode).toBe('memory')
  })

  it("reads a legacy router_mode 'history' as the default, and warns about an unknown one", async () => {
    const legacy = await buildConfig('pk', { router_mode: 'history' as never }, load(options('contractors')))
    expect(legacy.config.router_mode).toBe('hash')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const unknown = await buildConfig('pk', { router_mode: 'pushstate' as never }, load(options('contractors')))
    expect(unknown.config.router_mode).toBe('hash')
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('caps a page size at 100', async () => {
    expect((await buildConfig('pk', { pagination: 500 }, load(options('contractors')))).config.pagination).toBe(100)
  })

  it("lets the page change a string, keeping the rest", async () => {
    const { config } = await buildConfig('pk', { messages: { diff_1hour: 'an hour' } }, load(options('contractors')))
    expect(config.get_text('diff_1hour')).toBe('an hour')
    expect(config.get_text('diff_hours', { hours: 3 })).toBe('3 hours')
  })

  it('binds the formatters to the widget currency', async () => {
    const { config } = await buildConfig('pk', {}, load(options('services')))
    expect(config.format_money('45.00')).toBe('£45')
  })

  it("reports options that didn't load and still gives a config to draw the error with", async () => {
    const { config, error } = await buildConfig('pk', {}, async () => {
      throw new Error('Unknown widget')
    })
    expect(error).toBe('Unknown widget')
    expect(config.kind).toBe('enquiry')
    expect(config.currency.code).toBe('GBP')
  })

  it("lets a lessons widget take guests only when options say so, whatever the editor's tick", async () => {
    const ticked = { guest_booking: true }
    const on = await buildConfig('pk', {}, load({ ...options('services', ticked), guest_booking: true }))
    expect(on.config.guest_booking).toBe(true)
    // The branch's Client signup or Client login is off: options say false over the tick.
    const off = await buildConfig('pk', {}, load({ ...options('services', ticked), guest_booking: false }))
    expect(off.config.guest_booking).toBe(false)
    const other = await buildConfig('pk', {}, load({ ...options('enquiry'), guest_booking: true }))
    expect(other.config.guest_booking).toBe(false)
  })

  it('marks a preview', async () => {
    const { config } = await buildConfig('pk', {}, load(options('contractors')), { preview: true })
    expect(config.preview).toBe(true)
  })
})
