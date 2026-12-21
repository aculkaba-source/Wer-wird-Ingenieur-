import type { ReactNode } from 'react'
import { subjectColor } from '../lib/subjectTheme.ts'

/** Full-screen backdrop of a round: dark, with a glow in the colour of the subject at the top. */
export function SessionShell({ subjectId, children }: { subjectId: string; children: ReactNode }) {
  const color = subjectColor(subjectId)
  return (
    <div
      className="min-h-dvh"
      style={{ background: `radial-gradient(120% 55% at 50% -8%, ${color}73 0%, transparent 70%), #0a0a0c` }}
    >
      {children}
    </div>
  )
}
