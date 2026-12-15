import katex from 'katex'
import 'katex/contrib/mhchem' // enables \ce{…} for chemical formulas

export type TextSegment = { kind: 'text'; value: string } | { kind: 'math'; value: string; display: boolean }

export interface SplitResult {
  segments: TextSegment[]
  /** true if a `$` or `$$` was opened but never closed */
  unclosed: boolean
}

/**
 * Splits a string into plain text and math segments.
 * `$$…$$` = display math, `$…$` = inline math, `\$` = literal dollar sign.
 */
export function splitMath(input: string): SplitResult {
  const segments: TextSegment[] = []
  let text = ''
  let unclosed = false
  let i = 0

  const pushText = () => {
    if (text) segments.push({ kind: 'text', value: text })
    text = ''
  }

  while (i < input.length) {
    const ch = input[i]
    if (ch === '\\' && input[i + 1] === '$') {
      text += '$'
      i += 2
      continue
    }
    if (ch === '$') {
      const display = input[i + 1] === '$'
      const delim = display ? '$$' : '$'
      const start = i + delim.length
      const end = findClosing(input, start, delim)
      if (end === -1) {
        // no closing delimiter: keep the rest as plain text
        unclosed = true
        text += input.slice(i)
        break
      }
      pushText()
      segments.push({ kind: 'math', value: input.slice(start, end).trim(), display })
      i = end + delim.length
      continue
    }
    text += ch
    i++
  }
  pushText()
  return { segments, unclosed }
}

function findClosing(input: string, from: number, delim: string): number {
  let i = from
  while (i < input.length) {
    if (input[i] === '\\') {
      i += 2 // skip escaped characters such as \$ or \\
      continue
    }
    if (input.startsWith(delim, i)) return i
    i++
  }
  return -1
}

export type RenderedMath = { html: string; error: null } | { html: null; error: string }

const cache = new Map<string, RenderedMath>()

/** Renders a formula with KaTeX. Results are cached; errors are returned instead of thrown. */
export function renderMath(tex: string, display: boolean): RenderedMath {
  const key = (display ? 'D:' : 'I:') + tex
  const hit = cache.get(key)
  if (hit) return hit
  let result: RenderedMath
  try {
    result = {
      html: katex.renderToString(tex, {
        displayMode: display,
        throwOnError: true,
        strict: 'ignore',
        output: 'htmlAndMathml',
      }),
      error: null,
    }
  } catch (e) {
    result = { html: null, error: e instanceof Error ? e.message.replace(/^KaTeX parse error: /, '') : String(e) }
  }
  cache.set(key, result)
  return result
}

/** Returns German error messages for all formula problems in a text (empty if fine). */
export function findMathProblems(input: string): string[] {
  const { segments, unclosed } = splitMath(input)
  const problems: string[] = []
  for (const seg of segments) {
    if (seg.kind !== 'math') continue
    const r = renderMath(seg.value, seg.display)
    if (r.error) problems.push(`Formel „${shorten(seg.value)}“ lässt sich nicht setzen: ${r.error}`)
  }
  if (unclosed) {
    problems.push('Ein $-Zeichen wird geöffnet, aber nicht geschlossen. Für ein echtes Dollarzeichen \\$ schreiben.')
  }
  return problems
}

function shorten(s: string, max = 40): string {
  return s.length > max ? s.slice(0, max - 1) + '…' : s
}
