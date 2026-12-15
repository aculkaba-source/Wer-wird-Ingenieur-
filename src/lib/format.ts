const dateTime = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' })

export const formatDateTime = (iso: string): string => dateTime.format(new Date(iso))

export const pluralize = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** 0.42 → "42 %" */
export const percentOf = (value: number): string => `${Math.round(value * 100)} %`
