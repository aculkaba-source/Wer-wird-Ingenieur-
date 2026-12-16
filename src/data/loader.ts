import type { Question, Subject } from '../lib/schema.ts'
import { parseQuestionFile, parseSubjects, questionFilePath, type Issue } from '../lib/validate.ts'

export type FileStatus = 'ok' | 'missing' | 'invalid'

export interface SubjectData {
  subject: Subject
  questions: Question[]
  /** chapter names in the order they first appear in the file */
  chapters: string[]
  issues: Issue[]
  fileStatus: FileStatus
}

export interface AppData {
  subjects: SubjectData[]
  /** problems with subjects.json itself */
  globalIssues: Issue[]
}

export const dataUrl = (path: string) => `${import.meta.env.BASE_URL}data/${path}`

/** Thrown when subjects.json cannot be loaded at all. */
export class DataLoadError extends Error {}

type FetchResult = { kind: 'ok'; json: unknown } | { kind: 'missing' } | { kind: 'invalid'; message: string }

async function fetchJson(path: string): Promise<FetchResult> {
  let res: Response
  try {
    // no-cache: always ask the server whether the file changed (new questions after a deploy)
    res = await fetch(dataUrl(path), { cache: 'no-cache' })
  } catch {
    return { kind: 'invalid', message: 'Die Datei konnte nicht geladen werden (keine Verbindung?).' }
  }
  // a missing file is either a 404 or the SPA fallback (index.html)
  const type = res.headers.get('content-type') ?? ''
  if (!res.ok || type.includes('text/html')) return { kind: 'missing' }
  const text = await res.text()
  try {
    return { kind: 'ok', json: JSON.parse(text) }
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e)
    return { kind: 'invalid', message: `Die Datei ist kein gültiges JSON: ${detail}` }
  }
}

export async function loadAppData(): Promise<AppData> {
  const subjectsFile = await fetchJson('subjects.json')
  if (subjectsFile.kind === 'missing') throw new DataLoadError('Die Datei public/data/subjects.json fehlt.')
  if (subjectsFile.kind === 'invalid') throw new DataLoadError(`subjects.json: ${subjectsFile.message}`)

  const { subjects, issues: globalIssues } = parseSubjects(subjectsFile.json)
  const files = await Promise.all(subjects.map((s) => fetchJson(questionFilePath(s.id))))

  // parse sequentially so duplicate IDs across subjects are detected
  const knownIds = new Map<string, string>()
  const data = subjects.map((subject, i): SubjectData => {
    const file = files[i]
    const path = questionFilePath(subject.id)
    if (file.kind === 'missing') {
      return {
        subject,
        questions: [],
        chapters: [],
        fileStatus: 'missing',
        issues: [{ severity: 'warning', file: path, message: 'Noch keine Fragendatei vorhanden.' }],
      }
    }
    if (file.kind === 'invalid') {
      return {
        subject,
        questions: [],
        chapters: [],
        fileStatus: 'invalid',
        issues: [{ severity: 'error', file: path, message: file.message }],
      }
    }
    const parsed = parseQuestionFile(file.json, subject.id, knownIds)
    return {
      subject,
      questions: parsed.questions,
      chapters: [...new Set(parsed.questions.map((q) => q.chapter))],
      fileStatus: parsed.version === null ? 'invalid' : 'ok',
      issues: parsed.issues,
    }
  })

  return { subjects: data, globalIssues }
}

/**
 * Loads all data files once more through the service worker, so they are cached for offline use
 * right after the app was installed (the very first start loads them before the worker exists).
 */
export async function warmDataCache(): Promise<void> {
  const sw = navigator.serviceWorker
  if (!sw) return
  if (!sw.controller) {
    // the new worker takes control of the page right after its installation (clientsClaim)
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer)
        resolve()
      }
      const timer = setTimeout(done, 5000)
      sw.addEventListener('controllerchange', done, { once: true })
    })
    if (!sw.controller) return
  }
  const subjects = await fetchJson('subjects.json')
  if (subjects.kind !== 'ok' || !Array.isArray(subjects.json)) return
  const ids = subjects.json
    .map((s: unknown) => (s && typeof s === 'object' && 'id' in s ? (s as { id: unknown }).id : null))
    .filter((id): id is string => typeof id === 'string')
  await Promise.all(ids.map((id) => fetchJson(questionFilePath(id))))
}
