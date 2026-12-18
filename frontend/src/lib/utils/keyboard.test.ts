import { describe, it, expect } from 'vitest'
import { isImeComposing } from './keyboard'

describe('isImeComposing', () => {
  it('is true while an IME reports a composition', () => {
    const e = new KeyboardEvent('keydown', { key: 'Enter', isComposing: true })
    expect(isImeComposing(e)).toBe(true)
  })

  it('is true for keyCode 229 (Safari confirming Enter)', () => {
    const e = new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229 })
    expect(isImeComposing(e)).toBe(true)
  })

  it('is false for a plain Enter', () => {
    const e = new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13 })
    expect(isImeComposing(e)).toBe(false)
  })
})
