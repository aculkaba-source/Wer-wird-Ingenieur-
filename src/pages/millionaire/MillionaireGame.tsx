import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { MathText } from '../../components/MathText.tsx'
import { QuestionImage } from '../../components/QuestionImage.tsx'
import { AnswerText } from '../../components/QuestionReview.tsx'
import { Cross, Ladder } from '../../components/icons.tsx'
import { saveGame } from '../../db/repo.ts'
import { celebrate } from '../../lib/confetti.ts'
import { audienceEstimate, audienceVote, fiftyFifty, type JokerKind } from '../../lib/jokers.ts'
import { ALL_SUBJECTS_ID, isSafetyStage, prizeForStage, MAX_STAGES } from '../../lib/millionaire.ts'
import { formatEuro } from '../../lib/numbers.ts'
import type { McQuestion, NumericQuestion, Subject } from '../../lib/schema.ts'
import { playSound } from '../../lib/sound.ts'
import { McAnswers, NumericAnswer } from './Answers.tsx'
import { currentPrize, gameReducer, initGame, isLastQuestion, type PlayedQuestion } from './gameState.ts'
import { JokerBar } from './JokerBar.tsx'
import { AudiencePanel, PhonePanel } from './JokerPanels.tsx'
import { MillionaireSummary, type MillionaireDetails } from './MillionaireSummary.tsx'
import { MoneyLadder } from './MoneyLadder.tsx'

/** Time between logging in an answer (orange) and the reveal (green/red). */
export const SUSPENSE_MS = 1500

interface MillionaireGameProps {
  /** the subject of the round; null for a round with questions from all subjects */
  subject: Subject | null
  /** the subject a question of this round belongs to */
  subjectOf: (questionId: string) => Subject
  items: PlayedQuestion[]
  chapters: string[]
  onRestart: () => void
}

