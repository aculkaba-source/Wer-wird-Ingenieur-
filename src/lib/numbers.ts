/**
 * Parses a number typed by the user. Accepts comma or dot as decimal separator,
 * spaces as digit groups, a unicode minus and scientific notation ("1,5e3").
 * Thousands separators are accepted where they are unambiguous: "1.234,5", "1,234.5" and
 * "1.234.567" (several groups of three). A single dot as in "2.718" stays a decimal point.
 * Returns null if the input is not a single number (e.g. "1,2,3").
 */
export function parseNumberInput(input: string): number | null {
  const compact = input
    .trim()
    .replace(/[\s  ']/g, '')
    .replace(/[−–]/g, '-')
  const [, sign, body] = /^([+-]?)(.*)$/.exec(compact) as RegExpExecArray
  let digits: string
  if (/^\d{1,3}(\.\d{3})+,\d*$/.test(body)) digits = body.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(,\d{3})+\.\d*$/.test(body)) digits = body.replace(/,/g, '')
  else if (/^\d{1,3}(\.\d{3}){2,}$/.test(body)) digits = body.replace(/\./g, '')
  else if (/^\d{1,3}(,\d{3}){2,}$/.test(body)) digits = body.replace(/,/g, '')
  else digits = body.replace(',', '.')
  const s = sign + digits
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/**
 * How a typed number with a dot was understood, in German format ("2.718" → "2,718"), so that a dot meant as a
 * thousands separator does not go unnoticed. Null if there is nothing to point out.
 */
export function numberInputEcho(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed.includes('.')) return null
  const value = parseNumberInput(trimmed)
  if (value === null) return null
  const shown = formatNumber(value)
  return shown === trimmed ? null : shown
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
