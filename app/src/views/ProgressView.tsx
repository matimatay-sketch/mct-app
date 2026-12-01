import { useMemo, useState } from 'react'
import type { CasEntry, Worry } from '../lib/db'
import { buildBuckets, parseIso } from '../lib/stats'
import LineChart from '../components/LineChart'
import BarChart from '../components/BarChart'

interface Props {
  worries: Worry[]
  cas: CasEntry[]
}

const PERIODS = [
  { days: 14, size: 1, label: '2 uger' },
  { days: 28, size: 1, label: '4 uger' },
  { days: 84, size: 7, label: '12 uger' },
] as const

const PERIOD_KEY = 'mct.progressPeriod'

const SERIES = [
  { key: 'worry', label: 'Bekymring/grubleri', short: 'B', color: 'var(--series-1)' },
  { key: 'threat', label: 'Trusselsmonitorering', short: 'T', color: 'var(--series-2)' },
  { key: 'coping', label: 'Uhensigtsmæssig mestring', short: 'M', color: 'var(--series-3)' },
] as const

function readPeriod(): number {
  try {
    const v = Number(localStorage.getItem(PERIOD_KEY))
    return PERIODS.some((p) => p.days === v) ? v : 28
  } catch {
    return 28
  }
}

export default function ProgressView({ worries, cas }: Props) {
  const [days, setDays] = useState(readPeriod)
  const period = PERIODS.find((p) => p.days === days) ?? PERIODS[1]
  const weekly = period.size > 1

  const buckets = useMemo(() => buildBuckets(worries, cas, period.days, period.size), [worries, cas, period])
  const labels = buckets.map((b) => b.label)
  const axisLabels = buckets.map((b) => b.axisLabel)

  const postponed = buckets.reduce((n, b) => n + b.postponed, 0)
  const casDays = buckets.reduce((n, b) => n + b.casDays, 0)
  const fromTs = parseIso(buckets[0].start).getTime()
  const released = worries.filter((w) => w.status === 'released' && (w.resolvedAt ?? 0) >= fromTs).length
  const hasCas = buckets.some((b) => b.worry != null)

  const choose = (d: number) => {
    setDays(d)
    try {
      localStorage.setItem(PERIOD_KEY, String(d))
    } catch {
      /* ignore */
    }
  }

  return (
    <section>
      <h1>Udvikling</h1>
      <p className="lead">Et roligt overblik over, hvordan det går. Udsving fra dag til dag er helt normale.</p>

      <div className="segmented" role="radiogroup" aria-label="Periode">
        {PERIODS.map((p) => (
          <button
            key={p.days}
            role="radio"
            aria-checked={p.days === days}
            className={p.days === days ? 'active' : ''}
            onClick={() => choose(p.days)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="tiles">
        <div className="tile">
          <div className="tile-label">Udsatte bekymringer</div>
          <div className="tile-value">{postponed}</div>
        </div>
        <div className="tile">
          <div className="tile-label">Sluppet</div>
          <div className="tile-value">{released}</div>
        </div>
        <div className="tile">
          <div className="tile-label">Dage med CAS</div>
          <div className="tile-value">
            {casDays}
            <span className="tile-of"> / {period.days}</span>
          </div>
        </div>
      </div>

      <div className="card viz">
        <h2>CAS{weekly ? ' – ugegennemsnit' : ''}</h2>
        <p className="viz-sub">Andel af tiden, 0–100 %</p>
        {hasCas ? (
          <>
            <ul className="legend">
              {SERIES.map((s) => (
                <li key={s.key}>
                  <span className="swatch line-swatch" style={{ background: s.color }} />
                  {s.label}
                </li>
              ))}
            </ul>
            <LineChart
              labels={labels}
              axisLabels={axisLabels}
              max={100}
              unit=" %"
              ariaLabel={`CAS-scorer de seneste ${period.label}`}
              series={SERIES.map((s) => ({ key: s.key, label: s.label, color: s.color, values: buckets.map((b) => b[s.key]) }))}
            />
          </>
        ) : (
          <p className="muted-text empty">Ingen CAS-registreringer i perioden endnu.</p>
        )}
      </div>

      <div className="card viz">
        <h2>Udsatte bekymringer{weekly ? ' pr. uge' : ' pr. dag'}</h2>
        <p className="viz-sub">Antal noter gemt til bekymringstiden</p>
        {postponed > 0 ? (
          <BarChart
            labels={labels}
            axisLabels={axisLabels}
            values={buckets.map((b) => b.postponed)}
            valueLabel={(v) => (v === 1 ? '1 bekymring' : `${v} bekymringer`)}
            ariaLabel={`Udsatte bekymringer de seneste ${period.label}`}
          />
        ) : (
          <p className="muted-text empty">Ingen udsatte bekymringer i perioden.</p>
        )}
      </div>

      <details className="history">
        <summary>Vis som tabel</summary>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{weekly ? 'Uge' : 'Dato'}</th>
                {SERIES.map((s) => (
                  <th scope="col" key={s.key} title={s.label}>
                    {s.short}
                  </th>
                ))}
                <th scope="col">Udsat</th>
              </tr>
            </thead>
            <tbody>
              {[...buckets].reverse().map((b) => (
                <tr key={b.start}>
                  <th scope="row">{b.label}</th>
                  {SERIES.map((s) => (
                    <td key={s.key}>{b[s.key] ?? '–'}</td>
                  ))}
                  <td>{b.postponed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted-text small">B = bekymring/grubleri · T = trusselsmonitorering · M = mestring</p>
      </details>
    </section>
  )
}
