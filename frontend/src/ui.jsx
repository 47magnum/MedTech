import { useEffect, useState } from 'react'

export const Icon = ({ name, size = 20, fill, className = '' }) => (
  <span aria-hidden="true" className={`material-symbols-outlined ${fill ? 'icon-fill' : ''} ${className}`} style={{ fontSize: size }}>
    {name}
  </span>
)

// Vrste smena: boja je signal i uvek ide uz ikonicu (design system)
export const SHIFT = {
  dan: { cls: 'bg-secondary text-on-secondary', icon: 'wb_sunny', label: 'Day', short: '07-19' },
  noc: { cls: 'bg-primary text-on-primary', icon: 'bedtime', label: 'Night', short: '19-07' },
  float: { cls: 'bg-call text-on-call', icon: 'swap_horiz', label: 'Float' },
  ne_moze: { cls: 'bg-pending text-on-pending', icon: 'block', label: "Can't work" },
  radije_ne: { cls: 'bg-pending-container text-on-pending-container', icon: 'schedule', label: 'Rather not' },
  off: { cls: 'bg-surface-low text-on-surface', icon: 'event_available', label: 'Off' },
}

export const Pill = ({ kind, children, className = '' }) => (
  <span className={`inline-flex items-center gap-xs rounded-full px-md py-xs font-label text-label-sm shrink-0 ${SHIFT[kind]?.cls ?? kind} ${className}`}>
    {children}
  </span>
)

export function useTheme() {
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])
  return [dark, setDark]
}

export function ThemeToggle({ dark, setDark }) {
  return (
    <button type="button" onClick={() => setDark(!dark)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex items-center gap-xs rounded-full bg-surface-low hover:bg-surface-high px-md py-sm transition-colors">
      <Icon name={dark ? 'light_mode' : 'dark_mode'} size={18} />
      <span className="font-label text-label-sm">{dark ? 'Light' : 'Dark'}</span>
    </button>
  )
}

export function Header({ subtitle, dark, setDark, onSwitch }) {
  return (
    <header className="sticky top-0 z-20 bg-surface px-lg pt-md pb-sm flex items-center justify-between gap-md">
      <div className="flex items-center gap-sm min-w-0">
        <div className="w-9 h-9 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
          <Icon name="medical_services" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="font-headline text-title-md">WardPulse</span>
          <span className="font-label text-label-sm text-on-surface-variant truncate">{subtitle}</span>
        </div>
      </div>
      <div className="flex items-center gap-xs">
        <ThemeToggle dark={dark} setDark={setDark} />
        <button type="button" onClick={onSwitch} aria-label="Switch user"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-low hover:bg-surface-high">
          <Icon name="logout" size={18} />
        </button>
      </div>
    </header>
  )
}

export function Tabs({ tabs, active, onChange, className = '' }) {
  return (
    <div role="tablist" className={`grid gap-xs ${className}`} style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
      {tabs.map((t) => {
        const on = t.id === active
        return (
          <button key={t.id} role="tab" aria-selected={on} type="button" onClick={() => onChange(t.id)}
            className={`flex flex-col items-center justify-center gap-xs py-xs rounded-md transition-colors ${
              on ? 'bg-primary-container text-on-primary-container' : 'text-on-surface-variant hover:bg-surface-mid'}`}>
            <Icon name={t.icon} fill={on} />
            <span className="font-label text-label-sm">{t.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export const Card = ({ className = '', children }) => (
  <div className={`rounded-lg bg-surface-low p-md ${className}`}>{children}</div>
)

export const ErrorNote = ({ error }) => error ? (
  <div role="alert" className="rounded-md bg-error-container text-on-error-container px-md py-sm font-body text-body-md flex items-center gap-sm">
    <Icon name="error" size={18} /> {error}
  </div>
) : null

export const Loading = () => <p className="font-body text-body-md text-on-surface-variant p-lg">Loading…</p>

// Datumi: rad sa 'YYYY-MM-DD' stringovima bez vremenskih zona
export const parseD = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const fmtD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return fmtD(d) }
export const nice = (s, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => parseD(s).toLocaleDateString('en-US', opts)
export const initials = (name) => name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()
