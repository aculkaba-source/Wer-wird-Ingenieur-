import { describe, expect, it } from 'vitest'
import {
  cleanNickname,
  nicknameProblem,
  parseLeaderboardRows,
  publishedStats,
  rankBy,
  statsSignature,
  viewEntries,
  type LeaderboardRow,
} from './leaderboard.ts'
import type { LeitnerState } from './leitner.ts'

const row = (nickname: string, weekPoints: number, extra: Partial<LeaderboardRow> = {}): LeaderboardRow => ({
  nickname,
  isMe: false,
  weekPoints,
  totalPoints: weekPoints,
  weekBySubject: {},
  totalBySubject: {},
  streak: 0,
  mastery: {},
  ...extra,
})

describe('nicknames', () => {
  it('accepts letters, umlauts, digits and a few signs', () => {
    expect(nicknameProblem('Max')).toBeNull()
    expect(nicknameProblem('Jörg_ß 2.0-x')).toBeNull()
  })

  it('explains what is wrong', () => {
    expect(nicknameProblem('M')).toMatch(/mindestens 2/)
    expect(nicknameProblem('A'.repeat(21))).toMatch(/höchstens 20/)
    expect(nicknameProblem('Max!')).toMatch(/Erlaubt/)
    expect(nicknameProblem('😀😀')).toMatch(/Erlaubt/)
  })

  it('cleans spaces', () => {
    expect(cleanNickname('  Max   M. ')).toBe('Max M.')
  })
})

describe('ranking', () => {
  it('sorts by value, shares ranks on ties and hides others without points', () => {
    const rows = [row('Anna', 500), row('Ben', 900), row('Cem', 500), row('Dora', 0), row('Ich', 0, { isMe: true })]
    expect(rankBy(rows, (r) => r.weekPoints).map((e) => [e.rank, e.nickname, e.value])).toEqual([
      [1, 'Ben', 900],
      [2, 'Anna', 500],
      [2, 'Cem', 500],
      [4, 'Ich', 0],
    ])
  })

  it('has views for streak and % mastered per subject', () => {
    const rows = [
      row('Anna', 0, { streak: 3, mastery: { statik: 40 } }),
      row('Ben', 0, { streak: 7, mastery: { statik: 10, chemie: 90 } }),
    ]
    expect(viewEntries(rows, 'streak').map((e) => e.nickname)).toEqual(['Ben', 'Anna'])
    expect(viewEntries(rows, 'mastery', 'statik').map((e) => e.nickname)).toEqual(['Anna', 'Ben'])
    expect(viewEntries(rows, 'mastery', 'chemie').map((e) => e.nickname)).toEqual(['Ben'])
  })

  it('has an all-time view that keeps former players with points', () => {
    const rows = [
      row('Anna', 0, { totalPoints: 120000 }),
      row('Ben', 3000, { totalPoints: 45000 }),
      row('Cem', 0, { totalPoints: 0 }),
      row('Ich', 1000, { isMe: true, totalPoints: 1000 }),
    ]
    expect(viewEntries(rows, 'total').map((e) => [e.rank, e.nickname, e.value])).toEqual([
      [1, 'Anna', 120000],
      [2, 'Ben', 45000],
      [3, 'Ich', 1000],
    ])
    // the weekly league of the same rows: Anna has no points this week
    expect(viewEntries(rows, 'week').map((e) => e.nickname)).toEqual(['Ben', 'Ich'])
  })

  it('counts a missing all-time value as 0', () => {
    expect(viewEntries([row('Ich', 500, { isMe: true, totalPoints: null })], 'total')[0].value).toBe(0)
  })

  it('ranks the points of one subject or of the Millionär across all subjects', () => {
    const rows = [
      row('Anna', 0, {
        totalPoints: 1016000,
        totalBySubject: { alle: 1000000, statik: 16000 },
      }),
      row('Ben', 2500, {
        totalPoints: 502500,
        weekBySubject: { statik: 2500 },
        totalBySubject: { statik: 502500 },
      }),
      row('Ich', 800, {
        isMe: true,
        totalPoints: 800,
        weekBySubject: { chemie: 800 },
        totalBySubject: { chemie: 800 },
      }),
    ]
    expect(viewEntries(rows, 'total', 'statik').map((e) => [e.rank, e.nickname, e.value])).toEqual([
      [1, 'Ben', 502500],
      [2, 'Anna', 16000],
      [3, 'Ich', 0],
    ])
    expect(viewEntries(rows, 'total', 'alle').map((e) => [e.nickname, e.value])).toEqual([
      ['Anna', 1000000],
      ['Ich', 0],
    ])
    expect(viewEntries(rows, 'week', 'statik').map((e) => [e.nickname, e.value])).toEqual([
      ['Ben', 2500],
      ['Ich', 0],
    ])
    expect(viewEntries(rows, 'week', 'chemie').map((e) => e.nickname)).toEqual(['Ich'])
    // without a subject all points count, as before
    expect(viewEntries(rows, 'total', null).map((e) => e.nickname)).toEqual(['Anna', 'Ben', 'Ich'])
  })

  it('counts missing subject points as 0', () => {
    const rows = [row('Ich', 500, { isMe: true, weekBySubject: null, totalBySubject: null })]
    expect(viewEntries(rows, 'week', 'statik')[0].value).toBe(0)
    expect(viewEntries(rows, 'total', 'alle')[0].value).toBe(0)
  })
})

