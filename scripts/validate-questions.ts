/**
 * npm run validate-questions
 *
 * Checks public/data/subjects.json and every question file: schema, duplicate IDs,
 * image paths, formulas and the distribution of difficulty levels.
 * Exit code 1 if there is at least one error (warnings alone are fine).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  difficultyDistribution,
  parseQuestionFile,
  parseSubjects,
  questionFilePath,
  type Issue,
} from '../src/lib/validate.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const dataDir = join(root, 'public', 'data')

const useColor = process.stdout.isTTY && !process.env.NO_COLOR
const paint = (code: string) => (s: string) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s)
const red = paint('31')
const yellow = paint('33')
const green = paint('32')
const bold = paint('1')
const dim = paint('2')

let errorCount = 0
let warningCount = 0

function report(issues: Issue[]) {
  for (const issue of issues) {
    const where =
      issue.position !== undefined
        ? `Frage ${issue.position}${issue.questionId ? ` (${issue.questionId})` : ''}: `
        : issue.questionId
          ? `Frage ${issue.questionId}: `
          : ''
    if (issue.severity === 'error') {
      errorCount++
      console.log(`  ${red('✖ Fehler')}   ${where}${issue.message}`)
    } else {
      warningCount++
      console.log(`  ${yellow('⚠ Hinweis')}  ${where}${issue.message}`)
    }
  }
}

type ReadResult = { ok: true; json: unknown } | { ok: false; message: string }

function readJson(path: string): ReadResult {
  const text = readFileSync(path, 'utf8')
  try {
    return { ok: true, json: JSON.parse(text) }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    const pos = /position (\d+)/.exec(message)
    if (pos) {
      const before = text.slice(0, Number(pos[1]))
      const line = before.split('\n').length
      const column = before.length - before.lastIndexOf('\n')
      return { ok: false, message: `Kein gültiges JSON (Zeile ${line}, Spalte ${column}): ${message}` }
    }
    return { ok: false, message: `Kein gültiges JSON: ${message}` }
  }
}

console.log(bold('\nFragen-Check – Wer wird Ingenieur?\n'))

const subjectsPath = join(dataDir, 'subjects.json')
if (!existsSync(subjectsPath)) {
  console.log(red(`✖ ${relative(root, subjectsPath)} fehlt.`))
  process.exit(1)
}
console.log(bold('subjects.json'))
const subjectsRaw = readJson(subjectsPath)
if (!subjectsRaw.ok) {
  console.log(`  ${red('✖ Fehler')}   ${subjectsRaw.message}`)
  process.exit(1)
}
const { subjects, issues: subjectIssues } = parseSubjects(subjectsRaw.json)
report(subjectIssues)
if (subjectIssues.length === 0) console.log(`  ${green('✔')} ${subjects.length} Fächer`)

const knownIds = new Map<string, string>()
let totalQuestions = 0

for (const subject of subjects) {
  const rel = questionFilePath(subject.id)
  const path = join(dataDir, rel)
  console.log(`\n${bold(subject.name)} ${dim(`public/data/${rel}`)}`)
  if (!existsSync(path)) {
    report([{ severity: 'warning', file: rel, message: 'Noch keine Fragendatei vorhanden.' }])
    continue
  }
  const raw = readJson(path)
  if (!raw.ok) {
    report([{ severity: 'error', file: rel, message: raw.message }])
    continue
  }
  const parsed = parseQuestionFile(raw.json, subject.id, knownIds)
  const imageIssues: Issue[] = parsed.questions
    .filter((q) => q.image !== null && !existsSync(join(dataDir, 'images', q.image)))
    .map((q) => ({
      severity: 'error',
      file: rel,
      questionId: q.id,
      message: `Bild nicht gefunden: public/data/images/${q.image}`,
    }))
  const issues = [...parsed.issues, ...imageIssues]
  report(issues)

  const n = parsed.questions.length
  totalQuestions += n
  if (n > 0) {
    const counts = difficultyDistribution(parsed.questions)
    const mc = parsed.questions.filter((q) => q.type === 'mc').length
    const chapters = new Set(parsed.questions.map((q) => q.chapter)).size
    console.log(
      `  ${issues.some((i) => i.severity === 'error') ? yellow('●') : green('✔')} ${n} ${n === 1 ? 'gültige Frage' : 'gültige Fragen'} ` +
        `(${mc} Multiple Choice, ${n - mc} Rechenaufgaben) in ${chapters} ${chapters === 1 ? 'Kapitel' : 'Kapiteln'}`,
    )
    console.log(`    Schwierigkeit  ${counts.map((c, i) => `${i + 1}: ${String(c).padStart(3)}`).join('   ')}`)
  }
}

// question files that no subject refers to
const questionsDir = join(dataDir, 'questions')
if (existsSync(questionsDir)) {
  const known = new Set(subjects.map((s) => `${s.id}.json`))
  const orphans = readdirSync(questionsDir).filter((f) => f.endsWith('.json') && !known.has(f))
  if (orphans.length > 0) {
    console.log(`\n${bold('Weitere Dateien')}`)
    report(
      orphans.map((f) => ({
        severity: 'warning' as const,
        file: `questions/${f}`,
        message: `questions/${f} gehört zu keinem Fach in subjects.json und wird von der App nicht geladen.`,
      })),
    )
  }
}

console.log(
  `\n${bold('Ergebnis:')} ${totalQuestions} gültige Fragen, ` +
    `${errorCount > 0 ? red(`${errorCount} Fehler`) : green('0 Fehler')}, ` +
    `${warningCount > 0 ? yellow(`${warningCount} Hinweise`) : '0 Hinweise'}\n`,
)
if (errorCount > 0) {
  console.log(
    'Fehlerhafte Fragen werden in der App übersprungen. Bitte korrigiere sie und starte die Prüfung erneut.\n',
  )
  process.exit(1)
}
