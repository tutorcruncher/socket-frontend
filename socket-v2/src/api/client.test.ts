import { describe, expect, it } from 'vitest'
import { buildUrl, errorMessage } from './client'

const config = { api_root: 'https://app.tutorcruncher.com/widgets', public_key: 'pk_test' }

describe('buildUrl', () => {
  it("ends every path in a slash, as Django's routes do", () => {
    expect(buildUrl(config, 'contractors')).toBe('https://app.tutorcruncher.com/widgets/pk_test/contractors/')
    expect(buildUrl(config, '/contractors/12/')).toBe('https://app.tutorcruncher.com/widgets/pk_test/contractors/12/')
  })

  it('repeats a list argument and leaves out empty ones', () => {
    const url = buildUrl(config, 'appointments', { service: [3, 4], delivery: 'online', page: null, location: '' })
    expect(url).toBe('https://app.tutorcruncher.com/widgets/pk_test/appointments/?service=3&service=4&delivery=online')
  })

  it('adds no query string when every argument is empty', () => {
    expect(buildUrl(config, 'contractors', { page: undefined })).toBe(
      'https://app.tutorcruncher.com/widgets/pk_test/contractors/',
    )
  })
})

describe('errorMessage', () => {
  it("shows TutorCruncher's detail", () => {
    expect(errorMessage({ body: { detail: 'This lesson is full.' } }, 'fallback')).toBe('This lesson is full.')
  })

  it("shows a form's first field error", () => {
    expect(errorMessage({ body: { client_email: ['Enter a valid email address.'] } }, 'fallback')).toBe(
      'Enter a valid email address.',
    )
  })

  it('falls back without a body', () => {
    expect(errorMessage(new Error('Failed to fetch'), 'Something went wrong')).toBe('Something went wrong')
    expect(errorMessage(null, 'Something went wrong')).toBe('Something went wrong')
  })
})
