import { describe, expect, it } from 'vitest'
import { contractorPath, cx, parseContractorPath, slugify } from './utils'

describe('slugify', () => {
  it('makes a name readable in a link', () => {
    expect(slugify('Jane  Smith-Jones')).toBe('jane-smith-jones')
    expect(slugify(" Zoë O'Brien ")).toBe('zo-obrien')
  })
})

describe('tutor links', () => {
  it('reads back the link the widget builds', () => {
    const path = contractorPath({ id: 123, name: 'Jane S' })
    expect(path).toBe('123-jane-s')
    expect(parseContractorPath(path)).toEqual({ id: 123, contact: false })
  })

  it('opens the contact form', () => {
    expect(parseContractorPath('123-jane-s/contact')).toEqual({ id: 123, contact: true })
  })

  it('needs only the id', () => {
    expect(parseContractorPath('123')).toEqual({ id: 123, contact: false })
    expect(parseContractorPath('123/contact')).toEqual({ id: 123, contact: true })
  })

  it.each(['', 'request', 'jane-s', '123-jane-s/reviews', '123-jane-s/contact/extra', '12a'])(
    "opens no tutor for '%s'",
    (path) => {
      expect(parseContractorPath(path)).toBeNull()
    },
  )
})

describe('cx', () => {
  it('joins the classes that are set', () => {
    expect(cx('a', false, null, undefined, 'b')).toBe('a b')
  })
})
