import { useState } from 'react'
import { savePin, saveSettings, type Settings } from '../lib/db'
import { clearFailures, createPin, verifyPin } from '../lib/pin'
import PinPad from './PinPad'

interface Props {
  settings: Settings
  onChange: () => void
}

type Step =
  | { kind: 'idle' }
  | { kind: 'verify'; then: 'change' | 'off' }
  | { kind: 'new'; length: number }
  | { kind: 'confirm'; length: number; first: string }

const LOCK_OPTIONS = [
  { v: 0, label: 'Straks' },
  { v: 60, label: '1 min' },
  { v: 300, label: '5 min' },
]

export default function PinSettings({ settings, onChange }: Props) {
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const [length, setLength] = useState(4)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [done, setDone] = useState<string | null>(null)

  const fail = (m: string) => {
    setMsg(m)
    setError(true)
    setTimeout(() => setError(false), 500)
  }

  const cancel = () => {
    setStep({ kind: 'idle' })
    setMsg(null)
  }

  if (step.kind !== 'idle') {
    const pad =
      step.kind === 'verify' ? (
        <PinPad
          length={settings.pin!.length}
          title="Indtast nuværende pinkode"
          message={msg}
          error={error}
          onComplete={async (p) => {
            if (!(await verifyPin(p, settings.pin!))) return fail('Forkert pinkode.')
            setMsg(null)
            if (step.then === 'off') {
              await savePin(undefined)
              clearFailures()
              setStep({ kind: 'idle' })
              setDone('Pinkoden er slået fra.')
              onChange()
            } else setStep({ kind: 'new', length })
          }}
        />
      ) : step.kind === 'new' ? (
        <PinPad
          length={step.length}
          title={`Vælg en pinkode på ${step.length} cifre`}
          message={msg}
          error={error}
          onComplete={(p) => {
            setMsg(null)
            setStep({ kind: 'confirm', length: step.length, first: p })
          }}
        />
      ) : (
        <PinPad
          length={step.length}
          title="Gentag pinkoden"
          message={msg}
          error={error}
          onComplete={async (p) => {
            if (p !== step.first) {
              setStep({ kind: 'new', length: step.length })
              return fail('Koderne var ikke ens. Prøv igen.')
            }
            await savePin(await createPin(p))
            clearFailures()
            setStep({ kind: 'idle' })
            setMsg(null)
            setDone('Pinkoden er gemt.')
            onChange()
          }}
        />
      )
    return (
      <div className="card pin-setup">
        {pad}
        <div className="actions center">
          <button className="link" onClick={cancel}>
            Annullér
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="card form">
      <h2>Pinkode</h2>
      {settings.pin ? (
        <>
          <p className="muted-text">Appen er låst med en pinkode på {settings.pin.length} cifre.</p>
          <label>
            Lås, når appen har været i baggrunden
            <div className="segmented" role="radiogroup" aria-label="Lås efter">
              {LOCK_OPTIONS.map((o) => (
                <button
                  key={o.v}
                  type="button"
                  role="radio"
                  aria-checked={settings.lockAfter === o.v}
                  className={settings.lockAfter === o.v ? 'active' : ''}
                  onClick={async () => {
                    await saveSettings({ ...settings, lockAfter: o.v })
                    onChange()
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </label>
          <div className="actions">
            <button
              onClick={() => {
                setDone(null)
                setLength(settings.pin!.length)
                setStep({ kind: 'verify', then: 'change' })
              }}
            >
              Skift pinkode
            </button>
            <button
              onClick={() => {
                setDone(null)
                setStep({ kind: 'verify', then: 'off' })
              }}
            >
              Slå fra
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted-text">Lås appen med en pinkode, så andre ikke kan se dine noter, hvis de låner din telefon.</p>
          <div className="segmented" role="radiogroup" aria-label="Antal cifre">
            {[4, 6].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={length === n}
                className={length === n ? 'active' : ''}
                onClick={() => setLength(n)}
              >
                {n} cifre
              </button>
            ))}
          </div>
          <button
            className="primary"
            onClick={() => {
              setDone(null)
              setStep({ kind: 'new', length })
            }}
          >
            Slå pinkode til
          </button>
        </>
      )}
      {done && (
        <p className="saved" role="status">
          {done}
        </p>
      )}
      <p className="muted-text small">
        Pinkoden kan ikke nulstilles. Glemmer du den, skal alle data slettes – tag derfor en backup indimellem. Pinkoden
        skjuler appen for andre, men krypterer ikke dataene på enheden.
      </p>
    </div>
  )
}
