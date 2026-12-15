import { z } from 'zod'
import de from 'zod/v4/locales/de.js'
import { findMathProblems } from './math.ts'
import {
  KNOWN_QUESTION_KEYS,
  questionFileSchema,
  questionSchema,
  subjectsFileSchema,
  type Question,
  type Subject,
} from './schema.ts'

z.config(de()) // German fallback for messages we did not customise

export type Severity = 'error' | 'warning'

export interface Issue {
  severity: Severity
  /** file relative to public/data, e.g. "questions/statik.json" */
  file: string
  questionId?: string
  /** position of the question in the file, 1-based */
  position?: number
  message: string
}

export interface ParsedQuestionFile {
  questions: Question[]
  issues: Issue[]
  version: number | null
}

export const questionFilePath = (subjectId: string) => `questions/${subjectId}.json`

/** Questions per difficulty level 1–5 (index 0 = level 1). */
export function difficultyDistribution(questions: readonly Question[]): number[] {
  const counts = [0, 0, 0, 0, 0]
  for (const q of questions) counts[q.difficulty - 1]++
  return counts
}

/**
 * Validates the content of one question file. Invalid questions are skipped and reported
 * as errors; usable questions with smaller problems are kept and reported as warnings.
 * `knownIds` (optional) collects IDs across files to detect duplicates between subjects.
 */
export function parseQuestionFile(raw: unknown, subjectId: string, knownIds?: Map<string, string>): ParsedQuestionFile {
  const file = questionFilePath(subjectId)
  const issues: Issue[] = []
  const envelope = questionFileSchema.safeParse(raw)
  if (!envelope.success) {
    for (const iss of envelope.error.issues) {
      issues.push({ severity: 'error', file, message: describeZodIssue(iss, raw) })
    }
    return { questions: [], issues, version: null }
  }

  const { subject, version, questions: rawQuestions } = envelope.data
  if (subject !== subjectId) {
    issues.push({
      severity: 'error',
      file,
      message: `„subject“ ist "${subject}", die Datei gehört aber zum Fach "${subjectId}". Bitte angleichen.`,
    })
  }

  const ids = knownIds ?? new Map<string, string>()
  const questions: Question[] = []
  const idPattern = new RegExp(`^${escapeRegExp(subjectId)}-\\d{3,}$`)

  rawQuestions.forEach((rawQ, idx) => {
    const position = idx + 1
    const rawId = isRecord(rawQ) && typeof rawQ.id === 'string' ? rawQ.id : undefined
    const at = { file, position, questionId: rawId }

    if (!isRecord(rawQ)) {
      issues.push({ ...at, severity: 'error', message: 'Die Frage ist kein Objekt { … }.' })
      return
    }

    const parsed = questionSchema.safeParse(rawQ)
    if (!parsed.success) {
      for (const iss of parsed.error.issues) {
        issues.push({ ...at, severity: 'error', message: describeZodIssue(iss, rawQ) })
      }
      return
    }
    const q = parsed.data
    const errors: string[] = []
    const warnings: string[] = []

    if (!idPattern.test(q.id)) {
      errors.push(
        `Die ID "${q.id}" passt nicht zum Muster "${subjectId}-001" (Fach-ID, Bindestrich, mindestens drei Ziffern).`,
      )
    }
    const owner = ids.get(q.id)
    if (owner !== undefined) {
      errors.push(
        owner === subjectId
          ? `Die ID "${q.id}" kommt in dieser Datei mehrfach vor. IDs müssen eindeutig sein – diese Frage wird übersprungen.`
          : `Die ID "${q.id}" gibt es schon im Fach "${owner}". IDs müssen eindeutig sein – diese Frage wird übersprungen.`,
      )
    }

    if (q.type === 'mc') {
      const normalized = q.answers.map((a) => a.trim().toLowerCase())
      if (new Set(normalized).size !== normalized.length) {
        errors.push('Zwei oder mehr Antworten sind gleich. Alle 4 Antworten müssen sich unterscheiden.')
      }
    }

    if (q.image !== null) {
      if (q.image.startsWith('/') || q.image.includes('..') || q.image.includes('\\')) {
        errors.push(`„image“ muss ein Pfad relativ zu public/data/images/ sein, z. B. "${subjectId}/skizze.png".`)
      } else if (!q.image.startsWith(`${subjectId}/`)) {
        warnings.push(
          `Bilder eines Fachs sollten im Ordner public/data/images/${subjectId}/ liegen („image“: "${subjectId}/…").`,
        )
      }
    }

    for (const field of mathFields(q)) {
      for (const problem of findMathProblems(field.value)) errors.push(`In „${field.name}“: ${problem}`)
    }

    const unknown = Object.keys(rawQ).filter((k) => !KNOWN_QUESTION_KEYS[q.type].includes(k))
    if (unknown.length > 0) {
      warnings.push(
        `Unbekannte${unknown.length > 1 ? ' Felder' : 's Feld'} ${unknown.map((k) => `„${k}“`).join(', ')} – wird ignoriert. Tippfehler?`,
      )
    }

    for (const message of warnings) issues.push({ ...at, questionId: q.id, severity: 'warning', message })
    if (errors.length > 0) {
      for (const message of errors) issues.push({ ...at, questionId: q.id, severity: 'error', message })
      return
    }
    ids.set(q.id, subjectId)
    questions.push(q)
  })

  issues.push(...distributionWarnings(file, questions))
  return { questions, issues, version }
}

