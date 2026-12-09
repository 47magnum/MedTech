import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Loading, SHIFT, addDays, nice } from '../ui'
import { recStyle } from './rec'
import ShiftPanel from './ShiftPanel'

export default function WeekCalendar({ sestre, odeljenja, config, version, refresh, proposals }) {
  const [start, setStart] = useState(config.nedelja_od)
  const [dept, setDept] = useState('')
  const [recs, setRecs] = useState(null)
  const [open, setOpen] = useState(null) // {odeljenje_id, datum, smena}
  const [error, setError] = useState(null)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))

  useEffect(() => {
    api.preporuke(start, days[6], dept).then((r) => { setRecs(r); setError(null) }).catch((e) => setError(e.message))
  }, [start, dept, version])

  const key = (o, d, s) => `${o}|${d}|${s}`
  const byKey = Object.fromEntries((recs ?? []).map((r) => [key(r.odeljenje_id, r.datum, r.smena), r]))
  const hasProposal = new Set((proposals?.predlozi ?? []).map((p) => key(p.do_odeljenja, p.datum, p.smena)))
  const rows = odeljenja.filter((o) => !dept || o.id === dept)
  const issues = (recs ?? []).filter((r) => r.potreba !== 0 || r.manjak_charge).length

  return (
    <section className="flex flex-col gap-md">
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div>
          <h1 className="font-headline text-headline-lg">Week of {nice(start, { month: 'long', day: 'numeric', year: 'numeric' })}</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {recs ? `${issues} shift${issues === 1 ? '' : 's'} need attention` : 'Loading…'}{start === config.nedelja_od ? ' · planning week' : ''}
          </p>
        </div>
        <div className="flex items-center gap-xs">
          <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department filter"
            className="rounded-full bg-surface-low border-0 px-md py-sm font-label text-label-lg">
            <option value="">All departments</option>
            {odeljenja.map((o) => <option key={o.id} value={o.id}>{o.naziv}</option>)}
          </select>
          {[['chevron_left', -7, 'Previous week'], ['today', 0, 'Planning week'], ['chevron_right', 7, 'Next week']].map(([icon, n, label]) => (
            <button key={icon} type="button" aria-label={label} title={label}
              onClick={() => setStart(n ? addDays(start, n) : config.nedelja_od)}
              className="w-9 h-9 rounded-full bg-surface-low hover:bg-surface-high inline-flex items-center justify-center">
              <Icon name={icon} />
            </button>
          ))}
        </div>
      </div>

      <Legend />
      <ErrorNote error={error} />
      {!recs ? <Loading /> : (
        <div className="overflow-x-auto rounded-lg bg-surface-low p-sm">
          <table className="w-full border-separate border-spacing-1 min-w-[960px]">
            <thead>
              <tr>
                <th className="text-left font-label text-label-sm text-on-surface-variant px-sm w-[200px]">Department</th>
                {days.map((d) => (
                  <th key={d} colSpan={2} className={`font-label text-label-sm px-xs ${d === config.danas ? 'text-on-surface' : 'text-on-surface-variant'}`}>{nice(d)}</th>
                ))}
              </tr>
              <tr>
                <th />
                {days.flatMap((d) => ['dan', 'noc'].map((s) => (
                  <th key={d + s} className="text-on-surface-variant"><Icon name={SHIFT[s].icon} size={13} /></th>
                )))}
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <th scope="row" className="text-left px-sm py-xs">
                    <span className="block font-label text-label-lg truncate max-w-[200px]" title={o.naziv}>{o.naziv}</span>
                    <span className="font-mono text-mono-xs text-on-surface-variant">{o.id} · {o.tip_rada} · 1:{o.odnos_pacijenata_po_sestri}</span>
                  </th>
                  {days.flatMap((d) => ['dan', 'noc'].map((s) => {
                    const r = byKey[key(o.id, d, s)]
                    if (!r) return <td key={d + s} className="text-center font-mono text-mono-xs text-on-surface-variant">—</td>
                    const st = recStyle(r)
                    const isOpen = open && key(open.odeljenje_id, open.datum, open.smena) === key(o.id, d, s)
                    return (
                      <td key={d + s} className="p-0">
                        <button type="button" onClick={() => setOpen({ odeljenje_id: o.id, datum: d, smena: s })}
                          aria-label={`${o.naziv}, ${nice(d)}, ${SHIFT[s].label}: ${st.label}${r.manjak_charge ? ', no charge nurse' : ''}`}
                          className={`relative w-full min-w-[52px] h-11 rounded-md flex flex-col items-center justify-center transition-all hover:brightness-95 ${st.cls} ${
                            isOpen ? 'ring-2 ring-on-surface ring-offset-1 ring-offset-surface-low' : ''}`}>
                          <span className="font-label text-label-lg tabular-nums leading-none flex items-center gap-[2px]">
                            {r.manjak_charge > 0 && <Icon name="warning" size={14} fill />}{st.text}
                          </span>
                          <span className="font-mono text-mono-xs opacity-80">{r.rasporedjeno}/{r.potrebno}</span>
                          {hasProposal.has(key(o.id, d, s)) && (
                            <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-call ring-1 ring-on-call" title="Float proposal ready" />
                          )}
                        </button>
                      </td>
                    )
                  }))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && <ShiftPanel shift={open} odeljenja={odeljenja} sestre={sestre} version={version} refresh={refresh} onClose={() => setOpen(null)} />}
    </section>
  )
}

function Legend() {
  const items = [
    ['bg-secondary text-on-secondary', 'arrow_upward', '+1 / +2 add nurses'],
    ['bg-primary text-on-primary', 'arrow_downward', '−1 spare, can float'],
    ['bg-tertiary-container text-on-tertiary-container', 'check', 'OK'],
    ['bg-error-container text-on-error-container', 'warning', 'No charge nurse'],
    ['bg-call text-on-call', 'swap_horiz', 'Float proposal ready'],
  ]
  return (
    <div className="flex flex-wrap gap-xs">
      {items.map(([cls, icon, label]) => (
        <span key={label} className={`inline-flex items-center gap-xs rounded-full px-sm py-xs font-label text-label-sm ${cls}`}>
          <Icon name={icon} size={13} />{label}
        </span>
      ))}
      <span className="font-label text-label-sm text-on-surface-variant self-center ml-xs">cell = scheduled / needed</span>
    </div>
  )
}
