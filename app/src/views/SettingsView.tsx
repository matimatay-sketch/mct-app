import { useRef, useState } from 'react'
import { exportData, importData, saveSettings, type Settings } from '../lib/db'
import PinSettings from '../components/PinSettings'

interface Props {
  settings: Settings
  onChange: () => void
}

export default function SettingsView({ settings, onChange }: Props) {
  const [msg, setMsg] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const update = async (patch: Partial<Settings>) => {
    await saveSettings({ ...settings, ...patch })
    onChange()
  }

  const doExport = async () => {
    const data = await exportData()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mct-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMsg('Backup gemt som fil.')
  }

  const doImport = async (file: File) => {
    try {
      const n = await importData(JSON.parse(await file.text()))
      setMsg(`Importeret ${n.worries} bekymringer, ${n.cas} CAS-registreringer og ${n.sessions} øvelser.`)
      onChange()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Kunne ikke læse filen.')
    }
  }

  return (
    <section>
      <h1>Indstillinger</h1>

      <div className="card form">
        <h2>Bekymringstid</h2>
        <label>
          Fast tidspunkt hver dag
          <input
            type="time"
            value={settings.worryTime}
            onChange={(e) => e.target.value && update({ worryTime: e.target.value })}
          />
        </label>
        <label>
          Varighed (minutter)
          <select value={settings.worryDuration} onChange={(e) => update({ worryDuration: Number(e.target.value) })}>
            {[5, 10, 15, 20, 30].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <p className="muted-text">Vælg et tidspunkt, der ikke ligger lige før sengetid.</p>
      </div>

      <PinSettings settings={settings} onChange={onChange} />

      <div className="card form">
        <h2>Dine data</h2>
        <p className="muted-text">
          Alt gemmes kun på denne enhed. Intet sendes nogen steder hen. Tag en backup, hvis du vil flytte eller
          gemme dine data.
        </p>
        <div className="actions">
          <button onClick={doExport}>Eksportér (JSON)</button>
          <button onClick={() => fileRef.current?.click()}>Importér</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) doImport(f)
              e.target.value = ''
            }}
          />
        </div>
        {msg && (
          <p className="saved" role="status">
            {msg}
          </p>
        )}
      </div>

      <p className="muted-text small">
        Denne app er et supplement til et forløb med en terapeut – ikke en erstatning. Ingen reklamer, ingen
        tracking.
      </p>
    </section>
  )
}
