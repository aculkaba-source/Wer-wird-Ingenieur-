import { describe, expect, it } from 'vitest'
import { difficultyDistribution, parseQuestionFile, parseSubjects } from './validate.ts'

const mc = (overrides: Record<string, unknown> = {}) => ({
  id: 'statik-001',
  type: 'mc',
  chapter: 'Lagerreaktionen',
  difficulty: 1,
  question: 'Wie viele Lagerreaktionen überträgt ein Festlager in der Ebene?',
  answers: ['1', '2', '3', '0'],
  correct: 1,
  hint: 'Überlege, welche Verschiebungen das Lager verhindert.',
  explanation: 'Zwei.',
  image: null,
  source: 'Skript Kap. 2',
  ...overrides,
})

const numeric = (overrides: Record<string, unknown> = {}) => ({
  id: 'statik-002',
  type: 'numeric',
  chapter: 'Lagerreaktionen',
  difficulty: 2,
  question: 'Ein Einfeldträger ($l = 4\\,\\text{m}$) … Wie groß ist $A$?',
  solution: 5,
  unit: 'kN',
  hint: 'Symmetrie!',
  explanation: '$A = F/2$',
  image: null,
  ...overrides,
})

const file = (questions: unknown[], subject = 'statik') => ({ subject, version: 1, questions })
const errors = (r: ReturnType<typeof parseQuestionFile>) => r.issues.filter((i) => i.severity === 'error')

describe('parseQuestionFile', () => {
  it('accepts the example questions from the specification', () => {
    const r = parseQuestionFile(file([mc(), numeric()]), 'statik')
    expect(errors(r)).toEqual([])
    expect(r.questions).toHaveLength(2)
    const n = r.questions[1]
    expect(n.type === 'numeric' && n.tolerance).toBe(0.01) // default tolerance
    expect(r.questions[0].source).toBe('Skript Kap. 2')
    expect(r.questions[1].source).toBeNull()
  })

  it('skips invalid questions and keeps the valid ones', () => {
    const r = parseQuestionFile(
      file([mc(), mc({ id: 'statik-003', answers: ['a', 'b', 'c'] }), numeric({ hint: undefined })]),
      'statik',
    )
    expect(r.questions.map((q) => q.id)).toEqual(['statik-001'])
    const messages = errors(r).map((i) => i.message)
    expect(messages).toContain('Multiple-Choice-Fragen brauchen genau 4 Antworten in „answers“.')
    expect(messages).toContain('Pflichtfeld „hint“ fehlt.')
    expect(errors(r).find((i) => i.message.includes('hint'))?.position).toBe(3)
  })

  it('reports wrong types and ranges understandably', () => {
    const r = parseQuestionFile(
      file([mc({ difficulty: 6 }), mc({ id: 'statik-004', correct: 4 }), mc({ id: 'statik-005', type: 'text' })]),
      'statik',
    )
    const messages = errors(r).map((i) => i.message)
    expect(messages).toContain('„difficulty“ muss zwischen 1 und 5 liegen.')
    expect(messages).toContain('„correct“ muss zwischen 0 und 3 liegen (0 = erste Antwort).')
    expect(messages.some((m) => m.includes('"mc"') && m.includes('"numeric"'))).toBe(true)
  })

  it('detects duplicate IDs within a file and across subjects', () => {
    const ids = new Map<string, string>()
    const first = parseQuestionFile(file([mc(), mc()]), 'statik', ids)
    expect(first.questions).toHaveLength(1)
    expect(errors(first)[0].message).toContain('mehrfach')

    const other = parseQuestionFile(file([mc({ id: 'statik-001' })], 'chemie'), 'chemie', ids)
    expect(other.questions).toHaveLength(0)
    expect(errors(other).some((i) => i.message.includes('passt nicht zum Muster'))).toBe(true)
    expect(errors(other).some((i) => i.message.includes('gibt es schon im Fach "statik"'))).toBe(true)
  })

  it('checks the ID pattern, duplicate answers and image paths', () => {
    const r = parseQuestionFile(
      file([
        mc({ id: 'statik-1' }),
        mc({ id: 'statik-010', answers: ['2', '2', '3', '4'] }),
        mc({ id: 'statik-011', image: '../geheim.png' }),
        mc({ id: 'statik-012', image: 'chemie/bild.png' }),
      ]),
      'statik',
    )
    expect(r.questions.map((q) => q.id)).toEqual(['statik-012'])
    expect(r.issues.some((i) => i.severity === 'warning' && i.questionId === 'statik-012')).toBe(true)
  })

  it('reports formula errors', () => {
    const r = parseQuestionFile(file([mc({ explanation: 'Kaputt: $\\frac{1}{2$' })]), 'statik')
    expect(r.questions).toHaveLength(0)
    expect(errors(r)[0].message).toContain('„explanation“')
  })

  it('warns about unknown fields but keeps the question', () => {
    const r = parseQuestionFile(file([mc({ sorce: 'Tippfehler' })]), 'statik')
    expect(r.questions).toHaveLength(1)
    expect(r.issues.some((i) => i.severity === 'warning' && i.message.includes('„sorce“'))).toBe(true)
  })

  it('reports a mismatching subject and a broken envelope', () => {
    expect(errors(parseQuestionFile(file([mc()], 'chemie'), 'statik'))[0].message).toContain('"chemie"')
    const broken = parseQuestionFile({ subject: 'statik', questions: 'nope' }, 'statik')
    expect(broken.questions).toEqual([])
    expect(errors(broken).map((i) => i.message)).toEqual([
      'Pflichtfeld „version“ fehlt.',
      '„questions“ muss eine Liste von Fragen sein.',
    ])
  })

  it('warns about thin difficulty distributions', () => {
    const r = parseQuestionFile(file([mc(), numeric()]), 'statik')
    expect(r.issues.filter((i) => i.severity === 'warning').length).toBeGreaterThanOrEqual(2)
    expect(difficultyDistribution(r.questions)).toEqual([1, 1, 0, 0, 0])
  })
})

describe('parseSubjects', () => {
  it('parses valid subjects and skips broken entries', () => {
    const r = parseSubjects([
      { id: 'statik', name: 'Statik', examThisTerm: true, examDate: null },
      { id: 'mathe', name: 'Ingenieurmathematik', examThisTerm: false },
      { id: 'Chemie!', name: 'Chemie', examThisTerm: true },
      { id: 'bwl', name: 'BWL', examThisTerm: true, examDate: '10.02.2027' },
      { id: 'statik', name: 'Doppelt', examThisTerm: true },
    ])
    expect(r.subjects.map((s) => s.id)).toEqual(['statik', 'mathe'])
    expect(r.subjects[1].examDate).toBeNull()
    expect(r.issues).toHaveLength(3)
  })

  it('rejects a file that is not a list', () => {
    expect(parseSubjects({}).issues[0].severity).toBe('error')
  })
})
