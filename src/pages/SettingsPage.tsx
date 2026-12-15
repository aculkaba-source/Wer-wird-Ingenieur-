import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Check, ChevronLeft, Info, Settings as SettingsIcon, Volume } from '../components/icons.tsx'
import { useAppData } from '../data/useAppData.ts'
import { useSettings } from '../data/useSettings.ts'
import { useSoundEnabled } from '../data/useSound.ts'
import { useToday } from '../data/useProgress.ts'
import { updateSettings } from '../db/repo.ts'
import { DEFAULT_GRADE_SCALE, formatGrade, GRADES, isValidGradeScale, MINUTE_OPTIONS } from '../lib/exam.ts'
import { examCountdown } from '../lib/motivation.ts'
import { formatNumber } from '../lib/numbers.ts'
import { isStandalone } from '../lib/install.ts'
import { NEW_PER_DAY_MAX, NEW_PER_DAY_MIN, type Settings } from '../lib/settings.ts'
import { playSound, setSoundEnabled } from '../lib/sound.ts'
import { useSync } from '../sync/useSync.ts'

const save = (change: Partial<Settings>) => {
  updateSettings(change).catch((e: unknown) => console.error(e))
}

export function SettingsPage() {
  const settings = useSettings()
  const { status } = useSync()
  const signedIn = status !== 'disabled' && status !== 'signedOut' && status !== 'starting'

  return (
    <main className="safe-page mx-auto max-w-2xl">
      <Link to="/" className="link-back">
        <ChevronLeft size={18} /> Startseite
      </Link>
      <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
        <SettingsIcon size={28} className="text-slate-500" /> Einstellungen
      </h1>
      <p className="mt-1 text-slate-500 dark:text-slate-400">
        Änderungen werden sofort gespeichert
        {signedIn ? ' und mit deinen anderen Geräten synchronisiert.' : '.'}
      </p>

      {!settings ? (
        <p className="mt-6 text-slate-500" role="status">
          Wird geladen …
        </p>
      ) : (
        <>
          <Section title="Lernmodus">
            <NewPerDay value={settings.newPerDay} />
          </Section>
          <Section title="Prüfungstermine">
            <ExamDates dates={settings.examDates} />
          </Section>
          <Section title="Prüfungssimulation">
            <Minutes value={settings.examMinutesPerQuestion} />
            {/* a new editor when the stored scale changes (e.g. on another device) */}
            <GradeScale key={settings.gradeScale.join(',')} value={settings.gradeScale} />
          </Section>
        </>
      )}
      <Section title="Töne">
        <SoundSetting />
      </Section>
      <AppInfo />
    </main>
  )
}

