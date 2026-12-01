import { useEffect, useRef, useState } from 'react'
import { SoundEngine } from '../lib/audio'
import { saveSession, type ExerciseSession, type Settings } from '../lib/db'
import type { Cue, Script } from '../lib/exercises'
import { speak, stopSpeaking, unlockSpeech } from '../lib/speech'
import { mmss } from '../lib/time'

interface Props {
  script: Script
  settings: Settings
  onClose: () => void
  onSaved: () => void
}

type State = 'ready' | 'running' | 'paused' | 'done'

type WakeLockLike = { release: () => Promise<void> }

const RATING_Q = {
  att: 'Hvor let var det at styre opmærksomheden?',
  dm: 'Hvor let var det at lade tanken være?',
} as const

export default function ExercisePlayer({ script, settings, onClose, onSaved }: Props) {
  const [state, setStateRaw] = useState<State>('ready')
  const [cue, setCue] = useState<Cue | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [rating, setRating] = useState(5)

  const engine = useRef<SoundEngine | null>(null)
  const acc = useRef(0) // ms akkumuleret før seneste genoptagelse
  const resumedAt = useRef(0)
  const idx = useRef(0)
  const session = useRef<ExerciseSession | null>(null)
  const wake = useRef<WakeLockLike | null>(null)
  const stateRef = useRef<State>('ready')
  const setState = (s: State) => {
    stateRef.current = s
    setStateRaw(s)
  }

  const requestWake = async () => {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockLike> } }
      wake.current = (await nav.wakeLock?.request('screen')) ?? null
    } catch {
      /* ikke understøttet */
    }
  }
  const releaseWake = () => {
    wake.current?.release().catch(() => {})
    wake.current = null
  }

  const fire = (c: Cue) => {
    setCue(c)
    if (c.bell) engine.current?.bell()
    if (settings.speak && !c.silent) {
      speak(c.text, {
        voiceURI: settings.voiceURI,
        rate: settings.speechRate,
        onStart: () => engine.current?.duck(true),
        onEnd: () => engine.current?.duck(false),
      })
    }
  }

  const finish = async (completed: boolean) => {
    const secs = Math.round(currentMs() / 1000)
    engine.current?.stopBed(completed ? 3 : 0.3)
    if (!completed) stopSpeaking()
    releaseWake()
    if (session.current) {
      session.current = { ...session.current, seconds: Math.min(secs, script.duration), completed }
      await saveSession(session.current)
      onSaved()
    }
    if (completed) setState('done')
    else {
      void engine.current?.close().catch(() => {})
      engine.current = null
      onClose()
    }
  }

  const currentMs = () => acc.current + (stateRef.current === 'running' ? performance.now() - resumedAt.current : 0)

  // Ur-løkke
  useEffect(() => {
    if (state !== 'running') return
    const i = setInterval(() => {
      const ms = currentMs()
      setElapsed(ms / 1000)
      while (idx.current < script.cues.length && script.cues[idx.current].at * 1000 <= ms) {
        fire(script.cues[idx.current])
        idx.current++
      }
      if (ms >= script.duration * 1000) {
        clearInterval(i)
        acc.current = script.duration * 1000
        stateRef.current = 'paused'
        void finish(true)
      }
    }, 200)
    return () => clearInterval(i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  // Hold skærmen tændt, også efter appen har været i baggrunden
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible' && stateRef.current === 'running') requestWake()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // Oprydning
  useEffect(
    () => () => {
      stopSpeaking()
      releaseWake()
      engine.current?.close().catch(() => {})
    },
    [],
  )

  const start = async () => {
    // Skal ske direkte i klikket af hensyn til iOS
    if (settings.speak) unlockSpeech()
    engine.current = new SoundEngine()
    engine.current.setVolume(settings.volume)
    // vent ikke: timeren må ikke hænge, hvis lyden er længe om at starte
    void engine.current.unlock().catch(() => {})
    if (script.sounds) engine.current.startBed()
    session.current = { id: crypto.randomUUID(), type: script.id, startedAt: Date.now(), seconds: 0, completed: false }
    acc.current = 0
    idx.current = 0
    resumedAt.current = performance.now()
    setElapsed(0)
    setState('running')
    requestWake()
  }

  const pause = () => {
    acc.current += performance.now() - resumedAt.current
    setState('paused')
    stopSpeaking()
    void engine.current?.suspend().catch(() => {})
    releaseWake()
  }

  const resume = () => {
    void engine.current?.unlock().catch(() => {})
    resumedAt.current = performance.now()
    setState('running')
    requestWake()
  }

  const saveRating = async () => {
    if (session.current) {
      await saveSession({ ...session.current, rating })
      onSaved()
    }
    onClose()
  }

  const remaining = Math.max(0, script.duration - elapsed)
  const progress = Math.min(1, elapsed / script.duration)

  if (state === 'done') {
    return (
      <section className="player">
        <h1>{script.title}</h1>
        <div className="card form">
          <p>
            <strong>Godt gået.</strong> Øvelsen er gennemført.
          </p>
          <div className="scale">
            <div className="scale-head">
              <label htmlFor="rating">{RATING_Q[script.id]}</label>
              <output htmlFor="rating">{rating}</output>
            </div>
            <input id="rating" type="range" min={0} max={10} value={rating} onChange={(e) => setRating(Number(e.target.value))} />
            <div className="scale-ends" aria-hidden="true">
              <span>Meget svært</span>
              <span>Meget let</span>
            </div>
          </div>
          <button className="primary" onClick={saveRating}>
            Gem
          </button>
          <div className="actions center">
            <button className="link" onClick={onClose}>
              Spring over
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="player">
      <div className="player-top">
        <button className="link" onClick={() => (state === 'ready' ? onClose() : finish(false))}>
          {state === 'ready' ? '‹ Tilbage' : 'Afslut'}
        </button>
      </div>
      <h1>{script.title}</h1>

      {state === 'ready' ? (
        <div className="card">
          {script.sounds && <p>Brug gerne hovedtelefoner, så du kan høre, hvor lydene kommer fra.</p>}
          <p className="muted-text">
            {settings.speak ? 'Instruktionerne bliver læst højt og vist på skærmen.' : 'Instruktionerne vises på skærmen.'} Øvelsen
            varer {Math.round(script.duration / 60)} minutter.
          </p>
          <button className="primary" onClick={start}>
            Start
          </button>
        </div>
      ) : (
        <>
          <div className="card timer">
            <div className="phase">{cue?.phase ?? ''}</div>
            <div className="timer-value">{mmss(remaining)}</div>
            <div className="progress" aria-hidden="true">
              <div style={{ width: `${progress * 100}%` }} />
            </div>
            <div className="actions center">
              {state === 'running' ? <button onClick={pause}>Pause</button> : <button onClick={resume}>Fortsæt</button>}
            </div>
          </div>
          <div className="card instruction" aria-live="polite">
            <p>{cue?.text}</p>
          </div>
        </>
      )}
    </section>
  )
}
