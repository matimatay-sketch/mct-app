const timeFmt = new Intl.DateTimeFormat('da-DK', { hour: '2-digit', minute: '2-digit' })
const dayFmt = new Intl.DateTimeFormat('da-DK', { weekday: 'long', day: 'numeric', month: 'long' })

export function formatWhen(ts: number): string {
  const d = new Date(ts)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  if (same(d, today)) return `i dag kl. ${timeFmt.format(d)}`
  if (same(d, yesterday)) return `i går kl. ${timeFmt.format(d)}`
  return `${dayFmt.format(d)} kl. ${timeFmt.format(d)}`
}

/** Næste forekomst af "HH:MM" (i dag eller i morgen). */
export function nextOccurrence(hhmm: string, now = new Date()): Date {
  const [h, m] = hhmm.split(':').map(Number)
  const t = new Date(now)
  t.setHours(h, m, 0, 0)
  if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1)
  return t
}

/** Er vi inden for dagens bekymringstid? */
export function isWorryTimeNow(hhmm: string, minutes: number, now = new Date()): boolean {
  const [h, m] = hhmm.split(':').map(Number)
  const start = new Date(now)
  start.setHours(h, m, 0, 0)
  const diff = now.getTime() - start.getTime()
  return diff >= 0 && diff < minutes * 60_000
}

export function describeNext(hhmm: string, now = new Date()): string {
  const next = nextOccurrence(hhmm, now)
  const isToday = next.toDateString() === now.toDateString()
  return `${isToday ? 'i dag' : 'i morgen'} kl. ${hhmm.replace(':', '.')}`
}

export function mmss(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Lokal dato som "YYYY-MM-DD" */
export function isoDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function formatIsoDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const today = isoDate()
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (iso === today) return 'I dag'
  if (iso === isoDate(yesterday)) return 'I går'
  const s = dayFmt.format(date)
  return s.charAt(0).toUpperCase() + s.slice(1)
}
