import { describe, expect, it } from 'vitest'
import { findMathProblems, renderMath, splitMath } from './math.ts'

describe('splitMath', () => {
  it('splits inline and display math', () => {
    const { segments, unclosed } = splitMath('Kraft $F = m a$ und $$E = mc^2$$ fertig')
    expect(unclosed).toBe(false)
    expect(segments).toEqual([
      { kind: 'text', value: 'Kraft ' },
      { kind: 'math', value: 'F = m a', display: false },
      { kind: 'text', value: ' und ' },
      { kind: 'math', value: 'E = mc^2', display: true },
      { kind: 'text', value: ' fertig' },
    ])
  })

  it('treats \\$ as a literal dollar sign', () => {
    expect(splitMath('Preis: 5 \\$').segments).toEqual([{ kind: 'text', value: 'Preis: 5 $' }])
  })

  it('handles adjacent inline formulas', () => {
    const { segments } = splitMath('$a$$b$')
    expect(segments).toEqual([
      { kind: 'math', value: 'a', display: false },
      { kind: 'math', value: 'b', display: false },
    ])
  })

  it('does not end a formula at an escaped dollar inside it', () => {
    const { segments } = splitMath('$x = \\$5$')
    expect(segments).toEqual([{ kind: 'math', value: 'x = \\$5', display: false }])
  })

  it('reports an unclosed dollar sign and keeps the text', () => {
    const { segments, unclosed } = splitMath('Kosten $5')
    expect(unclosed).toBe(true)
    expect(segments).toEqual([{ kind: 'text', value: 'Kosten $5' }])
  })
})

describe('renderMath / findMathProblems', () => {
  it('renders valid formulas', () => {
    const r = renderMath('\\frac{F}{2}', false)
    expect(r.error).toBeNull()
    expect(r.html).toContain('katex')
  })

  it('supports chemical formulas via mhchem', () => {
    expect(renderMath('\\ce{H2SO4 -> 2H+ + SO4^2-}', false).error).toBeNull()
  })

  it('reports broken formulas', () => {
    expect(findMathProblems('Gut: $a^2$')).toEqual([])
    const problems = findMathProblems('Kaputt: $\\frac{1}{$ und $a')
    expect(problems.length).toBeGreaterThan(0)
    expect(findMathProblems('$\\unbekannt{x}$')[0]).toContain('lässt sich nicht setzen')
    expect(findMathProblems('nur $ eins')[0]).toContain('nicht geschlossen')
  })
})
