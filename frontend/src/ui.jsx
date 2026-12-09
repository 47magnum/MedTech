import { useCallback, useEffect, useRef, useState } from 'react'

export const Icon = ({ name, size = 20, fill, className = '' }) => (
  <span aria-hidden="true" className={`material-symbols-outlined ${fill ? 'icon-fill' : ''} ${className}`} style={{ fontSize: size }}>
    {name}
  </span>
)

// Vrste smena: boja je signal i uvek ide uz ikonicu (design system).
// "On call" = sestra raspoređena na drugo odeljenje (pozajmica / je_pozajmica u podacima).
export const SHIFT = {
  dan: { cls: 'bg-secondary text-on-secondary', icon: 'wb_sunny', label: 'Day' },
  noc: { cls: 'bg-primary text-on-primary', icon: 'bedtime', label: 'Night' },
  oncall: { cls: 'bg-call text-on-call', icon: 'phone_in_talk', label: 'On call' },
  off: { cls: 'bg-surface-low text-on-surface-variant', icon: 'event_available', label: 'Off' },
}
export const kindOf = (s) => (s.je_pozajmica ? 'oncall' : s.smena)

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
      className="inline-flex items-center gap-xs rounded-full bg-surface-low hover:bg-surface-high px-md py-sm transition-colors focus-ring">
      <Icon name={dark ? 'light_mode' : 'dark_mode'} size={18} />
      <span className="font-label text-label-sm">{dark ? 'Light' : 'Dark'}</span>
    </button>
  )
}

export function Header({ title = 'WardPulse', subtitle, dark, setDark, onSwitch, children }) {
  return (
    <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur px-lg lg:px-xl pt-md pb-md flex items-center justify-between gap-lg">
      <div className="flex items-center gap-md min-w-0">
        <div className="w-10 h-10 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
          <Icon name="medical_services" size={22} />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="font-headline text-headline-md">{title}</span>
          {subtitle && <span className="font-body text-label-sm text-on-surface-variant truncate">{subtitle}</span>}
        </div>
      </div>
      {children && <div className="hidden lg:block flex-1 max-w-[520px]">{children}</div>}
      <div className="flex items-center gap-sm">
        <ThemeToggle dark={dark} setDark={setDark} />
        <button type="button" onClick={onSwitch} aria-label="Switch user" title="Switch user"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-low hover:bg-surface-high focus-ring">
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
            className={`flex flex-col lg:flex-row items-center justify-center gap-xs lg:gap-sm py-sm rounded-md transition-colors focus-ring ${
              on ? 'bg-primary-container text-on-primary-container' : 'text-on-surface-variant hover:bg-surface-mid'}`}>
            <Icon name={t.icon} fill={on} size={22} />
            <span className="font-label text-label-lg">{t.label}</span>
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

export const Loading = ({ what = '' }) => <p className="font-body text-body-md text-on-surface-variant py-lg">Loading{what && ` ${what}`}…</p>

// Datumi: rad sa 'YYYY-MM-DD' stringovima bez vremenskih zona
export const parseD = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const fmtD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return fmtD(d) }
export const nice = (s, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => parseD(s).toLocaleDateString('en-US', opts)
export const initials = (name) => name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()

export const Spinner = ({ size = 18 }) => <Icon name="progress_activity" size={size} className="animate-spin" />

// Kratko obaveštenje dole: kaže šta se upravo promenilo
export function useToast() {
  const [toast, setToast] = useState(null)
  const timer = useRef(null)
  const notify = useCallback((text, tone = 'ok') => {
    clearTimeout(timer.current)
    setToast({ text, tone, id: Date.now() })
    timer.current = setTimeout(() => setToast(null), 4500)
  }, [])
  return [toast, notify, () => setToast(null)]
}

export function Toast({ toast, onClose }) {
  if (!toast) return null
  const cls = toast.tone === 'error' ? 'bg-error-container text-on-error-container' : 'bg-on-surface text-surface'
  return (
    <div className="fixed z-50 inset-x-0 bottom-lg flex justify-center px-lg pointer-events-none">
    <div role="status" aria-live="polite" key={toast.id}
      className={`pop-in pointer-events-auto max-w-full rounded-full shadow-2xl pl-lg pr-sm py-sm flex items-center gap-md ${cls}`}>
      <Icon name={toast.tone === 'error' ? 'error' : 'check_circle'} size={20} fill />
      <span className="font-label text-label-lg">{toast.text}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss" className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:opacity-80 focus-ring">
        <Icon name="close" size={18} />
      </button>
    </div>
    </div>
  )
}
