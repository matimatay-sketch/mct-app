import type { CasEntry, Worry } from './db'
import { isoDate } from './time'

export interface Bucket {
  /** første dato i spandet (YYYY-MM-DD) */
  start: string
  /** sidste dato i spandet */
  end: string
  label: string
  /** kort etiket til aksen */
  axisLabel: string
  worry: number | null
  threat: number | null
  coping: number | null
  /** antal bekymringer noteret i perioden */
  postponed: number
  /** antal dage med CAS-registrering */
  casDays: number
}

const shortFmt = new Intl.DateTimeFormat('da-DK', { day: 'numeric', month: 'short' })

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function shortDate(iso: string): string {
  return shortFmt.format(parseIso(iso)).replace('.', '')
}

const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null)

/**
 * Inddel de seneste `days` dage (til og med i dag) i spand á `size` dage.
 * Spandene flugter med i dag, så det sidste spand altid slutter i dag.
 */
export function buildBuckets(worries: Worry[], cas: CasEntry[], days: number, size: number, today = new Date()): Bucket[] {
  const casByDate = new Map(cas.map((c) => [c.date, c]))
  const worriesByDate = new Map<string, number>()
  for (const w of worries) {
    const d = isoDate(new Date(w.createdAt))
    worriesByDate.set(d, (worriesByDate.get(d) ?? 0) + 1)
  }

  const dates: string[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
    dates.push(isoDate(d))
  }

  const buckets: Bucket[] = []
  for (let i = 0; i < dates.length; i += size) {
    const slice = dates.slice(i, i + size)
    const entries = slice.map((d) => casByDate.get(d)).filter((e): e is CasEntry => !!e)
    const start = slice[0]
    const end = slice[slice.length - 1]
    buckets.push({
      start,
      end,
      label: size === 1 ? shortDate(start) : `${shortDate(start)}–${shortDate(end)}`,
      axisLabel: shortDate(start),
      worry: mean(entries.map((e) => e.worry)),
      threat: mean(entries.map((e) => e.threat)),
      coping: mean(entries.map((e) => e.coping)),
      postponed: slice.reduce((n, d) => n + (worriesByDate.get(d) ?? 0), 0),
      casDays: entries.length,
    })
  }
  return buckets
}
