import { useState } from 'react'
import { useWidth } from './useWidth'

interface Props {
  labels: string[]
  /** korte etiketter til x-aksen (standard: labels) */
  axisLabels?: string[]
  values: number[]
  valueLabel: (v: number) => string
  ariaLabel: string
}

const H = 160
const M = { top: 12, right: 8, bottom: 24, left: 30 }

function niceMax(v: number) {
  if (v <= 4) return 4
  const step = Math.ceil(v / 4)
  return step * 4
}

export default function BarChart({ labels, axisLabels = labels, values, valueLabel, ariaLabel }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const n = values.length
  const iw = Math.max(0, width - M.left - M.right)
  const ih = H - M.top - M.bottom
  const max = niceMax(Math.max(0, ...values))
  const band = n ? iw / n : 0
  const bw = Math.max(2, Math.min(24, band - 2))
  const cx = (i: number) => M.left + band * i + band / 2
  const y = (v: number) => M.top + ih - (v / max) * ih
  const ticks = [0, max / 2, max]
  const xLabelIdx = n <= 1 ? [0] : [0, Math.floor((n - 1) / 2), n - 1]

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((e.clientX - rect.left - M.left) / band)
    setHover(i >= 0 && i < n ? i : null)
  }

  /** søjle med 4 px afrundet top, firkantet mod basislinjen */
  const bar = (i: number, v: number) => {
    const x0 = cx(i) - bw / 2
    const top = y(v)
    const base = M.top + ih
    const r = Math.min(4, bw / 2, base - top)
    return `M${x0},${base} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + bw - r} Q${x0 + bw},${top} ${x0 + bw},${top + r} V${base} Z`
  }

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
              x={i === 0 ? M.left : i === n - 1 ? M.left + iw : cx(i)}
              y={H - 6}
              textAnchor={n <= 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
            >
              {axisLabels[i]}
            </text>
          ))}
          {hover != null && <rect className="hover-band" x={M.left + band * hover} y={M.top} width={band} height={ih} />}
          {values.map((v, i) => (v > 0 ? <path key={i} className="bar" d={bar(i, v)} /> : null))}
        </svg>
      )}
      {hover != null && width > 0 && (
        <div className="tooltip" style={{ left: Math.max(70, Math.min(width - 70, cx(hover))) }}>
          <div className="tooltip-title">{labels[hover]}</div>
          <div className="tooltip-row">
            <strong>{valueLabel(values[hover])}</strong>
          </div>
        </div>
      )}
    </div>
  )
}
