import { DEFAULT_GRADE_SCALE, DEFAULT_MINUTES_PER_QUESTION, isValidGradeScale } from './exam.ts'

/** The settings page (stored in user_stats.settings and synced with the account). */
export interface Settings {
  /** new questions per subject and day in the Lernmodus */
  newPerDay: number
  /** time limit of the Prüfungssimulation */
  examMinutesPerQuestion: number
  /** minimum percentage per grade, see GRADES in exam.ts */
  gradeScale: number[]
  /** exam dates entered in the app ("YYYY-MM-DD"); they take precedence over subjects.json */
  examDates: Record<string, string>
}

export const NEW_PER_DAY_MIN = 1
export const NEW_PER_DAY_MAX = 100
export const MINUTES_MIN = 0.5
export const MINUTES_MAX = 10

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 15,
  examMinutesPerQuestion: DEFAULT_MINUTES_PER_QUESTION,
  gradeScale: [...DEFAULT_GRADE_SCALE],
  examDates: {},
}

const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

const inRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

/**
 * The settings with every missing or broken value replaced by its default, so a damaged or
 * older stored object (e.g. from another device) never breaks the app.
 */
export function normalizeSettings(stored: unknown): Settings {
  const s = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<string, unknown>
  const dates = typeof s.examDates === 'object' && s.examDates !== null ? s.examDates : {}
  return {
    newPerDay: inRange(s.newPerDay, NEW_PER_DAY_MIN, NEW_PER_DAY_MAX)
      ? Math.round(s.newPerDay)
      : DEFAULT_SETTINGS.newPerDay,
    examMinutesPerQuestion: inRange(s.examMinutesPerQuestion, MINUTES_MIN, MINUTES_MAX)
      ? s.examMinutesPerQuestion
      : DEFAULT_SETTINGS.examMinutesPerQuestion,
    gradeScale: isValidGradeScale(s.gradeScale) ? [...s.gradeScale] : [...DEFAULT_GRADE_SCALE],
    examDates: Object.fromEntries(Object.entries(dates).filter((e): e is [string, string] => isDay(e[1]))),
  }
}
