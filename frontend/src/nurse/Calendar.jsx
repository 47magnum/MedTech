import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Pill, SHIFT, fmtD, nice } from '../ui'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const FILTERS = [
  { id: 'all', label: 'All', cls: 'bg-surface-high text-on-surface' },
  { id: 'dan', label: 'Day', icon: 'wb_sunny' },
  { id: 'noc', label: 'Night', icon: 'bedtime' },
  { id: 'float', label: 'Float', icon: 'swap_horiz' },
]

const kindOf = (s) => (s.je_pozajmica ? 'float' : s.smena)

export default function Calendar({ nurse, dept, config }) {
  const today = config.danas
  const [month, setMonth] = useState(() => today.slice(0, 7)) // 'YYYY-MM'
  const [shifts, setShifts] = useState(null)
  const [avail, setAvail] = useState({})
  const [selected, setSelected] = useState(today)
  const [filter, setFilter] = useState('all')
  const [error, setError] = useState(null)

  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const days = new Date(y, m, 0).getDate()
  const blanks = (first.getDay() + 6) % 7 // pon = 0

  useEffect(() => {
    setShifts(null)
    Promise.all([api.kalendar(nurse.id, fmtD(first), fmtD(new Date(y, m - 1, days))), api.dostupnost(nurse.id)])
      .then(([k, d]) => { setShifts(k); setAvail(Object.fromEntries(d.dani.map((x) => [x.datum, x.status]))) })
      .catch((e) => setError(e.message))
  }, [nurse.id, month])

  const byDate = Object.fromEntries((shifts?.smene ?? []).map((s) => [s.datum, s]))
  const floats = (shifts?.smene ?? []).filter((s) => s.je_pozajmica).length
  const step = (n) => { const d = new Date(y, m - 1 + n, 1); setMonth(fmtD(d).slice(0, 7)); setSelected(fmtD(d)) }
  const sel = byDate[selected]
  const selKind = sel ? kindOf(sel) : avail[selected] ?? 'off'

  return (
    <>
      <section className="flex items-center justify-between gap-sm">
        <div>
          <h1 className="font-headline text-headline-lg">{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {shifts ? `${shifts.broj_smena} shifts · ${floats} float · ${shifts.sati} hrs` : 'Loading…'}
          </p>
        </div>
        <div className="flex gap-xs">
          {[['chevron_left', -1, 'Previous month'], ['chevron_right', 1, 'Next month']].map(([icon, n, label]) => (
            <button key={icon} type="button" aria-label={label} onClick={() => step(n)}
              className="w-9 h-9 rounded-full bg-surface-low hover:bg-surface-high inline-flex items-center justify-center">
              <Icon name={icon} />
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Shift type filter" className="flex flex-wrap gap-xs">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" onClick={() => setFilter(filter === f.id ? 'all' : f.id)}
            className={`inline-flex items-center gap-xs rounded-full px-sm py-xs transition-opacity ${f.cls ?? SHIFT[f.id].cls} ${
              filter !== 'all' && f.id !== filter && f.id !== 'all' ? 'opacity-40' : ''}`}>
            {f.icon && <Icon name={f.icon} size={13} />}
            <span className="font-label text-label-sm">{f.label}</span>
          </button>
        ))}
      </section>

      <ErrorNote error={error} />

      <section aria-label="Monthly shift calendar" className="flex flex-col gap-xs">
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEKDAYS.map((d) => <span key={d} className="font-label text-label-sm text-on-surface-variant">{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const date = fmtD(new Date(y, m - 1, i + 1))
            const s = byDate[date]
            const kind = s ? kindOf(s) : avail[date] ?? 'off'
            const cfg = SHIFT[kind]
            const dim = filter !== 'all' && kind !== filter
            return (
              <button key={date} type="button" onClick={() => setSelected(date)} aria-label={`${nice(date)}: ${cfg.label}`}
                className={`min-h-[76px] rounded-lg p-1.5 flex flex-col justify-between text-left transition-all ${cfg.cls} ${
                  date === selected ? 'ring-2 ring-on-surface ring-offset-1 ring-offset-surface' : ''} ${dim ? 'opacity-25' : ''}`}>
                <span className="flex items-center justify-between w-full">
                  <span className="font-label text-label-sm tabular-nums leading-none">{i + 1}</span>
                  {date === today && <span className="w-1.5 h-1.5 rounded-full bg-current" aria-label="Today" />}
                </span>
                {s ? (
                  <span className="flex flex-col items-start gap-[2px]">
                    <span className="flex items-center gap-[2px]">
                      <Icon name={cfg.icon} size={13} />
                      {s.je_pozajmica && <Icon name={SHIFT[s.smena].icon} size={12} />}
                    </span>
                    <span className="font-mono text-mono-xs tabular-nums">{s.pocetak.slice(0, 2)}-{s.kraj.slice(0, 2)}</span>
                  </span>
                ) : kind !== 'off' ? (
                  <Icon name={cfg.icon} size={13} />
                ) : (
                  <span className="font-mono text-mono-xs text-on-surface-variant">—</span>
                )}
              </button>
            )
          })}
        </div>
      </section>

      <section aria-label="Selected day" className="pt-xs">
        <div className="rounded-full bg-surface-low px-md py-sm flex items-center justify-between gap-sm">
          <div className="flex items-center gap-sm min-w-0">
            <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${SHIFT[selKind].cls}`}>
              <Icon name={sel ? SHIFT[sel.smena].icon : SHIFT[selKind].icon} size={16} />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-lg truncate">
                {sel ? `Department: ${sel.odeljenje}` : selKind === 'off' ? 'Off duty · Rest day' : SHIFT[selKind].label}
              </span>
              <span className="font-label text-label-sm text-on-surface-variant truncate">
                {nice(selected)} · {sel ? `${sel.pocetak} – ${sel.kraj}${sel.je_pozajmica ? ` · float from ${dept[nurse.maticno_odeljenje_id].naziv}` : ''}` : 'No shift scheduled'}
              </span>
            </div>
          </div>
          <Pill kind={selKind}>{sel ? (sel.je_pozajmica ? `Float (${SHIFT[sel.smena].label})` : SHIFT[sel.smena].label) : SHIFT[selKind].label}</Pill>
        </div>
      </section>
    </>
  )
}