export const MIN_PER_DIFFICULTY = 3
export const FULL_GAME_LENGTH = 15

function distributionWarnings(file: string, questions: Question[]): Issue[] {
  if (questions.length === 0) {
    return [{ severity: 'warning', file, message: 'Noch keine (gültigen) Fragen in dieser Datei.' }]
  }
  const issues: Issue[] = []
  const counts = difficultyDistribution(questions)
  const sparse = counts.map((n, i) => ({ level: i + 1, n })).filter(({ n }) => n < MIN_PER_DIFFICULTY)
  if (sparse.length > 0) {
    issues.push({
      severity: 'warning',
      file,
      message:
        `Wenige Fragen bei Schwierigkeit ${sparse.map(({ level, n }) => `${level} (${n})`).join(', ')}. ` +
        `Für den Millionär-Modus werden mindestens ${MIN_PER_DIFFICULTY} Fragen pro Schwierigkeitsgrad empfohlen; ` +
        'fehlende Grade werden durch den nächstgelegenen ersetzt.',
    })
  }
  if (questions.length < FULL_GAME_LENGTH) {
    issues.push({
      severity: 'warning',
      file,
      message: `Nur ${questions.length} ${questions.length === 1 ? 'Frage' : 'Fragen'} – für ein volles Millionär-Spiel braucht es ${FULL_GAME_LENGTH}. Das Spiel wird entsprechend kürzer.`,
    })
  }
  return issues
}

export interface ParsedSubjects {
  subjects: Subject[]
  issues: Issue[]
}

/** Validates subjects.json. Invalid entries are skipped. */
export function parseSubjects(raw: unknown): ParsedSubjects {
  const file = 'subjects.json'
  const issues: Issue[] = []
  if (!Array.isArray(raw)) {
    const r = subjectsFileSchema.safeParse(raw)
    const message = r.success ? 'Unbekannter Fehler.' : describeZodIssue(r.error.issues[0], raw)
    return { subjects: [], issues: [{ severity: 'error', file, message }] }
  }
  const subjects: Subject[] = []
  const seen = new Set<string>()
  raw.forEach((entry, idx) => {
    const parsed = subjectsFileSchema.element.safeParse(entry)
    const label = isRecord(entry) && typeof entry.id === 'string' ? `Fach "${entry.id}"` : `Eintrag ${idx + 1}`
    if (!parsed.success) {
      for (const iss of parsed.error.issues) {
        issues.push({ severity: 'error', file, message: `${label}: ${describeZodIssue(iss, entry)}` })
      }
      return
    }
    if (seen.has(parsed.data.id)) {
      issues.push({ severity: 'error', file, message: `${label} ist doppelt eingetragen.` })
      return
    }
    seen.add(parsed.data.id)
    subjects.push(parsed.data)
  })
  return { subjects, issues }
}

/** Turns a zod issue into a readable German sentence, e.g. "Pflichtfeld „hint“ fehlt." */
export function describeZodIssue(iss: z.core.$ZodIssue, raw: unknown): string {
  const field = formatPath(iss.path)
  const value = valueAt(raw, iss.path)
  if (field && value === undefined && (iss.code === 'invalid_type' || iss.code === 'invalid_union')) {
    return `Pflichtfeld „${field}“ fehlt.`
  }
  if (!field) return iss.message
  if (iss.message.includes(`„${field}“`) || iss.message.includes(`„${String(iss.path[0])}“`)) {
    return iss.path.length > 1 ? `${iss.message} (bei „${field}“)` : iss.message
  }
  return `„${field}“: ${iss.message}`
}

function formatPath(path: readonly PropertyKey[]): string {
  let out = ''
  for (const p of path) {
    if (typeof p === 'number') out += `[${p}]`
    else out += out ? `.${String(p)}` : String(p)
  }
  return out
}

function valueAt(raw: unknown, path: readonly PropertyKey[]): unknown {
  let cur: unknown = raw
  for (const p of path) {
    if (cur === null || typeof cur !== 'object') return undefined
    cur = (cur as Record<PropertyKey, unknown>)[p]
  }
  return cur
}

function mathFields(q: Question): { name: string; value: string }[] {
  const fields = [
    { name: 'question', value: q.question },
    { name: 'hint', value: q.hint },
    { name: 'explanation', value: q.explanation },
  ]
  if (q.type === 'mc') q.answers.forEach((a, i) => fields.push({ name: `answers[${i}]`, value: a }))
  if (q.type === 'numeric' && q.unit) fields.push({ name: 'unit', value: q.unit })
  return fields
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
