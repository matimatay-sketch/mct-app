import { useCallback, useEffect, useRef, useState } from 'react'
import LockScreen from './components/LockScreen'
import {
  getSettings,
  listCas,
  listSessions,
  listWorries,
  DEFAULT_SETTINGS,
  type CasEntry,
  type ExerciseSession,
  type Settings,
  type Worry,
} from './lib/db'
import PostponeView from './views/PostponeView'
import WorryTimeView from './views/WorryTimeView'
import SettingsView from './views/SettingsView'
import CasView from './views/CasView'
import ProgressView from './views/ProgressView'
import ExercisesView from './views/ExercisesView'

type Tab = 'postpone' | 'worrytime' | 'cas' | 'exercises' | 'progress' | 'settings'

const ICON_PROPS = {
  viewBox: '0 0 24 24',
  width: 22,
  height: 22,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  {
    id: 'postpone',
    label: 'Udsæt',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" />
        <path d="M13.5 6.5l4 4" />
      </svg>
    ),
  },
  {
    id: 'worrytime',
    label: 'Bekymringstid',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </svg>
    ),
  },
  {
    id: 'cas',
    label: 'CAS',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
        <circle cx="16" cy="7" r="2" />
        <circle cx="10" cy="17" r="2" />
      </svg>
    ),
  },
  {
    id: 'exercises',
    label: 'Øvelser',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
        <rect x="3.5" y="14" width="4" height="6" rx="1.5" />
        <rect x="16.5" y="14" width="4" height="6" rx="1.5" />
      </svg>
    ),
  },
  {
    id: 'progress',
    label: 'Udvikling',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 19h16" />
        <path d="M5 15l4.5-4.5 3.5 3L19 7" />
      </svg>
    ),
  },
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
  const [sessions, setSessions] = useState<ExerciseSession[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)
  /** null = ved ikke endnu (indstillinger ikke indlæst) */
  const [locked, setLocked] = useState<boolean | null>(null)
  const hiddenAt = useRef<number | null>(null)

  const reload = useCallback(async () => {
    const [w, s, c, x] = await Promise.all([listWorries(), getSettings(), listCas(), listSessions()])
    setWorries(w)
    setCas(c)
    setSessions(x)
    setSettings(s)
    setLoaded(true)
    // første indlæsning: lås, hvis der er en pinkode
    setLocked((l) => (l === null ? !!s.pin : l))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  // Lås igen, når appen har været i baggrunden længe nok
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now()
      } else if (hiddenAt.current != null) {
        const away = Date.now() - hiddenAt.current
        hiddenAt.current = null
        if (settings.pin && away >= settings.lockAfter * 1000) setLocked(true)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [settings.pin, settings.lockAfter])

  const go = (t: Tab) => {
    location.hash = t
    setTab(t)
  }

  const pending = worries.filter((w) => w.status === 'pending')

  if (locked === null) return null
  // Ved start vises intet indhold, før koden er tastet
  if (locked && !loaded) return null

  return (
    <>
      {locked && settings.pin && <LockScreen pin={settings.pin} onUnlock={() => setLocked(false)} />}
      <div className="shell" aria-hidden={locked || undefined} inert={locked || undefined}>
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
        ) : tab === 'exercises' ? (
          <ExercisesView settings={settings} sessions={sessions} onChange={reload} />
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
            {t.icon}
            <span className="tab-label">{t.label}</span>
            {t.id === 'worrytime' && pending.length > 0 && <span className="badge">{pending.length}</span>}
          </button>
        ))}
      </nav>
      </div>
    </>
  )
}
