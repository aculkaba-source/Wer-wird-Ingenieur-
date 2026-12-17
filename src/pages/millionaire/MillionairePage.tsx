import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useAppData, useSubject } from '../../data/useAppData.ts'
import { getLastAnswered } from '../../db/repo.ts'
import { chaptersFromSearch, filterByChapters } from '../../lib/chapters.ts'
import { selectMillionaireQuestions, selectMixedMillionaireQuestions } from '../../lib/millionaire.ts'
import type { Question, Subject } from '../../lib/schema.ts'
import { NotFoundPage } from '../NotFoundPage.tsx'
import { prepareGame, type PlayedQuestion } from './gameState.ts'
import { MillionaireGame } from './MillionaireGame.tsx'

/** Millionär in one subject (optionally only some chapters). */
export function MillionairePage() {
  const { subjectId } = useParams()
  const subject = useSubject(subjectId)
  const [searchParams] = useSearchParams()
  const search = searchParams.toString()
  const chapters = useMemo(
    () => (subject ? chaptersFromSearch(new URLSearchParams(search), subject.chapters) : []),
    [subject, search],
  )
  // pick the questions: nearest difficulty per stage, long-unseen questions first
  const pick = useCallback(async () => {
    if (!subject) return []
    const last = await getLastAnswered(subject.subject.id).catch(() => new Map<string, number>())
    return selectMillionaireQuestions(filterByChapters(subject.questions, chapters), last)
  }, [subject, chapters])
  const subjectOf = useCallback(() => subject!.subject, [subject])

  if (!subject) return <NotFoundPage />
  return (
    <Round
      subject={subject.subject}
      subjectOf={subjectOf}
      chapters={chapters}
      pick={pick}
      back={{ to: `/fach/${subject.subject.id}`, label: 'Zurück zum Fach' }}
    />
  )
}

/** Millionär with questions from all subjects, spread evenly over the subjects. */
export function MixedMillionairePage() {
  const { data } = useAppData()
  const subjects = useMemo(() => data.subjects.filter((s) => s.questions.length > 0), [data.subjects])
  const subjectById = useMemo(() => {
    const map = new Map<string, Subject>()
    for (const s of subjects) for (const q of s.questions) map.set(q.id, s.subject)
    return map
  }, [subjects])
  const pick = useCallback(async () => {
    const last = await getLastAnswered(null).catch(() => new Map<string, number>())
    return selectMixedMillionaireQuestions(
      subjects.map((s) => s.questions),
      last,
    )
  }, [subjects])
  const subjectOf = useCallback((questionId: string) => subjectById.get(questionId)!, [subjectById])

  return (
    <Round subject={null} subjectOf={subjectOf} chapters={[]} pick={pick} back={{ to: '/', label: 'Zur Startseite' }} />
  )
}

function Round({
  subject,
  subjectOf,
  chapters,
  pick,
  back,
}: {
  subject: Subject | null
  subjectOf: (questionId: string) => Subject
  chapters: string[]
  pick: () => Promise<Question[]>
  back: { to: string; label: string }
}) {
  const [round, setRound] = useState(0)
  const [game, setGame] = useState<{ round: number; items: PlayedQuestion[] } | null>(null)

  useEffect(() => {
    let cancelled = false
    void pick().then((questions) => {
      if (!cancelled) setGame({ round, items: prepareGame(questions) })
    })
    return () => {
      cancelled = true
    }
  }, [pick, round])

  if (!game || game.round !== round) {
    return (
      <div className="show-bg grid min-h-dvh place-items-center text-indigo-100" role="status">
        Das Spiel wird vorbereitet …
      </div>
    )
  }

  if (game.items.length === 0) {
    return (
      <div className="show-bg flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-xl font-bold">In dieser Auswahl gibt es keine Fragen.</p>
        <Link to={back.to} className="btn bg-show-gold text-slate-950">
          {back.label}
        </Link>
      </div>
    )
  }

  return (
    <MillionaireGame
      key={game.round}
      subject={subject}
      subjectOf={subjectOf}
      items={game.items}
      chapters={chapters}
      onRestart={() => {
        setRound((r) => r + 1)
        window.scrollTo({ top: 0 })
      }}
    />
  )
}
