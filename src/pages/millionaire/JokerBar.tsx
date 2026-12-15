import { Phone, Users } from '../../components/icons.tsx'
import type { JokerKind } from '../../lib/jokers.ts'

interface JokerBarProps {
  available: Record<JokerKind, boolean>
  enabled: boolean
  isNumeric: boolean
  onUse: (joker: JokerKind) => void
}

export function JokerBar({ available, enabled, isNumeric, onUse }: JokerBarProps) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Joker">
      <JokerButton
        label="50:50"
        title={
          isNumeric && available.fiftyFifty
            ? '50:50 – bei Rechenaufgaben nicht möglich'
            : '50:50 – entfernt zwei falsche Antworten'
        }
        used={!available.fiftyFifty}
        unavailable={isNumeric && available.fiftyFifty}
        disabled={!enabled || !available.fiftyFifty || isNumeric}
        onClick={() => onUse('fiftyFifty')}
      >
        <span className="text-[0.95rem] tracking-tight">50:50</span>
      </JokerButton>
      <JokerButton
        label="Publikumsjoker"
        title="Publikumsjoker – das Publikum stimmt ab"
        used={!available.audience}
        disabled={!enabled || !available.audience}
        onClick={() => onUse('audience')}
      >
        <Users size={22} />
      </JokerButton>
      <JokerButton
        label="Telefonjoker"
        title="Telefonjoker – ein Tipp zur Frage"
        used={!available.phone}
        disabled={!enabled || !available.phone}
        onClick={() => onUse('phone')}
      >
        <Phone size={20} />
      </JokerButton>
    </div>
  )
}

interface JokerButtonProps {
  label: string
  title: string
  used: boolean
  unavailable?: boolean
  disabled: boolean
  onClick: () => void
  children: React.ReactNode
}

function JokerButton({ label, title, used, unavailable, disabled, onClick, children }: JokerButtonProps) {
  return (
    <button
      type="button"
      className="joker"
      aria-label={used ? `${label} (verbraucht)` : label}
      title={title}
      data-used={used}
      data-unavailable={unavailable ?? false}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      {used && (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 64 48"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M14 8 50 40M50 8 14 40" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )}
    </button>
  )
}