function SoundSetting() {
  const enabled = useSoundEnabled()
  return (
    <div className="space-y-3">
      <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
        <span>
          <span className="flex items-center gap-2 font-medium">
            <Volume size={18} className="text-slate-500" /> Töne abspielen
          </span>
          <span className="block text-sm text-slate-500 dark:text-slate-400">
            Dezente eigene Töne beim Einloggen, bei richtigen und falschen Antworten, Jokern und Abzeichen. Gilt nur für
            dieses Gerät.
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="peer sr-only"
          checked={enabled}
          onChange={(e) => {
            setSoundEnabled(e.target.checked)
            if (e.target.checked) playSound('right')
          }}
        />
        <span
          aria-hidden="true"
          className="relative h-8 w-14 shrink-0 rounded-full bg-slate-300 transition peer-checked:bg-accent-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-500 after:absolute after:top-1 after:left-1 after:size-6 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-6 dark:bg-slate-700 dark:peer-checked:bg-accent-500"
        />
      </label>
      {enabled && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-500 dark:text-slate-400">Probehören:</span>
          {(
            [
              ['right', 'Richtig'],
              ['wrong', 'Falsch'],
              ['joker', 'Joker'],
              ['win', 'Gewinn'],
            ] as const
          ).map(([name, label]) => (
            <button
              key={name}
              type="button"
              className="chip border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              onClick={() => playSound(name)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {enabled && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Nichts zu hören? Lauter stellen – auf dem iPhone bleibt es stumm, solange der Stummschalter an ist.
        </p>
      )}
    </div>
  )
}

const buildDate = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' })

function AppInfo() {
  const installed = isStandalone()
  return (
    <section
      className="mt-8 flex items-start gap-3 px-1 text-sm text-slate-500 dark:text-slate-400"
      aria-label="Über die App"
    >
      <Info size={18} className="mt-0.5 shrink-0" />
      <p>
        Version {__APP_VERSION__} vom {buildDate.format(new Date(__BUILD_DATE__))}
        <br />
        {installed ? 'Läuft als App vom Home-Bildschirm.' : 'Läuft im Browser.'} Fragen und App funktionieren nach dem
        ersten Start auch offline.
      </p>
    </section>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card mt-6 space-y-6" aria-label={title}>
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  )
}

function NewPerDay({ value }: { value: number }) {
  const change = (v: number) => save({ newPerDay: Math.min(NEW_PER_DAY_MAX, Math.max(NEW_PER_DAY_MIN, v)) })
  return (
    <div>
      <p id="new-per-day" className="font-medium">
        Neue Fragen pro Tag und Fach
      </p>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        So viele neue Fragen bringt der Lernmodus höchstens pro Tag. Fällige Fragen kommen immer dazu.
      </p>
      <div className="mt-3 flex items-center gap-3" role="group" aria-labelledby="new-per-day">
        <button
          type="button"
          className="btn-secondary size-12 px-0 text-2xl"
          aria-label="Weniger"
          disabled={value <= NEW_PER_DAY_MIN}
          onClick={() => change(value - (value > 20 ? 5 : 1))}
        >
          −
        </button>
        <output className="min-w-12 text-center text-2xl font-bold tabular-nums" aria-live="polite">
          {value}
        </output>
        <button
          type="button"
          className="btn-secondary size-12 px-0 text-2xl"
          aria-label="Mehr"
          disabled={value >= NEW_PER_DAY_MAX}
          onClick={() => change(value + (value >= 20 ? 5 : 1))}
        >
          +
        </button>
        {value !== 15 && (
          <button
            type="button"
            className="text-sm font-medium text-accent-700 dark:text-accent-300"
            onClick={() => change(15)}
          >
            Standard (15)
          </button>
        )}
      </div>
    </div>
  )
}

function Minutes({ value }: { value: number }) {
  return (
    <div>
      <p id="minutes" className="font-medium">
        Zeit pro Frage
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby="minutes">
        {MINUTE_OPTIONS.map((m) => {
          const active = m === value
          return (
            <button
              key={m}
              type="button"
              aria-pressed={active}
              onClick={() => save({ examMinutesPerQuestion: m })}
              className={`chip ${
                active
                  ? 'border-accent-600 bg-accent-600 text-white dark:border-accent-500 dark:bg-accent-500'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {active && <Check size={16} />}
              {formatNumber(m)} min
            </button>
          )
        })}
      </div>
    </div>
  )
}

function GradeScale({ value }: { value: number[] }) {
  const [draft, setDraft] = useState(() => value.map(String))

  const numbers = draft.map((d) => Number(d.replace(',', '.')))
  const valid = isValidGradeScale(numbers)
  const changed = numbers.some((n, i) => n !== value[i])
  const isDefault = value.every((v, i) => v === DEFAULT_GRADE_SCALE[i])

  return (
    <div>
      <p className="font-medium">Notenschlüssel</p>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Mindestprozent für jede Note. Darunter gibt es eine 5,0.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {GRADES.map((grade, i) => (
          <label
            key={grade}
            className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 dark:bg-slate-800/60"
          >
            <span className="font-semibold tabular-nums">{formatGrade(grade)}</span>
            <span className="flex items-center gap-1">
              <span className="text-slate-500">≥</span>
              <input
                type="text"
                inputMode="decimal"
                value={draft[i]}
                aria-label={`Mindestprozent für Note ${formatGrade(grade)}`}
                onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? e.target.value : x)))}
                className="w-12 rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-right tabular-nums dark:border-slate-700 dark:bg-slate-900"
              />
              <span className="text-slate-500">%</span>
            </span>
          </label>
        ))}
      </div>
      {!valid && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-600 dark:text-red-400">
          Die Werte müssen zwischen 0 und 100 liegen und von 1,0 nach 4,0 kleiner werden.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          className="btn-primary"
          disabled={!valid || !changed}
          onClick={() => save({ gradeScale: numbers })}
        >
          Notenschlüssel speichern
        </button>
        {(!isDefault || changed) && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setDraft(DEFAULT_GRADE_SCALE.map(String))
              save({ gradeScale: [...DEFAULT_GRADE_SCALE] })
            }}
          >
            Standard wiederherstellen
          </button>
        )}
      </div>
    </div>
  )
}

function ExamDates({ dates }: { dates: Record<string, string> }) {
  const { data } = useAppData()
  const today = useToday()
  const setDate = (id: string, date: string) => {
    const next = { ...dates }
    if (date) next[id] = date
    else delete next[id]
    save({ examDates: next })
  }
  return (
    <div>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Mit Termin zeigen die Startseite und die Fachseite, wie viele Tage es noch bis zur Prüfung sind.
      </p>
      <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
        {data.subjects.map(({ subject }) => {
          const own = dates[subject.id]
          const value = own ?? subject.examDate ?? ''
          const countdown = examCountdown(value || null, today)
          return (
            <li key={subject.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <label htmlFor={`exam-${subject.id}`} className="min-w-0">
                <span className="block font-medium">{subject.name}</span>
                <span className="block text-sm text-slate-500 dark:text-slate-400">
                  {countdown?.text ?? (value ? 'Prüfung vorbei' : 'Kein Termin')}
                  {!own && subject.examDate && ' · aus subjects.json'}
                </span>
              </label>
              <span className="flex items-center gap-2">
                <input
                  id={`exam-${subject.id}`}
                  type="date"
                  value={value}
                  onChange={(e) => setDate(subject.id, e.target.value)}
                  className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
                />
                {own && (
                  <button
                    type="button"
                    className="min-h-11 rounded-lg px-2 text-sm font-medium text-accent-700 dark:text-accent-300"
                    onClick={() => setDate(subject.id, '')}
                  >
                    Entfernen
                  </button>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
