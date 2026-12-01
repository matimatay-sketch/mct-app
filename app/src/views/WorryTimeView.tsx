import { useEffect, useState } from 'react'
import { deleteWorry, reopenWorry, resolveWorry, type Settings, type Worry } from '../lib/db'
import { describeNext, formatWhen, isWorryTimeNow, mmss } from '../lib/time'

interface Props {
  worries: Worry[]
  settings: Settings
  onChange: () => void
}

const SESSION_KEY = 'mct.worrySessionEnd'

function readSessionEnd(): number | null {
  try {
    const v = Number(localStorage.getItem(SESSION_KEY))
    return v > Date.now() ? v : null
  } catch {
    return null
  }
}

function writeSessionEnd(v: number | null) {
  try {
    if (v) localStorage.setItem(SESSION_KEY, String(v))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}

const STATUS_LABEL = { released: 'Sluppet', reviewed: 'Gennemgået' } as const

export default function WorryTimeView({ worries, settings, onChange }: Props) {
  const [endAt, setEndAt] = useState<number | null>(readSessionEnd)
  const [now, setNow] = useState(() => Date.now())
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    if (!endAt) return
    const i = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= endAt) {
        setEndAt(null)
        writeSessionEnd(null)
        setFinished(true)
      }
    }, 1000)
    return () => clearInterval(i)
  }, [endAt])

  const start = () => {
    const end = Date.now() + settings.worryDuration * 60_000
    writeSessionEnd(end)
    setEndAt(end)
    setNow(Date.now())
    setFinished(false)
  }

  const stop = () => {
    writeSessionEnd(null)
    setEndAt(null)
    setFinished(true)
  }

  const act = async (fn: () => Promise<void>) => {
    await fn()
    onChange()
  }

  const pending = worries.filter((w) => w.status === 'pending')
  const done = worries.filter((w) => w.status !== 'pending')
  const scheduled = isWorryTimeNow(settings.worryTime, settings.worryDuration)

  return (
    <section>
      <h1>Bekymringstid</h1>

      {endAt ? (
        <div className="card timer" aria-live="off">
          <div className="timer-value">{mmss((endAt - now) / 1000)}</div>
          <p className="muted-text">Gå de udsatte tanker igennem. Mange vil ikke længere føles vigtige.</p>
          <button onClick={stop}>Afslut nu</button>
        </div>
      ) : finished ? (
        <div className="card">
          <p>
            <strong>Bekymringstiden er slut.</strong> Det, der er tilbage, kan vente til næste gang. Vend
            opmærksomheden mod det, du er i gang med.
          </p>
          <button onClick={() => setFinished(false)}>OK</button>
        </div>
      ) : (
        <div className="card">
          <p>
            {scheduled ? (
              <>Det er din planlagte bekymringstid nu.</>
            ) : (
              <>
                Din faste bekymringstid er <strong>{describeNext(settings.worryTime)}</strong>.
              </>
            )}{' '}
            Du kan bruge op til {settings.worryDuration} minutter – du behøver ikke bruge dem alle.
          </p>
          <button className="primary" onClick={start} disabled={pending.length === 0}>
            Start bekymringstid ({settings.worryDuration} min)
          </button>
        </div>
      )}

      <h2>Udsatte bekymringer</h2>
      {pending.length === 0 ? (
        <p className="muted-text">Ingen udsatte bekymringer. Godt gået med at lade dem ligge.</p>
      ) : (
        <ul className="worry-list">
          {pending.map((w) => (
            <li key={w.id} className="card worry">
              <p className="worry-text">{w.text}</p>
              <p className="meta">Gemt {formatWhen(w.createdAt)}</p>
              <div className="actions">
                <button onClick={() => act(() => resolveWorry(w.id, 'released'))} title="Den føles ikke vigtig længere">
                  Slip den
                </button>
                <button onClick={() => act(() => resolveWorry(w.id, 'reviewed'))} title="Jeg har brugt tid på den">
                  Gennemgået
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <details className="history">
          <summary>Tidligere ({done.length})</summary>
          <ul className="worry-list">
            {done.map((w) => (
              <li key={w.id} className="card worry done">
                <p className="worry-text">{w.text}</p>
                <p className="meta">
                  {STATUS_LABEL[w.status as keyof typeof STATUS_LABEL]} {w.resolvedAt ? formatWhen(w.resolvedAt) : ''}
                </p>
                <div className="actions">
                  <button className="link" onClick={() => act(() => reopenWorry(w.id))}>
                    Udsæt igen
                  </button>
                  <button
                    className="link danger"
                    onClick={() => {
                      if (confirm('Slet denne note permanent?')) act(() => deleteWorry(w.id))
                    }}
                  >
                    Slet
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
