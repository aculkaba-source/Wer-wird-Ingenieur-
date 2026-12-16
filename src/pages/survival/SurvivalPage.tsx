import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { useSubject } from '../../data/useAppData.ts'
import { getSurvivalBest } from '../../db/repo.ts'
import { chaptersFromSearch, filterByChapters } from '../../lib/chapters.ts'
import { NotFoundPage } from '../NotFoundPage.tsx'
import { SurvivalSession } from './SurvivalSession.tsx'

export function SurvivalPage() {
  const { subjectId } = useParams()
  const subject = useSubject(subjectId)
  const [searchParams] = useSearchParams()
  const search = searchParams.toString()
  const chapters = useMemo(
    () => (subject ? chaptersFromSearch(new URLSearchParams(search), subject.chapters) : []),
    [subject, search],
  )
  const pool = useMemo(() => (subject ? filterByChapters(subject.questions, chapters) : []), [subject, chapters])
  const [run, setRun] = useState(0)
  /** best run before the current one started, to detect a new record */
  const [best, setBest] = useState<{ run: number; value: number } | null>(null)

  useEffect(() => {
    if (!subject) return
    let cancelled = false
    getSurvivalBest(subject.subject.id)
      .catch(() => 0)
      .then((value) => !cancelled && setBest({ run, value }))
    return () => {
      cancelled = true
    }
  }, [subject, run])

  if (!subject) return <NotFoundPage />
  if (!best || best.run !== run) {
    return (
      <div className="grid min-h-dvh place-items-center text-slate-500" role="status">
        Survival wird vorbereitet …
      </div>
    )
  }

  return (
    <SurvivalSession
      key={run}
      subject={subject.subject}
      pool={pool}
      chapters={chapters}
      bestBefore={best.value}
      onRestart={() => setRun((r) => r + 1)}
    />
  )
}
