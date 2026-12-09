import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Pill, SHIFT, fmtD, kindOf, nice } from '../ui'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const FILTERS = ['dan', 'noc', 'oncall']

export default function Calendar({ nurse, dept, config }) {
  const today = config.danas
  const [month, setMonth] = useState(() => today.slice(0, 7)) // 'YYYY-MM'
  const [shifts, setShifts] = useState(null)
  const [selected, setSelected] = useState(today)
  const [filter, setFilter] = useState('all')
  const [error, setError] = useState(null)

  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const days = new Date(y, m, 0).getDate()
  const blanks = (first.getDay() + 6) % 7 // pon = 0

  useEffect(() => {
    setShifts(null)
    api.kalendar(nurse.id, fmtD(first), fmtD(new Date(y, m - 1, days))).then(setShifts).catch((e) => setError(e.message))
  }, [nurse.id, month])

  const list = shifts?.smene ?? []
  const byDate = Object.fromEntries(list.map((s) => [s.datum, s]))
  const onCall = list.filter((s) => s.je_pozajmica).length
  const step = (n) => { const d = new Date(y, m - 1 + n, 1); setMonth(fmtD(d).slice(0, 7)); setSelected(fmtD(d)) }
  const sel = byDate[selected]

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-xl items-start">
      <section className="flex flex-col gap-lg">
        <div className="flex items-end justify-between gap-md">
          <div>
            <h1 className="font-headline text-headline-lg">{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h1>
            <p className="font-body text-body-md text-on-surface-variant mt-xs">
              {shifts ? `${shifts.broj_smena} shifts, ${shifts.sati} hours${onCall ? `, ${onCall} on call` : ''}` : 'Loading your shifts…'}
            </p>
          </div>
          <div className="flex gap-sm">
            {[['chevron_left', -1, 'Previous month'], ['chevron_right', 1, 'Next month']].map(([icon, n, label]) => (
              <button key={icon} type="button" aria-label={label} onClick={() => step(n)}
                className="w-10 h-10 rounded-full bg-surface-low hover:bg-surface-high inline-flex items-center justify-center focus-ring">
                <Icon name={icon} />
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Show shift type" className="flex flex-wrap gap-sm">
          <button type="button" onClick={() => setFilter('all')} aria-pressed={filter === 'all'}
            className={`rounded-full px-md py-xs font-label text-label-sm focus-ring ${filter === 'all' ? 'bg-on-surface text-surface' : 'bg-surface-low'}`}>
            All shifts
          </button>
          {FILTERS.map((k) => (
            <button key={k} type="button" onClick={() => setFilter(filter === k ? 'all' : k)} aria-pressed={filter === k}
              className={`inline-flex items-center gap-xs rounded-full px-md py-xs font-label text-label-sm transition-opacity focus-ring ${SHIFT[k].cls} ${
                filter !== 'all' && filter !== k ? 'opacity-40' : ''}`}>
              <Icon name={SHIFT[k].icon} size={15} />{SHIFT[k].label}
            </button>
          ))}
        </div>

        <ErrorNote error={error} />

        <div>
          <div className="grid grid-cols-7 gap-sm mb-sm">
            {WEEKDAYS.map((d) => <span key={d} className="font-label text-label-sm text-on-surface-variant text-center">{d}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-sm">
            {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} />)}
            {Array.from({ length: days }, (_, i) => {
              const date = fmtD(new Date(y, m - 1, i + 1))
              const s = byDate[date]
              const kind = s ? kindOf(s) : 'off'
              const dim = filter !== 'all' && kind !== filter
              return (
                <button key={date} type="button" onClick={() => setSelected(date)}
                  aria-label={`${nice(date)}: ${s ? `${SHIFT[kind].label}, ${s.odeljenje}` : 'no shift'}`} aria-pressed={date === selected}
                  className={`min-h-[78px] lg:min-h-[104px] rounded-lg p-sm flex flex-col justify-between text-left transition-all focus-ring ${SHIFT[kind].cls} ${
                    date === selected ? 'ring-2 ring-on-surface ring-offset-2 ring-offset-surface' : ''} ${dim ? 'opacity-25' : ''}`}>
                  <span className="flex items-center justify-between w-full">
                    <span className={`font-label tabular-nums leading-none ${date === today ? 'text-label-lg underline underline-offset-4' : 'text-label-sm'}`}>{i + 1}</span>
                    {s && <Icon name={SHIFT[kind].icon} size={16} />}
                  </span>
                  {s && (
                    <span className="flex flex-col gap-[2px]">
                      <span className="font-mono text-mono-xs tabular-nums">{s.pocetak.slice(0, 2)}–{s.kraj.slice(0, 2)}</span>
                      <span className="hidden lg:block font-label text-label-sm truncate">{s.odeljenje_id}</span>
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <DayDetail date={selected} shift={sel} home={dept[nurse.maticno_odeljenje_id].naziv} isToday={selected === today} />
    </div>
  )
}

function DayDetail({ date, shift, home, isToday }) {
  const kind = shift ? kindOf(shift) : 'off'
  return (
    <aside aria-live="polite" className="lg:sticky lg:top-24 rounded-xl bg-surface-low p-lg flex flex-col gap-md">
      <div className="flex items-center justify-between gap-sm">
        <h2 className="font-headline text-headline-md">{nice(date, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
        {isToday && <span className="font-label text-label-sm text-on-surface-variant">Today</span>}
      </div>
      {shift ? (
        <>
          <div className={`rounded-lg p-md flex items-center gap-md ${SHIFT[kind].cls}`}>
            <Icon name={SHIFT[shift.smena].icon} size={28} />
            <div>
              <div className="font-mono text-title-md tabular-nums">{shift.pocetak} – {shift.kraj}</div>
              <div className="font-label text-label-sm">{SHIFT[shift.smena].label} shift, {shift.sati} hours</div>
            </div>
          </div>
          <dl className="flex flex-col gap-sm font-body text-body-md">
            <div><dt className="text-on-surface-variant text-label-sm">Department</dt><dd className="font-label text-label-lg">{shift.odeljenje}</dd></div>
            {shift.je_pozajmica && (
              <div className="flex items-start gap-sm">
                <Pill kind="oncall"><Icon name="phone_in_talk" size={15} />On call</Pill>
                <span className="text-on-surface-variant">Covering here instead of {home}.</span>
              </div>
            )}
          </dl>
        </>
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">No shift. Rest day.</p>
      )}
    </aside>
  )
}
