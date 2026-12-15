import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Check, ChevronLeft, Clock, Exam } from '../../components/icons.tsx'
import { useSubject } from '../../data/useAppData.ts'
import { useSettings } from '../../data/useSettings.ts'
import { chaptersFromSearch, filterByChapters } from '../../lib/chapters.ts'
import { examDurationMs, examSizeOptions, selectExamQuestions } from '../../lib/exam.ts'
import { formatNumber } from '../../lib/numbers.ts'
import { pluralize } from '../../lib/format.ts'
import { NotFoundPage } from '../NotFoundPage.tsx'
import { examReducer, restoreExam, startExam, storageKey, type ExamState } from './examState.ts'
import { ExamSession } from './ExamSession.tsx'

const readStored = (subjectId: string): string | null => {
  try {
    return localStorage.getItem(storageKey(subjectId))
  } catch {
    return null
  }
}

export function ExamPage() {
  const { subjectId } = useParams()
  const subject = useSubject(subjectId)
  const settings = useSettings()
  const [searchParams] = useSearchParams()
  const search = searchParams.toString()
  const chapters = useMemo(
    () => (subject ? chaptersFromSearch(new URLSearchParams(search), subject.chapters) : []),
    [subject, search],
  )
  // an exam that was still running when the app was closed is continued (or graded if time is up)
  const [exam, setExam] = useState<ExamState | null>(() => {
    if (!subject) return null
    const restored = restoreExam(readStored(subject.subject.id), subject.questions)
    if (restored && Date.now() >= restored.deadline)
      return examReducer(restored, { type: 'finish', at: restored.deadline, timedOut: true })
    return restored
  })
  const [count, setCount] = useState<number | null>(null)
  const [attempt, setAttempt] = useState(0)

  const pool = useMemo(() => (subject ? filterByChapters(subject.questions, chapters) : []), [subject, chapters])
  const sizes = examSizeOptions(pool.length)
  const chosen = count !== null && sizes.includes(count) ? count : (sizes.find((s) => s === 20) ?? sizes.at(-1) ?? 0)

  useEffect(() => {
    if (exam) window.scrollTo({ top: 0 })
  }, [exam])

  if (!subject) return <NotFoundPage />

  if (exam) {
    return (
      <ExamSession
        key={`${exam.startedAt}-${attempt}`}
        initial={exam}
        subject={subject.subject}
        gradeScale={settings?.gradeScale}
        onRestart={() => {
          setExam(null)
          setAttempt((a) => a + 1)
        }}
      />
    )
  }

  const minutes = settings?.examMinutesPerQuestion ?? 2
  const start = () => {
    if (!settings || chosen === 0) return
    setExam(startExam(subject.subject.id, chapters, selectExamQuestions(pool, chosen), minutes, Date.now()))
  }

  return (
    <main className="safe-page mx-auto max-w-2xl">
      <Link to={`/fach/${subject.subject.id}${search ? `?${search}` : ''}`} className="link-back">
        <ChevronLeft size={18} /> {subject.subject.name}
      </Link>
      <section className="card mt-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Exam size={26} className="text-accent-600 dark:text-accent-400" /> Prüfungssimulation
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-300">
          {subject.subject.name}
          {chapters.length > 0 && ` · ${chapters.join(', ')}`}
        </p>

        {pool.length === 0 ? (
          <p className="mt-4 text-slate-600 dark:text-slate-300">In dieser Auswahl gibt es keine Fragen.</p>
        ) : (
          <>
            <h2 className="mt-6 text-sm font-semibold text-slate-500 dark:text-slate-400">Wie viele Fragen?</h2>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Anzahl der Fragen">
              {sizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === chosen}
                  onClick={() => setCount(s)}
                  className={`chip min-w-20 justify-center ${
                    s === chosen
                      ? 'border-accent-600 bg-accent-600 text-white dark:border-accent-500 dark:bg-accent-500'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {s === chosen && <Check size={16} />}
                  {s === pool.length && s < 30 ? `Alle ${s}` : s}
                </button>
              ))}
            </div>

            <p className="mt-5 flex items-center gap-2 text-lg font-semibold">
              <Clock size={20} className="text-slate-500" />
              {formatNumber(examDurationMs(chosen, minutes) / 60_000)} Minuten Zeit
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {formatNumber(minutes)} {minutes === 1 ? 'Minute' : 'Minuten'} pro Frage ·{' '}
              <Link to="/einstellungen" className="font-medium text-accent-700 underline dark:text-accent-300">
                in den Einstellungen änderbar
              </Link>
            </p>

            <ul className="mt-5 space-y-1.5 text-slate-600 dark:text-slate-300">
              <li>· Gemischte Schwierigkeit, kein Feedback während der Prüfung.</li>
              <li>· Du kannst zwischen den Fragen hin- und herspringen und Antworten ändern.</li>
              <li>· Unbeantwortete Fragen zählen als falsch.</li>
              <li>· Am Ende bekommst du Prozent, Note und die Lösungen aller Fragen.</li>
            </ul>

            <button type="button" className="btn-primary mt-6 w-full sm:w-auto" disabled={!settings} onClick={start}>
              Prüfung starten · {pluralize(chosen, 'Frage', 'Fragen')}
            </button>
          </>
        )}
      </section>
    </main>
  )
}
