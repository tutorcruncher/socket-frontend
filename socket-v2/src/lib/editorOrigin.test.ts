import { describe, expect, it } from 'vitest'
import { isEditorOrigin } from './editorOrigin'

describe('isEditorOrigin', () => {
  it.each(['https://app.tutorcruncher.com', 'https://secure.tutorcruncher.com', 'https://tutorcruncher.com'])(
    'trusts %s',
    (origin) => {
      expect(isEditorOrigin(origin, [])).toBe(true)
    },
  )

  it.each([
    ['plain http', 'http://app.tutorcruncher.com'],
    ['another port', 'https://app.tutorcruncher.com:8443'],
    ['a look-alike domain', 'https://eviltutorcruncher.com'],
    ['tutorcruncher.com inside another domain', 'https://app.tutorcruncher.com.example.com'],
    ['an agency website', 'https://www.example.com'],
    ['a sandboxed frame', 'null'],
    ['nothing', ''],
  ])("doesn't trust %s", (_, origin) => {
    expect(isEditorOrigin(origin, [])).toBe(false)
  })

  it('trusts an origin the build adds', () => {
    expect(isEditorOrigin('https://staging.example.com', ['https://staging.example.com'])).toBe(true)
    expect(isEditorOrigin('https://other.example.com', ['https://staging.example.com'])).toBe(false)
  })
})
