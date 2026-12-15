import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Check, ChevronLeft } from '../../components/icons.tsx'
import { useSubject } from '../../data/useAppData.ts'
import { countIntroduced, getProgress, getSettings, leitnerState } from '../../db/repo.ts'
import { chaptersFromSearch, filterByChapters } from '../../lib/chapters.ts'
import { planLearnSession } from '../../lib/learn.ts'
import { describeDue, learningDay, summarizeProgress } from '../../lib/leitner.ts'
import { NotFoundPage } from '../NotFoundPage.tsx'
import { prepareItems, type LearnItem } from './learnState.ts'
import { LearnSession } from './LearnSession.tsx'

interface Session {
  /** learning day the session was planned for */
  today: string
  items: LearnItem[]
  /** for the "nothing to do" screen */
  nextDue: string | null
  limitReached: boolean
  newLimit: number
}

export function LearnPage() {
  const { subjectId } = useParams()
  const subject = useSubject(subjectId)
  const [searchParams] = useSearchParams()
  const search = searchParams.toString()
  const chapters = useMemo(
    () => (subject ? chaptersFromSearch(new URLSearchParams(search), subject.chapters) : []),
    [subject, search],
  )
  const [session, setSession] = useState<Session | null>(null)

  // the session is planned once when the page opens; answering changes the card box afterwards
  useEffect(() => {
    if (!subject) return
    let cancelled = false
    const id = subject.subject.id
    const today = learningDay()
    Promise.all([getProgress(id), countIntroduced(id, today), getSettings()]).then(([rows, introduced, settings]) => {
      if (cancelled) return
      const states = new Map(rows.map((r) => [r.questionId, leitnerState(r)]))
      const pool = filterByChapters(subject.questions, chapters)
      const plan = planLearnSession(pool, states, today, settings.newPerDay - introduced)
      setSession({
        today,
        items: prepareItems([...plan.due, ...plan.fresh], states),
        nextDue: summarizeProgress(
          pool.map((q) => q.id),
          states,
          today,
        ).nextDue,
        limitReached: plan.fresh.length === 0 && plan.freshAvailable > 0,
        newLimit: settings.newPerDay,
      })
    })
    return () => {
      cancelled = true
    }
  }, [subject, chapters])

  if (!subject) return <NotFoundPage />

  if (!session) {
    return (
      <div className="grid min-h-dvh place-items-center text-slate-500" role="status">
        Die Karteikarten werden gemischt …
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
          <h1 className="mt-3 text-2xl font-bold">Für heute bist du durch</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            In dieser Auswahl ist gerade keine Frage fällig.
            {session.nextDue && ` Die nächsten sind ${describeDue(session.nextDue, session.today)} dran.`}
          </p>
          {session.limitReached && (
            <p className="mt-2 text-slate-600 dark:text-slate-300">
              Das Tageslimit von {session.newLimit} neuen Fragen ist erreicht. Morgen kommen weitere dazu.
            </p>
          )}
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            Im Millionär-Modus kannst du trotzdem weiterspielen.
          </p>
          <Link to={`/fach/${subject.subject.id}`} className="btn-primary mt-6">
            Zur Fachübersicht
          </Link>
        </section>
      </main>
    )
  }

  return <LearnSession subject={subject.subject} items={session.items} chapters={chapters} today={session.today} />
}
