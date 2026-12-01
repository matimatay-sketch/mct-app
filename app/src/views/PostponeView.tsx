import { useEffect, useRef, useState } from 'react'
import { addWorry, type Settings } from '../lib/db'
import { describeNext, isWorryTimeNow } from '../lib/time'

interface Props {
  pendingCount: number
  settings: Settings
  onSaved: () => void
  onOpenWorryTime: () => void
}

export default function PostponeView({ pendingCount, settings, onSaved, onOpenWorryTime }: Props) {
  const [text, setText] = useState('')
  const [justSaved, setJustSaved] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!justSaved) return
    const t = setTimeout(() => setJustSaved(false), 6000)
    return () => clearTimeout(t)
  }, [justSaved])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    await addWorry(text)
    setText('')
    setJustSaved(true)
    onSaved()
    ref.current?.blur()
  }

  const nowIsTime = isWorryTimeNow(settings.worryTime, settings.worryDuration)

  return (
    <section>
      <h1>Udsæt bekymringen</h1>
      <p className="lead">
        Læg mærke til tanken. Skriv den kort ned, og lad den så ligge til din bekymringstid. Du behøver ikke løse
        den nu.
      </p>

      <form onSubmit={save} className="card">
        <label htmlFor="worry" className="sr-only">
          Hvad bekymrer du dig om?
        </label>
        <textarea
          id="worry"
          ref={ref}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Fx »Hvad nu hvis …«"
          rows={4}
          maxLength={500}
        />
        <button type="submit" className="primary" disabled={!text.trim()}>
          Gem til senere
        </button>
      </form>

      <div className="status" role="status" aria-live="polite">
        {justSaved ? (
          <p className="saved">
            Gemt. Du kan vende tilbage til den {describeNext(settings.worryTime)} – eller lade være.
          </p>
        ) : null}
      </div>

      <div className="card muted">
        {nowIsTime ? (
          <p>
            Det er bekymringstid nu.{' '}
            <button className="link" onClick={onOpenWorryTime}>
              Gå til bekymringstid
            </button>
          </p>
        ) : (
          <p>
            Næste bekymringstid: <strong>{describeNext(settings.worryTime)}</strong> ({settings.worryDuration} min).
          </p>
        )}
        <p>
          {pendingCount === 0
            ? 'Ingen udsatte bekymringer lige nu.'
            : pendingCount === 1
              ? '1 udsat bekymring venter.'
              : `${pendingCount} udsatte bekymringer venter.`}
        </p>
      </div>
    </section>
  )
}
