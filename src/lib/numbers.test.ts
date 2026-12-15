import { describe, expect, it } from 'vitest'
import { formatEuro, formatNumber, isNumericCorrect, parseNumberInput } from './numbers.ts'

describe('parseNumberInput', () => {
  it.each([
    ['5', 5],
    ['5,25', 5.25],
    ['5.25', 5.25],
    [' -3,5 ', -3.5],
    ['−3,5', -3.5],
    ['+2', 2],
    [',5', 0.5],
    ['1 000', 1000],
    ['1,5e3', 1500],
    ['2E-3', 0.002],
    ['10.', 10],
  ])('parses %j as %d', (input, expected) => {
    expect(parseNumberInput(input)).toBe(expected)
  })

  it.each(['', 'abc', '1.000,5', '1,2,3', '5 kN', '--1', 'e5', '.'])('rejects %j', (input) => {
    expect(parseNumberInput(input)).toBeNull()
  })
})

describe('isNumericCorrect', () => {
  it('accepts values within the relative tolerance', () => {
    expect(isNumericCorrect(5, 5, 0.01)).toBe(true)
    expect(isNumericCorrect(5.05, 5, 0.01)).toBe(true)
    expect(isNumericCorrect(4.95, 5, 0.01)).toBe(true)
    expect(isNumericCorrect(5.06, 5, 0.01)).toBe(false)
    expect(isNumericCorrect(4.9, 5, 0.01)).toBe(false)
  })

  it('works with negative solutions', () => {
    expect(isNumericCorrect(-273, -273.15, 0.01)).toBe(true)
    expect(isNumericCorrect(273.15, -273.15, 0.01)).toBe(false)
  })

  it('uses an absolute tolerance of 0.001 when the solution is 0', () => {
    expect(isNumericCorrect(0, 0, 0.01)).toBe(true)
    expect(isNumericCorrect(0.001, 0, 0.01)).toBe(true)
    expect(isNumericCorrect(-0.0009, 0, 0.01)).toBe(true)
    expect(isNumericCorrect(0.002, 0, 0.01)).toBe(false)
  })

  it('respects a custom tolerance', () => {
    expect(isNumericCorrect(298, 298.15, 0.001)).toBe(true)
    expect(isNumericCorrect(297, 298.15, 0.001)).toBe(false)
    expect(isNumericCorrect(105, 100, 0.05)).toBe(true)
  })
})

describe('formatting', () => {
  it('formats numbers the German way', () => {
    expect(formatNumber(1234.5)).toBe('1.234,5')
    expect(formatNumber(0.5)).toBe('0,5')
    expect(formatNumber(-273.15)).toBe('-273,15')
    expect(formatNumber(0.000123)).toBe('0,000123')
  })

  it('formats euros without cents', () => {
    expect(formatEuro(1_000_000).replace(/\s/g, ' ')).toBe('1.000.000 €')
    expect(formatEuro(500).replace(/\s/g, ' ')).toBe('500 €')
  })
})