describe('database rows', () => {
  it('converts names and numbers and skips broken rows', () => {
    expect(
      parseLeaderboardRows([
        {
          nickname: 'Max',
          is_me: true,
          week_points: '32000',
          total_points: '1250000',
          week_by_subject: { statik: 32000 },
          total_by_subject: { statik: 250000, alle: 1000000, x: 'a' },
          streak: 4,
          mastery: { statik: 42, x: 'a' },
        },
        { nickname: 7 },
        null,
      ]),
    ).toEqual([
      {
        nickname: 'Max',
        isMe: true,
        weekPoints: 32000,
        totalPoints: 1250000,
        weekBySubject: { statik: 32000 },
        totalBySubject: { statik: 250000, alle: 1000000 },
        streak: 4,
        mastery: { statik: 42 },
      },
    ])
    expect(parseLeaderboardRows(null)).toEqual([])
  })

  it('marks the all-time value as missing while the database does not have it yet', () => {
    const [r] = parseLeaderboardRows([{ nickname: 'Max', is_me: true, week_points: 100, streak: 0, mastery: {} }])
    expect(r.totalPoints).toBeNull()
    expect(r.weekBySubject).toBeNull()
    expect(r.totalBySubject).toBeNull()
  })
})

describe('published stats', () => {
  const states = new Map<string, LeitnerState>([
    ['a-1', { box: 5, dueDate: '2026-12-30' }],
    ['a-2', { box: 3, dueDate: '2026-12-20' }],
    ['a-3', { box: 5, dueDate: '2026-12-30' }],
  ])
  const subjects = [
    { id: 'a', questionIds: ['a-1', 'a-2', 'a-3'] },
    { id: 'empty', questionIds: [] },
  ]

  it('rounds % mastered and skips subjects without questions', () => {
    const s = publishedStats({ current: 0, longest: 0, today: 0, todayDone: false }, '2026-12-16', subjects, states)
    expect(s).toEqual({ streak: 0, streakDay: null, mastery: { a: 67 } })
  })

  it('dates the streak to today or yesterday', () => {
    const done = publishedStats({ current: 3, longest: 3, today: 12, todayDone: true }, '2026-12-16', [], states)
    expect(done.streakDay).toBe('2026-12-16')
    const open = publishedStats({ current: 2, longest: 3, today: 4, todayDone: false }, '2026-12-16', [], states)
    expect(open.streakDay).toBe('2026-12-15')
  })

  it('has a signature that ignores the order of subjects', () => {
    expect(statsSignature({ streak: 1, streakDay: 'x', mastery: { a: 1, b: 2 } })).toBe(
      statsSignature({ streak: 1, streakDay: 'x', mastery: { b: 2, a: 1 } }),
    )
  })
})
