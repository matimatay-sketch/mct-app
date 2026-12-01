import { useCallback, useEffect, useState } from 'react'
import { getSettings, listWorries, DEFAULT_SETTINGS, type Settings, type Worry } from './lib/db'
import PostponeView from './views/PostponeView'
import WorryTimeView from './views/WorryTimeView'
import SettingsView from './views/SettingsView'

type Tab = 'postpone' | 'worrytime' | 'settings'

const TABS: { id: Tab; label: string }[] = [
  { id: 'postpone', label: 'Udsæt' },
  { id: 'worrytime', label: 'Bekymringstid' },
  { id: 'settings', label: 'Indstillinger' },
]

function tabFromHash(): Tab {
  const h = location.hash.replace('#', '')
  return (TABS.find((t) => t.id === h)?.id ?? 'postpone') as Tab
}

export default function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const [worries, setWorries] = useState<Worry[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    const [w, s] = await Promise.all([listWorries(), getSettings()])
    setWorries(w)
    setSettings(s)
    setLoaded(true)
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const go = (t: Tab) => {
    location.hash = t
    setTab(t)
  }

  const pending = worries.filter((w) => w.status === 'pending')

  return (
    <div className="shell">
      <main className="content">
        {!loaded ? null : tab === 'postpone' ? (
          <PostponeView pendingCount={pending.length} settings={settings} onSaved={reload} onOpenWorryTime={() => go('worrytime')} />
        ) : tab === 'worrytime' ? (
          <WorryTimeView worries={worries} settings={settings} onChange={reload} />
        ) : (
          <SettingsView settings={settings} onChange={reload} />
        )}
      </main>
      <nav className="tabbar" aria-label="Hovedmenu">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={t.id === tab ? 'tab active' : 'tab'}
            aria-current={t.id === tab ? 'page' : undefined}
            onClick={() => go(t.id)}
          >
            {t.label}
            {t.id === 'worrytime' && pending.length > 0 && <span className="badge">{pending.length}</span>}
          </button>
        ))}
      </nav>
    </div>
  )
}
