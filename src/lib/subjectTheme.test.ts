import { describe, expect, it } from 'vitest'
import { subjectColor } from './subjectTheme.ts'

describe('subjectColor', () => {
  it('gives the known subjects their own colour', () => {
    expect(subjectColor('statik')).toBe('#1458c2')
    expect(subjectColor('chemie')).toBe('#1f7a43')
  })

  it('gives a new subject a stable colour from the palette', () => {
    const color = subjectColor('thermodynamik')
    expect(color).toMatch(/^#[0-9a-f]{6}$/)
    expect(subjectColor('thermodynamik')).toBe(color)
  })
})
