import { describe, expect, it } from 'vitest'
import { evaluateBadges, type BadgeContext } from './badges.ts'
import { DEFAULT_SETTINGS, normalizeSettings } from './settings.ts'

const empty: BadgeContext = {
  roundsPlayed: 0,
  totalAnswers: 0,
  longestStreak: 0,
  konto: 0,
  millionWon: false,
  perfectExam: false,
  survivalBest: 0,
  subjects: [],
}

const reached = (ctx: BadgeContext) =>
  evaluateBadges(ctx)
    .filter((b) => b.reached)
    .map((b) => b.id)

describe('evaluateBadges', () => {
  it('has nothing at the start', () => {
    expect(reached(empty)).toEqual([])
  })

  it('awards counted and one-off badges', () => {
    expect(
      reached({
        ...empty,
        roundsPlayed: 3,
        totalAnswers: 120,
        longestStreak: 7,
        konto: 1_200_000,
        millionWon: true,
        perfectExam: true,
        survivalBest: 10,
      }),
    ).toEqual([
      'first-round',
      'answers-100',
      'streak-3',
      'streak-7',
      'konto-1m',
      'millionaire',
      'perfect-exam',
      'survival-10',
    ])
  })

  it('has two mastery badges per subject with questions', () => {
    const badges = evaluateBadges({
      ...empty,
      subjects: [
        { id: 'statik', name: 'Statik', total: 7, mastered: 4 },
        { id: 'bwl', name: 'BWL', total: 0, mastered: 0 },
      ],
    })
    const half = badges.find((b) => b.id === 'half-statik')
    expect(half).toMatchObject({ reached: true, progress: { value: 4, target: 4 }, subjectId: 'statik' })
    expect(badges.find((b) => b.id === 'master-statik')).toMatchObject({
      reached: false,
      progress: { value: 4, target: 7 },
    })
    expect(badges.some((b) => b.id.endsWith('-bwl'))).toBe(false)
  })
})

describe('normalizeSettings', () => {
  it('fills in defaults', () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS)
    expect(normalizeSettings({ newPerDay: 20 })).toEqual({ ...DEFAULT_SETTINGS, newPerDay: 20 })
  })

  it('replaces broken values', () => {
    expect(
      normalizeSettings({
        newPerDay: 0,
        examMinutesPerQuestion: 'zwei',
        gradeScale: [1, 2],
        examDates: { statik: '2027-02-10', bwl: 'morgen', chemie: null },
      }),
    ).toEqual({ ...DEFAULT_SETTINGS, examDates: { statik: '2027-02-10' } })
  })
})
