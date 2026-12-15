/** Everything the badges are judged on; computed from the stored rounds and the card box. */
export interface BadgeContext {
  roundsPlayed: number
  totalAnswers: number
  longestStreak: number
  konto: number
  /** a Millionär round was won with 1.000.000 € */
  millionWon: boolean
  /** a Prüfungssimulation (at least 10 questions) without a single mistake */
  perfectExam: boolean
  /** most correct answers in a row in a Survival run, over all subjects */
  survivalBest: number
  /** subjects that have questions */
  subjects: { id: string; name: string; total: number; mastered: number }[]
}

export interface Badge {
  id: string
  icon: string
  title: string
  description: string
  /** subject of a per-subject badge */
  subjectId?: string
  /** how far the player is, for badges that are counted */
  progress: { value: number; target: number } | null
  /** the condition is fulfilled right now */
  reached: boolean
}

const counted = (value: number, target: number) => ({
  progress: { value: Math.min(value, target), target },
  reached: value >= target,
})

const flag = (reached: boolean) => ({ progress: null, reached })

const de = new Intl.NumberFormat('de-DE')

/** All badges in display order, each with its current state. */
export function evaluateBadges(ctx: BadgeContext): Badge[] {
  const badges: Badge[] = [
    {
      id: 'first-round',
      icon: '🎬',
      title: 'Los geht’s',
      description: 'Spiele deine erste Runde.',
      ...counted(ctx.roundsPlayed, 1),
    },
    {
      id: 'answers-100',
      icon: '💯',
      title: '100 Fragen',
      description: 'Beantworte insgesamt 100 Fragen.',
      ...counted(ctx.totalAnswers, 100),
    },
    {
      id: 'answers-1000',
      icon: '🧠',
      title: `${de.format(1000)} Fragen`,
      description: `Beantworte insgesamt ${de.format(1000)} Fragen.`,
      ...counted(ctx.totalAnswers, 1000),
    },
    {
      id: 'streak-3',
      icon: '🔥',
      title: '3 Tage am Stück',
      description: 'Lerne an 3 Tagen hintereinander, mindestens 10 Fragen pro Tag.',
      ...counted(ctx.longestStreak, 3),
    },
    {
      id: 'streak-7',
      icon: '📅',
      title: '7-Tage-Streak',
      description: 'Lerne eine Woche lang jeden Tag, mindestens 10 Fragen pro Tag.',
      ...counted(ctx.longestStreak, 7),
    },
    {
      id: 'streak-30',
      icon: '🗓️',
      title: '30-Tage-Streak',
      description: 'Lerne 30 Tage hintereinander, mindestens 10 Fragen pro Tag.',
      ...counted(ctx.longestStreak, 30),
    },
    {
      id: 'konto-1m',
      icon: '💰',
      title: 'Erste Million',
      description: 'Sammle 1.000.000 € auf deinem Konto.',
      ...counted(ctx.konto, 1_000_000),
    },
    {
      id: 'millionaire',
      icon: '🏆',
      title: 'Millionär',
      description: 'Gewinne in einer Millionär-Runde die Million.',
      ...flag(ctx.millionWon),
    },
    {
      id: 'perfect-exam',
      icon: '🎓',
      title: 'Fehlerfrei',
      description: 'Bestehe eine Prüfungssimulation mit mindestens 10 Fragen ohne einen Fehler.',
      ...flag(ctx.perfectExam),
    },
    {
      id: 'survival-10',
      icon: '🛡️',
      title: 'Überlebenskünstler',
      description: 'Beantworte im Survival 10 Fragen hintereinander richtig.',
      ...counted(ctx.survivalBest, 10),
    },
  ]
  for (const s of ctx.subjects) {
    if (s.total === 0) continue
    badges.push(
      {
        id: `half-${s.id}`,
        icon: '⭐',
        title: `${s.name}: Halbzeit`,
        description: `Meistere die Hälfte der Fragen in ${s.name} (Fach 5 im Karteikasten).`,
        subjectId: s.id,
        ...counted(s.mastered, Math.ceil(s.total / 2)),
      },
      {
        id: `master-${s.id}`,
        icon: '👑',
        title: `${s.name} gemeistert`,
        description: `Meistere alle Fragen in ${s.name}.`,
        subjectId: s.id,
        ...counted(s.mastered, s.total),
      },
    )
  }
  return badges
}
