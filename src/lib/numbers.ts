/**
 * Parses a number typed by the user. Accepts comma or dot as decimal separator,
 * spaces as digit groups, a unicode minus and scientific notation ("1,5e3").
 * Returns null if the input is not a single number (e.g. "1.000,5").
 */
export function parseNumberInput(input: string): number | null {
  const s = input
    .trim()
    .replace(/[\s  ']/g, '')
    .replace(/[−–]/g, '-')
    .replace(',', '.')
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Absolute tolerance used when the solution is exactly 0. */
export const ZERO_SOLUTION_TOLERANCE = 0.001

/** Correct if |input − solution| ≤ tolerance · |solution| (absolute 0.001 if solution is 0). */
export function isNumericCorrect(input: number, solution: number, tolerance: number): boolean {
  const allowed = solution === 0 ? ZERO_SOLUTION_TOLERANCE : tolerance * Math.abs(solution)
  // small epsilon against floating point noise such as 5.05 - 5 = 0.04999…
  return Math.abs(input - solution) <= allowed + 1e-9 * Math.max(1, Math.abs(solution))
}

const plainFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 4 })
const smallFormat = new Intl.NumberFormat('de-DE', { maximumSignificantDigits: 4 })

/** German number format: 1234.5 → "1.234,5", 0.000123 → "0,000123". */
export function formatNumber(n: number): string {
  if (n !== 0 && Math.abs(n) < 0.01) return smallFormat.format(n)
  return plainFormat.format(n)
}

const euroFormat = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

/** 1000000 → "1.000.000 €" */
export function formatEuro(n: number): string {
  return euroFormat.format(n)
}
