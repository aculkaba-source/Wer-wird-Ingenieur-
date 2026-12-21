import { ALL_SUBJECTS_ID } from './millionaire.ts'

/** Tile colours of the subjects in the Apple-TV look; white text stays readable on all of them. */
const SUBJECT_COLORS: Record<string, string> = {
  statik: '#1458c2',
  chemie: '#1f7a43',
  werkstofftechnik: '#a04a12',
  konstruktion: '#5534b0',
  bwl: '#0e6b6b',
  mathe: '#3a3a42',
  [ALL_SUBJECTS_ID]: '#0b1233',
}

/** Colours for subjects added later (only subjects.json and a question file, no code change). */
const FALLBACK_COLORS = ['#1458c2', '#1f7a43', '#a04a12', '#5534b0', '#0e6b6b', '#8a2f5b', '#2f5d8a']

/** The colour of a subject: fixed for the known subjects, otherwise picked from the palette by the id. */
export function subjectColor(subjectId: string): string {
  const known = SUBJECT_COLORS[subjectId]
  if (known) return known
  let hash = 0
  for (const char of subjectId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return FALLBACK_COLORS[hash % FALLBACK_COLORS.length]
}
