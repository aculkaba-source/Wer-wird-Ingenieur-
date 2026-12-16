import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Check, ChevronLeft } from '../../components/icons.tsx'
import { useSubject } from '../../data/useAppData.ts'
import { getProgress, leitnerState } from '../../db/repo.ts'
import { chaptersFromSearch, filterByChapters } from '../../lib/chapters.ts'
import { learningDay } from '../../lib/leitner.ts'
import { selectWeakQuestions } from '../../lib/weakness.ts'
import { NotFoundPage } from '../NotFoundPage.tsx'
import { prepareItems, type LearnItem } from '../learn/learnState.ts'
import { LearnSession } from '../learn/LearnSession.tsx'

export function WeaknessPage() {
  const { subjectId } = useParams()
  const subject = useSubject(subjectId)
  const [searchParams] = useSearchParams()
  const search = searchParams.toString()
  const chapters = useMemo(
    () => (subject ? chaptersFromSearch(new URLSearchParams(search), subject.chapters) : []),
    [subject, search],
  )
  const [session, setSession] = useState<{ today: string; items: LearnItem[] } | null>(null)

  // planned once when the page opens; answering changes the statistics afterwards
  useEffect(() => {
    if (!subject) return
    let cancelled = false
    getProgress(subject.subject.id).then((rows) => {
      if (cancelled) return
      const stats = new Map(rows.map((r) => [r.questionId, r]))
      const states = new Map(rows.map((r) => [r.questionId, leitnerState(r)]))
      const weak = selectWeakQuestions(filterByChapters(subject.questions, chapters), stats)
      setSession({ today: learningDay(), items: prepareItems(weak, states) })
    })
    return () => {
      cancelled = true
    }
  }, [subject, chapters])

  if (!subject) return <NotFoundPage />
  if (!session) {
    return (
      <div className="grid min-h-dvh place-items-center text-slate-500" role="status">
        Deine Schwächen werden gesucht …
      </div>
    )
  }

  if (session.items.length === 0) {
    return (
      <main className="safe-page mx-auto max-w-2xl">
        <Link to={`/fach/${subject.subject.id}`} className="link-back">
          <ChevronLeft size={18} /> {subject.subject.name}
        </Link>
        <section className="card mt-4 text-center">
          <Check size={40} className="mx-auto text-emerald-600 dark:text-emerald-400" />
          <h1 className="mt-3 text-2xl font-bold">Keine Schwächen gefunden</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Hier landen Fragen aus Fach 1 und 2 des Karteikastens und Fragen, die du schon einmal falsch beantwortet
            hast. In dieser Auswahl gibt es gerade keine.
          </p>
          <Link to={`/fach/${subject.subject.id}`} className="btn-primary mt-6">
            Zur Fachübersicht
          </Link>
        </section>
      </main>
    )
  }

  return (
    <LearnSession
      subject={subject.subject}
      items={session.items}
      chapters={chapters}
      today={session.today}
      kind="weakness"
    />
  )
}