export function MillionaireGame({ subject, subjectOf, items, chapters, onRestart }: MillionaireGameProps) {
  const [state, dispatch] = useReducer(gameReducer, items, initGame)
  const [confirmQuit, setConfirmQuit] = useState(false)
  const [ladderOpen, setLadderOpen] = useState(false)
  const [konto, setKonto] = useState<number | null>(null)
  const [saveError, setSaveError] = useState(false)
  const savedRef = useRef(false)
  const feedbackRef = useRef<HTMLDivElement>(null)

  const item = state.items[state.index]
  const q = item.question
  const stages = state.items.length
  const answering = state.phase === 'answering'

  // suspense: orange for a moment, then reveal
  useEffect(() => {
    if (state.phase !== 'locked') return
    const t = setTimeout(() => dispatch({ type: 'reveal' }), SUSPENSE_MS)
    return () => clearTimeout(t)
  }, [state.phase])

  // sounds (if switched on) and confetti for the million
  const lastCorrect = state.log.at(-1)?.correct === true
  useEffect(() => {
    if (state.phase === 'locked') playSound('lock')
    if (state.phase !== 'revealed') return
    if (!lastCorrect) playSound('wrong')
    else if (state.outcome === 'won') {
      playSound('win')
      celebrate()
    } else playSound('right')
  }, [state.phase, state.outcome, lastCorrect])

  // show the explanation after the reveal, start each new question at the top
  useEffect(() => {
    if (state.phase === 'revealed') feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [state.phase])
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [state.index])

  // save once the outcome is known (also if the app is closed on the result screen)
  useEffect(() => {
    if (state.outcome === null || savedRef.current) return
    savedRef.current = true
    const details: MillionaireDetails = {
      chapters,
      stages,
      correctAnswers: state.log.filter((l) => l.correct).length,
      outcome: state.outcome,
      jokersUsed: state.log.flatMap((l) => l.jokers).concat(state.outcome === 'quit' ? state.jokersThisQuestion : []),
      answers: state.log,
      quitQuestionId: state.outcome === 'quit' ? q.id : null,
    }
    saveGame({
      mode: 'millionaire',
      subjectId: subject?.id ?? ALL_SUBJECTS_ID,
      score: state.prize,
      details,
      answers: state.log.map((l) => ({
        questionId: l.questionId,
        // each answer goes to the card box of its own subject
        subjectId: subjectOf(l.questionId).id,
        correct: l.correct,
        withJoker: l.jokers.length > 0,
      })),
    }).then(
      (r) => setKonto(r.konto),
      (e: unknown) => {
        console.error(e)
        setSaveError(true)
      },
    )
  }, [state.outcome, state.log, state.prize, state.jokersThisQuestion, chapters, stages, subject, subjectOf, q.id])

  const applyJoker = useCallback(
    (joker: JokerKind) => {
      playSound('joker')
      if (joker === 'fiftyFifty' && q.type === 'mc') dispatch({ type: 'fiftyFifty', removed: fiftyFifty(q.correct) })
      if (joker === 'phone') dispatch({ type: 'phone' })
      if (joker === 'audience') {
        const result =
          q.type === 'mc'
            ? {
                kind: 'mc' as const,
                votes: audienceVote(
                  q.correct,
                  [0, 1, 2, 3].filter((i) => !state.removed.includes(i)),
                  q.difficulty,
                ),
              }
            : { kind: 'numeric' as const, range: audienceEstimate(q.solution, q.difficulty) }
        dispatch({ type: 'audience', result })
      }
    },
    [q, state.removed],
  )

  // keyboard on desktop: A–D / 1–4 select, Enter logs in or continues
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey || confirmQuit) return
      if (state.phase === 'answering' && q.type === 'mc') {
        const pos =
          'abcd'.indexOf(e.key.toLowerCase()) >= 0 ? 'abcd'.indexOf(e.key.toLowerCase()) : '1234'.indexOf(e.key)
        if (pos >= 0) dispatch({ type: 'select', answer: item.order[pos] })
        if (e.key === 'Enter' && state.selection !== null) dispatch({ type: 'lock' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state.phase, state.selection, q.type, item.order, confirmQuit])

  if (state.phase === 'finished') {
    return (
      <MillionaireSummary
        subject={subject}
        subjectOf={subjectOf}
        state={state}
        konto={konto}
        saveError={saveError}
        onRestart={onRestart}
      />
    )
  }

  const prizeNow = currentPrize(state)
  const last = state.log.at(-1)
  const wasRight = state.phase === 'revealed' && last?.correct === true

  return (
    <div className="show-bg min-h-dvh">
      <div className="safe-page mx-auto flex max-w-6xl gap-6">
        <main className="flex min-h-[calc(100dvh-3rem)] min-w-0 flex-1 flex-col gap-4">
          {/* top bar */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              className="flex min-h-12 flex-col items-start justify-center rounded-xl border border-white/30 px-4 py-1 text-left leading-tight text-white transition select-none hover:bg-white/10 disabled:opacity-50"
              disabled={!answering}
              onClick={() => setConfirmQuit(true)}
            >
              <span className="text-sm font-semibold">Aussteigen</span>
              <span className="text-xs text-indigo-200">mit {formatEuro(prizeNow)}</span>
            </button>
            <div className="flex items-center gap-2">
              <p className="text-right text-sm text-indigo-200" aria-live="polite">
                Frage {state.index + 1} von {stages}
                <span className="block text-base font-bold text-show-gold">
                  um {formatEuro(prizeForStage(state.index + 1))}
                </span>
              </p>
              <button
                type="button"
                className="joker wide:hidden"
                onClick={() => setLadderOpen(true)}
                aria-label="Gewinnleiter anzeigen"
                title="Gewinnleiter"
              >
                <Ladder size={20} />
              </button>
            </div>
          </div>

          <JokerBar
            available={state.available}
            enabled={answering}
            isNumeric={q.type === 'numeric'}
            onUse={applyJoker}
          />

          {state.index === 0 && stages < MAX_STAGES && answering && (
            <p className="rounded-xl border border-show-gold/40 bg-show-gold/10 px-4 py-2 text-sm text-amber-100">
              Kurzes Spiel: In deiner Auswahl gibt es nur {stages} {stages === 1 ? 'Frage' : 'Fragen'} – es geht um bis
              zu {formatEuro(prizeForStage(stages))}.
            </p>
          )}

          {/* question, joker results, answers and feedback – vertically centred in the free space */}
          <div className="my-auto flex flex-col gap-4 py-2">
            <section
              key={q.id}
              data-question-id={q.id}
              className="flex animate-fade-up flex-col gap-3"
              aria-label={`Frage ${state.index + 1}`}
            >
              {subject === null && (
                <p className="text-center text-sm font-semibold tracking-wide text-show-gold uppercase">
                  {subjectOf(q.id).name}
                </p>
              )}
              {q.image && <QuestionImage path={q.image} />}
              <div className="hex-frame">
                <div className="hex-fill px-8 py-5 text-center text-xl leading-snug font-medium sm:text-2xl">
                  <MathText text={q.question} />
                </div>
              </div>
            </section>

            {state.phoneHint && <PhonePanel hint={q.hint} />}
            {state.audience && <AudiencePanel result={state.audience} item={item} removed={state.removed} />}

            {q.type === 'mc' ? (
              <McAnswers
                state={state}
                item={item as PlayedQuestion & { question: McQuestion }}
                onSelect={(answer) => dispatch({ type: 'select', answer })}
              />
            ) : (
              <NumericAnswer
                key={`input-${q.id}`}
                state={state}
                item={item as PlayedQuestion & { question: NumericQuestion }}
                onLock={(value) => dispatch({ type: 'lock', numericValue: value })}
              />
            )}

            {/* action area */}
            {answering && (
              <div className="flex flex-col items-center gap-2">
                {q.type === 'mc' ? (
                  <button
                    type="button"
                    className="btn w-full max-w-sm bg-show-gold text-lg text-slate-950 hover:brightness-110"
                    disabled={state.selection === null}
                    onClick={() => dispatch({ type: 'lock' })}
                  >
                    Antwort einloggen
                  </button>
                ) : (
                  <button
                    type="submit"
                    form="numeric-answer"
                    className="btn w-full max-w-sm bg-show-gold text-lg text-slate-950 hover:brightness-110"
                  >
                    Antwort einloggen
                  </button>
                )}
                {q.type === 'mc' && state.selection === null && (
                  <p className="text-sm text-indigo-200">Tippe eine Antwort an und logge sie dann ein.</p>
                )}
              </div>
            )}
            {state.phase === 'locked' && (
              <p className="text-center text-lg font-semibold text-show-locked" role="status">
                Antwort eingeloggt …
              </p>
            )}

            {state.phase === 'revealed' && last && (
              <div ref={feedbackRef} className="show-panel animate-pop space-y-3" role="status">
                <p className={`text-2xl font-bold ${wasRight ? 'text-emerald-300' : 'text-red-300'}`}>
                  {wasRight ? 'Richtig!' : 'Leider falsch.'}
                </p>
                {!wasRight && (
                  <p>
                    Richtig wäre: <AnswerText question={q} value={q.type === 'mc' ? q.correct : q.solution} />
                  </p>
                )}
                <RevealMessage
                  index={state.index}
                  correct={wasRight}
                  last={isLastQuestion(state)}
                  prize={state.prize}
                  stages={stages}
                />
                <div className="rounded-xl bg-black/25 p-3 leading-relaxed text-indigo-50">
                  <MathText text={q.explanation} />
                  {q.source && <p className="mt-2 text-xs text-indigo-300">Quelle: {q.source}</p>}
                </div>
                <div className="flex justify-center pt-1">
                  {state.outcome === null ? (
                    <button
                      type="button"
                      autoFocus
                      className="btn w-full max-w-sm bg-show-gold text-slate-950 hover:brightness-110"
                      onClick={() => dispatch({ type: 'next' })}
                    >
                      Weiter zur Frage um {formatEuro(prizeForStage(state.index + 2))}
                    </button>
                  ) : (
                    <button
                      type="button"
                      autoFocus
                      className="btn w-full max-w-sm bg-show-gold text-slate-950 hover:brightness-110"
                      onClick={() => dispatch({ type: 'finish' })}
                    >
                      Zur Auswertung
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>

        <aside className="hidden w-60 shrink-0 wide:block">
          <MoneyLadder
            stages={stages}
            current={state.index}
            reached={state.index + (wasRight ? 1 : 0)}
            justReached={wasRight ? state.index + 1 : undefined}
          />
        </aside>
      </div>

      {ladderOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/50 wide:hidden"
          onClick={() => setLadderOpen(false)}
        >
          <div
            className="safe-page h-full w-72 max-w-[85vw] overflow-y-auto bg-show-night/95 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Gewinnleiter"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold text-white">Gewinnleiter</h2>
              <button
                type="button"
                className="joker min-w-12"
                onClick={() => setLadderOpen(false)}
                aria-label="Schließen"
              >
                <Cross size={20} />
              </button>
            </div>
            <MoneyLadder
              stages={stages}
              current={state.index}
              reached={state.index + (wasRight ? 1 : 0)}
              justReached={wasRight ? state.index + 1 : undefined}
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmQuit}
        variant="show"
        title="Wirklich aussteigen?"
        confirmLabel={`Mit ${formatEuro(prizeNow)} aussteigen`}
        cancelLabel="Weiterspielen"
        onCancel={() => setConfirmQuit(false)}
        onConfirm={() => {
          setConfirmQuit(false)
          dispatch({ type: 'quit' })
        }}
      >
        Du nimmst {formatEuro(prizeNow)} mit. Die richtige Antwort auf diese Frage siehst du danach in der Auswertung.
      </ConfirmDialog>
    </div>
  )
}

function RevealMessage({
  index,
  correct,
  last,
  prize,
  stages,
}: {
  index: number
  correct: boolean
  last: boolean
  prize: number
  stages: number
}) {
  const stage = index + 1
  if (!correct) {
    return <p className="text-indigo-100">Du gehst mit {formatEuro(prize)} nach Hause.</p>
  }
  if (last) {
    return (
      <p className="text-lg font-semibold text-show-gold">
        {stages === MAX_STAGES ? 'Die Million ist geknackt!' : `Alle ${stages} Fragen richtig!`} Du gewinnst{' '}
        {formatEuro(prize)}.
      </p>
    )
  }
  if (isSafetyStage(stage)) {
    return (
      <p className="font-semibold text-show-gold">
        Sicherheitsstufe erreicht: {formatEuro(prizeForStage(stage))} sind dir sicher.
      </p>
    )
  }
  return <p className="text-indigo-100">Du stehst jetzt bei {formatEuro(prizeForStage(stage))}.</p>
}
