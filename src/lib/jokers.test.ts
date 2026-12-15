import { describe, expect, it } from 'vitest'
import { audienceEstimate, audienceVote, fiftyFifty, roundToHundred } from './jokers.ts'
import { seededRng } from './random.ts'

describe('fiftyFifty', () => {
  it('removes exactly two wrong answers', () => {
    for (let seed = 0; seed < 50; seed++) {
      for (let correct = 0; correct < 4; correct++) {
        const removed = fiftyFifty(correct, 4, seededRng(seed))
        expect(removed).toHaveLength(2)
        expect(removed).not.toContain(correct)
        expect(new Set(removed).size).toBe(2)
      }
    }
  })
})

describe('audienceVote', () => {
  it('sums to 100 and gives the correct answer the largest share', () => {
    for (let seed = 0; seed < 200; seed++) {
      for (let difficulty = 1; difficulty <= 5; difficulty++) {
        const correct = seed % 4
        const votes = audienceVote(correct, [0, 1, 2, 3], difficulty, 4, seededRng(seed))
        expect(votes.reduce((a, b) => a + b, 0)).toBe(100)
        votes.forEach((v, i) => {
          expect(v).toBeGreaterThanOrEqual(0)
          if (i !== correct) expect(v).toBeLessThan(votes[correct])
        })
      }
    }
  })

  it('is less clear for harder questions', () => {
    const avg = (difficulty: number) => {
      let sum = 0
      for (let seed = 0; seed < 100; seed++) sum += audienceVote(0, [0, 1, 2, 3], difficulty, 4, seededRng(seed))[0]
      return sum / 100
    }
    expect(avg(1)).toBeGreaterThan(avg(3))
    expect(avg(3)).toBeGreaterThan(avg(5))
  })

  it('only votes for answers left after 50:50', () => {
    for (let seed = 0; seed < 100; seed++) {
      for (let difficulty = 1; difficulty <= 5; difficulty++) {
        const votes = audienceVote(2, [0, 2], difficulty, 4, seededRng(seed))
        expect(votes[1]).toBe(0)
        expect(votes[3]).toBe(0)
        expect(votes[0] + votes[2]).toBe(100)
        expect(votes[2]).toBeGreaterThan(votes[0])
      }
    }
  })
})

describe('roundToHundred', () => {
  it('keeps the total at exactly 100', () => {
    expect(roundToHundred([33.3, 33.3, 33.4, 0])).toEqual([33, 33, 34, 0])
    expect(roundToHundred([50.5, 49.5, 0, 0]).reduce((a, b) => a + b)).toBe(100)
  })
})

describe('audienceEstimate', () => {
  it('always contains the solution', () => {
    const solutions = [5, 0, -273.15, 0.0012, 12345, 26.57, 1, 199.9]
    for (const solution of solutions) {
      for (let difficulty = 1; difficulty <= 5; difficulty++) {
        for (let seed = 0; seed < 100; seed++) {
          const { low, high } = audienceEstimate(solution, difficulty, seededRng(seed))
          expect(low).toBeLessThanOrEqual(solution)
          expect(high).toBeGreaterThanOrEqual(solution)
          expect(high).toBeGreaterThan(low)
        }
      }
    }
  })

  it('gets wider with difficulty', () => {
    const width = (difficulty: number) => {
      let sum = 0
      for (let seed = 0; seed < 100; seed++) {
        const r = audienceEstimate(100, difficulty, seededRng(seed))
        sum += r.high - r.low
      }
      return sum / 100
    }
    expect(width(1)).toBeLessThan(width(3))
    expect(width(3)).toBeLessThan(width(5))
  })

  it('does not suggest negative values for positive quantities', () => {
    for (let seed = 0; seed < 100; seed++) expect(audienceEstimate(1, 5, seededRng(seed)).low).toBeGreaterThanOrEqual(0)
  })
})
