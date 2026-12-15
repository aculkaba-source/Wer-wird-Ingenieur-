import { Fragment, useMemo } from 'react'
import { renderMath, splitMath } from '../lib/math.ts'

interface MathTextProps {
  text: string
  className?: string
}

/** Text with KaTeX formulas: `$…$` inline, `$$…$$` as a separate line. Line breaks are kept. */
export function MathText({ text, className }: MathTextProps) {
  const segments = useMemo(() => splitMath(text).segments, [text])
  return (
    <span className={`whitespace-pre-line ${className ?? ''}`}>
      {segments.map((seg, i) =>
        seg.kind === 'text' ? (
          <Fragment key={i}>{seg.value}</Fragment>
        ) : (
          <Formula key={i} tex={seg.value} display={seg.display} />
        ),
      )}
    </span>
  )
}

function Formula({ tex, display }: { tex: string; display: boolean }) {
  const r = renderMath(tex, display)
  if (r.error !== null) {
    return (
      <code className="rounded bg-red-100 px-1 text-red-700" title={r.error}>
        {tex}
      </code>
    )
  }
  return <span className={display ? 'math-display' : undefined} dangerouslySetInnerHTML={{ __html: r.html }} />
}
