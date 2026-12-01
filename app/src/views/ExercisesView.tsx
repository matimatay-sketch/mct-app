import { useEffect, useRef, useState } from 'react'
import ExercisePlayer from '../components/ExercisePlayer'
import { SoundEngine } from '../lib/audio'
import { saveSettings, type ExerciseSession, type Settings } from '../lib/db'
import { getScript, type ExerciseType } from '../lib/exercises'
import { danishVoices, onVoicesChanged, speak, speechSupported, stopSpeaking } from '../lib/speech'
import { formatWhen } from '../lib/time'

interface Props {
  settings: Settings
  sessions: ExerciseSession[]
  onChange: () => void
}

const NAMES = { att: 'Opmærksomhedstræning', dm: 'Distanceret opmærksomhed' } as const

export default function ExercisesView({ settings, sessions, onChange }: Props) {
  const [active, setActive] = useState<ExerciseType | null>(null)
  const [voices, setVoices] = useState(danishVoices)
  const [previewing, setPreviewing] = useState(false)
  const preview = useRef<SoundEngine | null>(null)

  useEffect(() => onVoicesChanged(() => setVoices(danishVoices())), [])
  useEffect(
    () => () => {
      preview.current?.close().catch(() => {})
    },
    [],
  )

  const update = async (patch: Partial<Settings>) => {
    await saveSettings({ ...settings, ...patch })
    onChange()
  }

  const togglePreview = () => {
    if (preview.current) {
      void preview.current.close().catch(() => {})
      preview.current = null
      setPreviewing(false)
      return
    }
    const e = new SoundEngine()
    preview.current = e
    e.setVolume(settings.volume)
    void e.unlock().catch(() => {})
    e.startBed()
    setPreviewing(true)
    setTimeout(() => {
      if (preview.current === e) togglePreview()
    }, 12000)
  }

  if (active) {
    return (
      <ExercisePlayer
        script={getScript(active, settings.dmMinutes)}
        settings={settings}
        onSaved={onChange}
        onClose={() => {
          setActive(null)
          scrollTo({ top: 0 })
        }}
      />
    )
  }

  return (
    <section>
      <h1>Øvelser</h1>
      <p className="lead">Korte øvelser, der træner, hvordan du forholder dig til tanker og opmærksomhed. Øv gerne dagligt.</p>

      <div className="card exercise">
        <h2>Opmærksomhedstræning (ATT)</h2>
        <p className="muted-text">
          Du skiftevis fokuserer på én lyd, skifter hurtigt mellem lydene og hører dem alle på én gang. 12 min. Brug gerne
          hovedtelefoner.
        </p>
        <button className="primary" onClick={() => setActive('att')}>
          Start øvelse
        </button>
      </div>

      <div className="card exercise">
        <h2>Distanceret opmærksomhed</h2>
        <p className="muted-text">
          Detached mindfulness: Læg mærke til en tanke uden at gøre noget ved den – hverken analysere, løse eller skubbe den
          væk.
        </p>
        <div className="segmented" role="radiogroup" aria-label="Varighed">
          {[3, 5, 10].map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={settings.dmMinutes === m}
              className={settings.dmMinutes === m ? 'active' : ''}
              onClick={() => update({ dmMinutes: m })}
            >
              {m} min
            </button>
          ))}
        </div>
        <button className="primary" onClick={() => setActive('dm')}>
          Start øvelse
        </button>
      </div>

      <details className="history card form">
        <summary>Lyd og stemme</summary>
        <label className="check">
          <input type="checkbox" checked={settings.speak} onChange={(e) => update({ speak: e.target.checked })} />
          Læs instruktionerne højt
        </label>
        {settings.speak &&
          (!speechSupported || voices.length === 0 ? (
            <p className="muted-text">
              Der er ikke fundet en dansk stemme på enheden, så instruktionerne vises kun som tekst. På iPhone kan du hente en
              under Indstillinger › Tilgængelighed › Oplæst indhold › Stemmer › Dansk.
            </p>
          ) : (
            <>
              {voices.length > 1 && (
                <label>
                  Stemme
                  <select value={settings.voiceURI ?? ''} onChange={(e) => update({ voiceURI: e.target.value || undefined })}>
                    <option value="">Standard</option>
                    {voices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Tempo
                <input
                  type="range"
                  min={0.7}
                  max={1.2}
                  step={0.05}
                  value={settings.speechRate}
                  onChange={(e) => update({ speechRate: Number(e.target.value) })}
                />
              </label>
              <button
                onClick={() => {
                  stopSpeaking()
                  speak('Læg mærke til tanken, og lad den være.', { voiceURI: settings.voiceURI, rate: settings.speechRate })
                }}
              >
                Prøv stemmen
              </button>
            </>
          ))}
        <label>
          Lydstyrke
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => {
              const v = Number(e.target.value)
              preview.current?.setVolume(v)
              update({ volume: v })
            }}
          />
        </label>
        <button onClick={togglePreview}>{previewing ? 'Stop lydene' : 'Prøv baggrundslydene'}</button>
      </details>

      <h2>Seneste øvelser</h2>
      {sessions.length === 0 ? (
        <p className="muted-text">Ingen øvelser endnu.</p>
      ) : (
        <ul className="worry-list">
          {sessions.slice(0, 7).map((s) => (
            <li key={s.id} className="session-row">
              <span>
                {NAMES[s.type]}
                <span className="meta"> · {Math.max(1, Math.round(s.seconds / 60))} min{s.completed ? '' : ' (afbrudt)'}</span>
              </span>
              <span className="meta">
                {formatWhen(s.startedAt)}
                {s.rating != null && ` · ${s.rating}/10`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted-text small">
        Teksterne i øvelserne er skrevet til denne app. Vis dem gerne til din terapeut. Lydene er genereret i appen.
      </p>
    </section>
  )
}
