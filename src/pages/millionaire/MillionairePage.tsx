import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useSubject } from '../../data/useAppData.ts'
import { getLastAnswered } from '../../db/repo.ts'
import { chaptersFromSearch, filterByChapters } from '../../lib/chapters.ts'
import { selectMillionaireQuestions } from '../../lib/millionaire.ts'
import { NotFoundPage } from '../NotFoundPage.tsx'
import { prepareGame, type PlayedQuestion } from './gameState.ts'
import { MillionaireGame } from './MillionaireGame.tsx'

export function MillionairePage() {
  const { subjectId } = useParams()
  const subject = useSubject(subjectId)
  const [searchParams] = useSearchParams()
  const search = searchParams.toString()
  const chapters = useMemo(
    () => (subject ? chaptersFromSearch(new URLSearchParams(search), subject.chapters) : []),
    [subject, search],
  )
  const [round, setRound] = useState(0)
  const [game, setGame] = useState<{ round: number; items: PlayedQuestion[] } | null>(null)

  // pick the questions: nearest difficulty per stage, long-unseen questions first
  useEffect(() => {
    if (!subject) return
    let cancelled = false
    const pool = filterByChapters(subject.questions, chapters)
    getLastAnswered(subject.subject.id)
      .catch(() => new Map<string, number>())
      .then((last) => {
        if (!cancelled) setGame({ round, items: prepareGame(selectMillionaireQuestions(pool, last)) })
      })
    return () => {
      cancelled = true
    }
  }, [subject, chapters, round])

  if (!subject) return <NotFoundPage />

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
        <Link to={`/fach/${subject.subject.id}`} className="btn bg-show-gold text-slate-950">
          Zurück zum Fach
        </Link>
      </div>
    )
  }

  return (
    <MillionaireGame
      key={game.round}
      subject={subject.subject}
      items={game.items}
      chapters={chapters}
      onRestart={() => {
        setRound((r) => r + 1)
        window.scrollTo({ top: 0 })
      }}
    />
  )
}
