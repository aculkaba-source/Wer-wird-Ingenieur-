import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { DifficultyChart } from '../components/DifficultyChart.tsx'
import { Alert, Check, ChevronLeft, Refresh } from '../components/icons.tsx'
import { useAppData } from '../data/useAppData.ts'
import { dataUrl, type SubjectData } from '../data/loader.ts'
import { pluralize } from '../lib/format.ts'
import { difficultyDistribution, questionFilePath, type Issue } from '../lib/validate.ts'

/** Lists skipped questions and other problems in the question files instead of crashing. */
export function QuestionCheckPage() {
  const { data, reload } = useAppData()
  const brokenImages = useBrokenImages(data.subjects)

  const all = [...data.globalIssues, ...data.subjects.flatMap((s) => s.issues), ...brokenImages]
  const errorCount = all.filter((i) => i.severity === 'error').length
  const warningCount = all.length - errorCount
  const questionCount = data.subjects.reduce((n, s) => n + s.questions.length, 0)

  return (
    <main className="safe-page mx-auto max-w-4xl">
      <Link to="/" className="link-back">
        <ChevronLeft size={18} /> Startseite
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Fragen-Check</h1>
        <button type="button" className="btn-secondary" onClick={reload}>
          <Refresh size={18} /> Neu laden
        </button>
      </div>
      <p className="mt-2 text-slate-600 dark:text-slate-300">
        Hier siehst du, ob die Fragendateien in Ordnung sind. <strong>Fehler</strong>: Die Frage wird im Spiel
        übersprungen, bis du sie korrigierst. <strong>Hinweise</strong>: Die Frage funktioniert, sollte aber verbessert
        werden. Am PC prüft <code className="font-mono text-sm">npm run validate-questions</code> dasselbe.
      </p>

      <section className="card mt-6 grid grid-cols-3 gap-4 text-center" aria-label="Zusammenfassung">
        <Stat label="Fragen geladen" value={questionCount} />
        <Stat label="Fehler" value={errorCount} tone={errorCount > 0 ? 'error' : 'ok'} />
        <Stat label="Hinweise" value={warningCount} tone={warningCount > 0 ? 'warning' : 'ok'} />
      </section>

      {data.globalIssues.length > 0 && (
        <section className="card mt-4">
          <h2 className="font-bold">subjects.json</h2>
          <IssueList issues={data.globalIssues} />
        </section>
      )}

      <div className="mt-4 grid gap-4">
        {data.subjects.map((s) => (
          <SubjectReport
            key={s.subject.id}
            data={s}
            extraIssues={brokenImages.filter((i) => i.file === questionFilePath(s.subject.id))}
          />
        ))}
      </div>
    </main>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'ok' | 'warning' | 'error' }) {
  const color =
    tone === 'error'
      ? 'text-red-600 dark:text-red-400'
      : tone === 'warning'
        ? 'text-amber-600 dark:text-amber-400'
        : tone === 'ok'
          ? 'text-emerald-600 dark:text-emerald-400'
          : ''
  return (
    <div>
      <p className={`text-3xl font-bold tabular-nums ${color}`}>{value}</p>
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  )
}

function SubjectReport({ data: s, extraIssues }: { data: SubjectData; extraIssues: Issue[] }) {
  const issues = [...s.issues, ...extraIssues]
  const errors = issues.filter((i) => i.severity === 'error').length
  const status =
    s.fileStatus === 'missing'
      ? { text: 'Keine Datei', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' }
      : errors === 0 && s.questions.length === 0
        ? { text: 'Noch leer', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' }
        : errors > 0
          ? {
              text: pluralize(errors, 'Fehler', 'Fehler'),
              cls: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-200',
            }
          : { text: 'In Ordnung', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200' }

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{s.subject.name}</h2>
          <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
            public/data/{questionFilePath(s.subject.id)}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${status.cls}`}>{status.text}</span>
      </div>
      {s.questions.length > 0 && (
        <div className="mt-4 grid items-center gap-4 sm:grid-cols-[1fr_16rem]">
          <p className="text-slate-600 dark:text-slate-300">
            {pluralize(s.questions.length, 'gültige Frage', 'gültige Fragen')} in{' '}
            {pluralize(s.chapters.length, 'Kapitel', 'Kapiteln')}: {s.questions.filter((q) => q.type === 'mc').length}{' '}
            Multiple Choice, {s.questions.filter((q) => q.type === 'numeric').length} Rechenaufgaben.
          </p>
          <DifficultyChart counts={difficultyDistribution(s.questions)} />
        </div>
      )}
      <IssueList issues={issues} />
    </section>
  )
}

function IssueList({ issues }: { issues: Issue[] }) {
  if (issues.length === 0) {
    return (
      <p className="mt-3 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
        <Check size={16} /> Keine Probleme gefunden.
      </p>
    )
  }
  const sorted = [...issues].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1))
  return (
    <ul className="mt-3 space-y-2">
      {sorted.map((issue, i) => (
        <li
          key={i}
          className={`flex gap-2 rounded-xl px-3 py-2 text-sm ${
            issue.severity === 'error'
              ? 'bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-200'
              : 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-100'
          }`}
        >
          <Alert size={16} className="mt-0.5 shrink-0" />
          <span>
            <span className="font-semibold">{issue.severity === 'error' ? 'Fehler' : 'Hinweis'}</span>
            {issue.position !== undefined ? (
              <span>
                {' '}
                · Frage {issue.position}
                {issue.questionId ? ` (${issue.questionId})` : ''}
              </span>
            ) : issue.questionId ? (
              <span> · Frage {issue.questionId}</span>
            ) : null}
            : {issue.message}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Tries to load every referenced image and reports the ones that fail. */
function useBrokenImages(subjects: SubjectData[]): Issue[] {
  const [broken, setBroken] = useState<Issue[]>([])
  useEffect(() => {
    let cancelled = false
    const checks = subjects.flatMap((s) =>
      s.questions
        .filter((q) => q.image !== null)
        .map(
          (q) =>
            new Promise<Issue | null>((resolve) => {
              const img = new Image()
              img.onload = () => resolve(null)
              img.onerror = () =>
                resolve({
                  severity: 'error',
                  file: questionFilePath(s.subject.id),
                  questionId: q.id,
                  message: `Bild nicht gefunden: public/data/images/${q.image}`,
                })
              img.src = dataUrl(`images/${q.image}`)
            }),
        ),
    )
    Promise.all(checks).then((results) => {
      if (!cancelled) setBroken(results.filter((r): r is Issue => r !== null))
    })
    return () => {
      cancelled = true
    }
  }, [subjects])
  return broken
}
