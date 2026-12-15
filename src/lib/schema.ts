import { z } from 'zod'

/**
 * zod schemas for the data files in public/data.
 * Error messages are German because Luca reads them (validator + "Fragen-Check").
 */

const text = (field: string) =>
  z
    .string({ error: `„${field}“ muss ein Text sein.` })
    .trim()
    .min(1, { error: `„${field}“ darf nicht leer sein.` })

const baseQuestion = {
  id: text('id'),
  chapter: text('chapter'),
  difficulty: z
    .number({ error: '„difficulty“ muss eine Zahl von 1 bis 5 sein.' })
    .int({ error: '„difficulty“ muss eine ganze Zahl von 1 bis 5 sein.' })
    .min(1, { error: '„difficulty“ muss zwischen 1 und 5 liegen.' })
    .max(5, { error: '„difficulty“ muss zwischen 1 und 5 liegen.' }),
  question: text('question'),
  hint: text('hint'),
  explanation: text('explanation'),
  image: z
    .string({ error: '„image“ muss ein Dateipfad (Text) oder null sein.' })
    .trim()
    .min(1, { error: '„image“ darf nicht leer sein – verwende null für „kein Bild“.' })
    .nullish()
    .transform((v) => v ?? null),
  source: z
    .string({ error: '„source“ muss ein Text oder null sein.' })
    .trim()
    .nullish()
    .transform((v) => (v ? v : null)),
}

export const mcQuestionSchema = z.object({
  ...baseQuestion,
  type: z.literal('mc'),
  answers: z
    .array(text('answers'), { error: '„answers“ muss eine Liste mit genau 4 Antworten sein.' })
    .length(4, { error: 'Multiple-Choice-Fragen brauchen genau 4 Antworten in „answers“.' }),
  correct: z
    .number({ error: '„correct“ muss eine Zahl von 0 bis 3 sein (Index der richtigen Antwort).' })
    .int({ error: '„correct“ muss eine ganze Zahl von 0 bis 3 sein.' })
    .min(0, { error: '„correct“ muss zwischen 0 und 3 liegen (0 = erste Antwort).' })
    .max(3, { error: '„correct“ muss zwischen 0 und 3 liegen (0 = erste Antwort).' }),
})

export const numericQuestionSchema = z.object({
  ...baseQuestion,
  type: z.literal('numeric'),
  solution: z
    .number({ error: '„solution“ muss eine Zahl sein (ohne Einheit, Punkt als Dezimaltrennzeichen).' })
    .finite({ error: '„solution“ muss eine endliche Zahl sein.' }),
  unit: z
    .string({ error: '„unit“ muss ein Text oder null sein.' })
    .trim()
    .nullish()
    .transform((v) => (v ? v : null)),
  tolerance: z
    .number({ error: '„tolerance“ muss eine Zahl sein, z. B. 0.01 für ±1 %.' })
    .min(0, { error: '„tolerance“ darf nicht negativ sein.' })
    .max(1, { error: '„tolerance“ ist relativ: 0.01 bedeutet ±1 %. Werte über 1 sind nicht sinnvoll.' })
    .optional()
    .transform((v) => v ?? DEFAULT_TOLERANCE),
})

export const DEFAULT_TOLERANCE = 0.01

export const questionSchema = z.discriminatedUnion('type', [mcQuestionSchema, numericQuestionSchema], {
  error: '„type“ muss "mc" (Multiple Choice) oder "numeric" (Rechenaufgabe) sein.',
})

export type McQuestion = z.output<typeof mcQuestionSchema>
export type NumericQuestion = z.output<typeof numericQuestionSchema>
export type Question = z.output<typeof questionSchema>
export type QuestionType = Question['type']

export const KNOWN_QUESTION_KEYS: Record<QuestionType, readonly string[]> = {
  mc: [
    'id',
    'type',
    'chapter',
    'difficulty',
    'question',
    'answers',
    'correct',
    'hint',
    'explanation',
    'image',
    'source',
  ],
  numeric: [
    'id',
    'type',
    'chapter',
    'difficulty',
    'question',
    'solution',
    'unit',
    'tolerance',
    'hint',
    'explanation',
    'image',
    'source',
  ],
}

/** Envelope of a question file. The questions themselves are validated one by one. */
export const questionFileSchema = z.object({
  subject: text('subject'),
  version: z
    .number({ error: '„version“ muss eine ganze Zahl ab 1 sein.' })
    .int({ error: '„version“ muss eine ganze Zahl ab 1 sein.' })
    .min(1, { error: '„version“ muss eine ganze Zahl ab 1 sein.' }),
  questions: z.array(z.unknown(), { error: '„questions“ muss eine Liste von Fragen sein.' }),
})

const isoDate = /^\d{4}-\d{2}-\d{2}$/

export const subjectSchema = z.object({
  id: z.string({ error: '„id“ muss ein Text sein.' }).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    error: '„id“ darf nur Kleinbuchstaben, Ziffern und Bindestriche enthalten (z. B. "statik").',
  }),
  name: text('name'),
  examThisTerm: z.boolean({ error: '„examThisTerm“ muss true oder false sein.' }),
  examDate: z
    .string({ error: '„examDate“ muss ein Datum im Format JJJJ-MM-TT oder null sein.' })
    .regex(isoDate, { error: '„examDate“ muss ein Datum im Format JJJJ-MM-TT sein, z. B. "2027-02-10".' })
    .refine((v) => !Number.isNaN(Date.parse(v)), { error: '„examDate“ ist kein gültiges Datum.' })
    .nullish()
    .transform((v) => v ?? null),
})

export const subjectsFileSchema = z.array(subjectSchema, {
  error: 'subjects.json muss eine Liste von Fächern sein: [ { "id": …, "name": … }, … ]',
})

export type Subject = z.output<typeof subjectSchema>
