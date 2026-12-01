import { useCallback, useEffect, useState } from 'react'
import { getSettings, listCas, listWorries, DEFAULT_SETTINGS, type CasEntry, type Settings, type Worry } from './lib/db'
import PostponeView from './views/PostponeView'
import WorryTimeView from './views/WorryTimeView'
import SettingsView from './views/SettingsView'
import CasView from './views/CasView'
import ProgressView from './views/ProgressView'

type Tab = 'postpone' | 'worrytime' | 'cas' | 'progress' | 'settings'

const TABS: { id: Tab; label: string }[] = [
  { id: 'postpone', label: 'Udsæt' },
  { id: 'worrytime', label: 'Bekymringstid' },
  { id: 'cas', label: 'CAS' },
  { id: 'progress', label: 'Udvikling' },
]

function tabFromHash(): Tab {
  const h = location.hash.replace('#', '')
  if (h === 'settings') return 'settings'
  return (TABS.find((t) => t.id === h)?.id ?? 'postpone') as Tab
}

export default function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const [worries, setWorries] = useState<Worry[]>([])
  const [cas, setCas] = useState<CasEntry[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    const [w, s, c] = await Promise.all([listWorries(), getSettings(), listCas()])
    setWorries(w)
    setCas(c)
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
      <button
        className={tab === 'settings' ? 'settings-btn active' : 'settings-btn'}
        aria-label="Indstillinger"
        aria-current={tab === 'settings' ? 'page' : undefined}
        onClick={() => go('settings')}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </button>
      <main className="content">
        {!loaded ? null : tab === 'postpone' ? (
          <PostponeView pendingCount={pending.length} settings={settings} onSaved={reload} onOpenWorryTime={() => go('worrytime')} />
        ) : tab === 'worrytime' ? (
          <WorryTimeView worries={worries} settings={settings} onChange={reload} />
        ) : tab === 'cas' ? (
          <CasView entries={cas} onChange={reload} />
        ) : tab === 'progress' ? (
          <ProgressView worries={worries} cas={cas} />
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
