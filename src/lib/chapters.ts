import type { Question } from './schema.ts'

/** Questions of the selected chapters; an empty selection means "all chapters". */
export function filterByChapters(questions: readonly Question[], chapters: readonly string[]): Question[] {
  if (chapters.length === 0) return [...questions]
  const set = new Set(chapters)
  return questions.filter((q) => set.has(q.chapter))
}

/** "?k=Mechanik&k=Werkstoffe" – empty string for "all chapters". */
export function chaptersToSearch(chapters: readonly string[]): string {
  if (chapters.length === 0) return ''
  const params = new URLSearchParams()
  for (const c of chapters) params.append('k', c)
  return `?${params.toString()}`
}

/** Reads the chapter selection from the URL, ignoring chapters that do not exist (any more). */
export function chaptersFromSearch(params: URLSearchParams, known: readonly string[]): string[] {
  const knownSet = new Set(known)
  const selected = params.getAll('k').filter((c) => knownSet.has(c))
  // selecting every chapter is the same as selecting none
  return selected.length === known.length ? [] : [...new Set(selected)]
}
