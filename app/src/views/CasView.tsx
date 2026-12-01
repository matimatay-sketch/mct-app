import { useEffect, useState } from 'react'
import { deleteCas, getCas, saveCas, type CasEntry } from '../lib/db'
import { formatIsoDate, isoDate } from '../lib/time'

interface Props {
  entries: CasEntry[]
  onChange: () => void
}

type Key = 'worry' | 'threat' | 'coping'

const ITEMS: { key: Key; title: string; help: string }[] = [
  {
    key: 'worry',
    title: 'Bekymring og grubleri',
    help: 'Hvor stor en del af dagen gik med at bekymre dig, gruble eller tænke de samme tanker igen og igen?',
  },
  {
    key: 'threat',
    title: 'Trusselsmonitorering',
    help: 'Hvor meget holdt du øje med mulige farer – fx kropslige symptomer, andres reaktioner eller tegn på, at noget er galt?',
  },
  {
    key: 'coping',
    title: 'Uhensigtsmæssig mestring',
    help: 'Hvor meget forsøgte du at styre tankerne eller følelserne – fx ved at undgå, tjekke, søge beroligelse, skubbe tanker væk eller dulme?',
  },
]

const EMPTY = { worry: 0, threat: 0, coping: 0, note: '' }

export default function CasView({ entries, onChange }: Props) {
  const today = isoDate()
  const [date, setDate] = useState(today)
  const [values, setValues] = useState(EMPTY)
  const [exists, setExists] = useState(false)
  const [savedMsg, setSavedMsg] = useState(false)

  useEffect(() => {
    let alive = true
    getCas(date).then((e) => {
      if (!alive) return
      setValues(e ? { worry: e.worry, threat: e.threat, coping: e.coping, note: e.note ?? '' } : EMPTY)
      setExists(!!e)
      setSavedMsg(false)
    })
    return () => {
      alive = false
    }
  }, [date])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    await saveCas({ date, ...values })
    setExists(true)
    setSavedMsg(true)
    onChange()
  }

  const remove = async () => {
    if (!confirm(`Slet registreringen for ${formatIsoDate(date).toLowerCase()}?`)) return
    await deleteCas(date)
    setValues(EMPTY)
    setExists(false)
    setSavedMsg(false)
    onChange()
  }

  return (
    <section>
      <h1>CAS-registrering</h1>
      <p className="lead">
        Et kort kig tilbage på dagen. Angiv omtrent hvor meget af tiden (0–100 %). Der er ingen rigtige svar – det
        handler om at lægge mærke til mønstre.
      </p>

      <form className="card form" onSubmit={save}>
        <label>
          Dato
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => e.target.value && setDate(e.target.value)}
          />
        </label>

        {ITEMS.map((it) => (
          <div className="scale" key={it.key}>
            <div className="scale-head">
              <label htmlFor={`cas-${it.key}`}>{it.title}</label>
              <output htmlFor={`cas-${it.key}`}>{values[it.key]} %</output>
            </div>
            <p className="scale-help">{it.help}</p>
            <input
              id={`cas-${it.key}`}
              type="range"
              min={0}
              max={100}
              step={5}
              value={values[it.key]}
              onChange={(e) => {
                setValues((v) => ({ ...v, [it.key]: Number(e.target.value) }))
                setSavedMsg(false)
              }}
            />
            <div className="scale-ends" aria-hidden="true">
              <span>Slet ikke</span>
              <span>Hele tiden</span>
            </div>
          </div>
        ))}

        <label>
          Note (valgfri)
          <textarea
            value={values.note}
            onChange={(e) => {
              setValues((v) => ({ ...v, note: e.target.value }))
              setSavedMsg(false)
            }}
            rows={3}
            maxLength={1000}
            placeholder="Fx hvad der satte bekymringen i gang, eller hvad du gjorde i stedet"
          />
        </label>

        <button type="submit" className="primary">
          {exists ? 'Opdatér' : 'Gem'}
        </button>
        <div className="status" role="status" aria-live="polite">
          {savedMsg && <p className="saved">Gemt for {formatIsoDate(date).toLowerCase()}.</p>}
        </div>
        {exists && (
          <button type="button" className="link danger" onClick={remove}>
            Slet registreringen
          </button>
        )}
      </form>

      <h2>Seneste registreringer</h2>
      {entries.length === 0 ? (
        <p className="muted-text">Ingen registreringer endnu.</p>
      ) : (
        <ul className="cas-list">
          {entries.slice(0, 14).map((e) => (
            <li key={e.date}>
              <button
                className={e.date === date ? 'cas-row active' : 'cas-row'}
                onClick={() => {
                  setDate(e.date)
                  scrollTo({ top: 0, behavior: 'smooth' })
                }}
              >
                <span className="cas-date">{formatIsoDate(e.date)}</span>
                <span className="cas-scores">
                  <span title="Bekymring og grubleri">B {e.worry}</span>
                  <span title="Trusselsmonitorering">T {e.threat}</span>
                  <span title="Uhensigtsmæssig mestring">M {e.coping}</span>
                </span>
                {e.note && <span className="cas-note">{e.note}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {entries.length > 0 && (
        <p className="muted-text small">B = bekymring/grubleri · T = trusselsmonitorering · M = mestring</p>
      )}
    </section>
  )
}
