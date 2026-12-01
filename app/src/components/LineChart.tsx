import { useState } from 'react'
import { useWidth } from './useWidth'

export interface LineSeries {
  key: string
  label: string
  /** CSS-farve (custom property) */
  color: string
  values: (number | null)[]
}

interface Props {
  labels: string[]
  /** korte etiketter til x-aksen (standard: labels) */
  axisLabels?: string[]
  series: LineSeries[]
  /** fast y-maks (fx 100) */
  max: number
  unit?: string
  ariaLabel: string
}

const H = 200
const M = { top: 12, right: 34, bottom: 24, left: 30 }

export default function LineChart({ labels, axisLabels = labels, series, max, unit = '', ariaLabel }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const n = labels.length
  const iw = Math.max(0, width - M.left - M.right)
  const ih = H - M.top - M.bottom
  const x = (i: number) => M.left + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v: number) => M.top + ih - (v / max) * ih
  const ticks = [0, 25, 50, 75, 100].filter((t) => t <= max)

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - rect.left
    const i = n <= 1 ? 0 : Math.round(((px - M.left) / iw) * (n - 1))
    setHover(Math.max(0, Math.min(n - 1, i)))
  }

  // Direkte etiketter: seneste værdi for hver serie, skubbet fra hinanden lodret
  const ends = series
    .map((s) => {
      let i = s.values.length - 1
      while (i >= 0 && s.values[i] == null) i--
      return i >= 0 ? { s, i, v: s.values[i] as number, ly: y(s.values[i] as number) } : null
    })
    .filter((e): e is NonNullable<typeof e> => !!e)
    .sort((a, b) => a.ly - b.ly)
  for (let k = 1; k < ends.length; k++) {
    if (ends[k].ly - ends[k - 1].ly < 13) ends[k].ly = ends[k - 1].ly + 13
  }

  const xLabelIdx = n <= 1 ? [0] : [0, Math.floor((n - 1) / 2), n - 1]

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={ariaLabel}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={M.left} x2={M.left + iw} y1={y(t)} y2={y(t)} />
              <text className="axis" x={M.left - 6} y={y(t)} dy="0.32em" textAnchor="end">
                {t}
              </text>
            </g>
          ))}
          {xLabelIdx.map((i) => (
            <text
              key={i}
              className="axis"
              x={x(i)}
              y={H - 6}
              textAnchor={n <= 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
            >
              {axisLabels[i]}
            </text>
          ))}

          {hover != null && <line className="crosshair" x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + ih} />}

          {series.map((s) => {
            // forbind de registrerede punkter; dage uden registrering springes over
            const pts = s.values.flatMap((v, i) => (v == null ? [] : [[x(i), y(v)] as [number, number]]))
            return (
              <g key={s.key} style={{ color: s.color }}>
                {pts.length > 1 && <polyline className="line" points={pts.map((p) => p.join(',')).join(' ')} />}
                {hover != null && s.values[hover] != null && (
                  <circle className="dot" cx={x(hover)} cy={y(s.values[hover] as number)} r={5} />
                )}
              </g>
            )
          })}

          {ends.map((e) => (
            <g key={e.s.key}>
              {hover == null && <circle className="dot" style={{ color: e.s.color }} cx={x(e.i)} cy={y(e.v)} r={4} />}
              <text className="end-label" x={M.left + iw + 8} y={e.ly} dy="0.32em">
                {e.v}
              </text>
            </g>
          ))}
        </svg>
      )}
      {hover != null && width > 0 && (
        <div className="tooltip" style={{ left: Math.max(70, Math.min(width - 70, x(hover))) }}>
          <div className="tooltip-title">{labels[hover]}</div>
          {series.every((s) => s.values[hover] == null) ? (
            <div className="tooltip-row muted-text">Ingen registrering</div>
          ) : series.map((s) => (
            <div key={s.key} className="tooltip-row">
              <span className="swatch" style={{ background: s.color }} />
              <span>{s.label}</span>
              <strong>{s.values[hover] == null ? '–' : `${s.values[hover]}${unit}`}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
