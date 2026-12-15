import { describe, expect, it } from 'vitest'
import {
  addDays,
  applyAnswer,
  BOX_INTERVALS,
  daysBetween,
  describeDue,
  isDue,
  isMastered,
  learningDay,
  NEW_CARD,
  summarizeProgress,
  type LeitnerState,
} from './leitner.ts'

const today = '2026-12-15'

describe('learningDay', () => {
  it('starts a new learning day at 4:00 local time', () => {
    expect(learningDay(new Date(2026, 11, 15, 4, 0))).toBe('2026-12-15')
    expect(learningDay(new Date(2026, 11, 15, 23, 59))).toBe('2026-12-15')
    expect(learningDay(new Date(2026, 11, 16, 0, 30))).toBe('2026-12-15')
    expect(learningDay(new Date(2026, 11, 16, 3, 59))).toBe('2026-12-15')
  })

  it('crosses month and year boundaries', () => {
    expect(learningDay(new Date(2027, 0, 1, 2, 0))).toBe('2026-12-31')
    expect(learningDay(new Date(2026, 2, 1, 1, 0))).toBe('2026-02-28')
  })

  it('uses the local clock on daylight saving nights', () => {
    // in Germany the clocks jump from 2:00 to 3:00 on 29 March 2026; 4:30 is already the new day
    expect(learningDay(new Date(2026, 2, 29, 4, 30))).toBe('2026-03-29')
    expect(learningDay(new Date(2026, 9, 25, 3, 30))).toBe('2026-10-24')
  })
})

describe('date helpers', () => {
  it('adds days across month ends and leap years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-03-28', 15)).toBe('2026-04-12')
    expect(daysBetween('2026-12-15', '2027-01-01')).toBe(17)
    expect(daysBetween('2026-12-15', '2026-12-14')).toBe(-1)
  })

  it('describes due dates in words', () => {
    expect(describeDue('2026-12-14', today)).toBe('heute')
    expect(describeDue(today, today)).toBe('heute')
    expect(describeDue('2026-12-16', today)).toBe('morgen')
    expect(describeDue('2026-12-17', today)).toBe('übermorgen')
    expect(describeDue('2026-12-23', today)).toBe('in 8 Tagen')
    expect(describeDue('2027-01-05', today)).toBe('am 5.1.2027')
  })
})

describe('applyAnswer', () => {
  it('uses the intervals 1, 2, 4, 8 and 15 days', () => {
    expect(BOX_INTERVALS).toEqual([1, 2, 4, 8, 15])
  })

  it('moves a correctly answered question one box further', () => {
    expect(applyAnswer(NEW_CARD, 'correct', today)).toEqual({ box: 1, dueDate: '2026-12-16' })
    expect(applyAnswer({ box: 1, dueDate: today }, 'correct', today)).toEqual({ box: 2, dueDate: '2026-12-17' })
    expect(applyAnswer({ box: 2, dueDate: today }, 'correct', today)).toEqual({ box: 3, dueDate: '2026-12-19' })
    expect(applyAnswer({ box: 3, dueDate: today }, 'correct', today)).toEqual({ box: 4, dueDate: '2026-12-23' })
    expect(applyAnswer({ box: 4, dueDate: today }, 'correct', today)).toEqual({ box: 5, dueDate: '2026-12-30' })
  })

  it('keeps mastered questions in box 5', () => {
    expect(applyAnswer({ box: 5, dueDate: today }, 'correct', today)).toEqual({ box: 5, dueDate: '2026-12-30' })
  })

  it('sends a wrong answer back to box 1, due tomorrow', () => {
    expect(applyAnswer({ box: 4, dueDate: '2026-12-20' }, 'wrong', today)).toEqual({ box: 1, dueDate: '2026-12-16' })
    expect(applyAnswer(NEW_CARD, 'wrong', today)).toEqual({ box: 1, dueDate: '2026-12-16' })
  })

  it('leaves box and due date unchanged after a correct answer with joker', () => {
    const state: LeitnerState = { box: 3, dueDate: '2026-12-18' }
    expect(applyAnswer(state, 'correctWithJoker', today)).toEqual(state)
    expect(applyAnswer(NEW_CARD, 'correctWithJoker', today)).toEqual(NEW_CARD)
  })
})

describe('due and progress', () => {
  it('is due on and after the due date, never while new', () => {
    expect(isDue({ box: 2, dueDate: today }, today)).toBe(true)
    expect(isDue({ box: 2, dueDate: '2026-12-01' }, today)).toBe(true)
    expect(isDue({ box: 2, dueDate: '2026-12-16' }, today)).toBe(false)
    expect(isDue(NEW_CARD, today)).toBe(false)
    expect(isMastered({ box: 5, dueDate: today })).toBe(true)
  })

  it('weights the progress by box and ignores unknown questions', () => {
    const states = new Map<string, LeitnerState>([
      ['a', { box: 5, dueDate: '2026-12-30' }],
      ['b', { box: 1, dueDate: today }],
      ['c', { box: 3, dueDate: '2026-12-17' }],
      ['removed', { box: 5, dueDate: today }],
    ])
    const p = summarizeProgress(['a', 'b', 'c', 'd'], states, today)
    expect(p).toEqual({
      total: 4,
      mastered: 1,
      due: 1,
      fresh: 1,
      boxes: [1, 1, 0, 1, 0, 1],
      weighted: (5 + 1 + 3) / 20,
      nextDue: '2026-12-17',
    })
    expect(summarizeProgress([], states, today).weighted).toBe(0)
    expect(summarizeProgress(['a'], states, today).weighted).toBe(1)
  })
})
