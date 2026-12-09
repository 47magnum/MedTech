import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Loading, SHIFT, addDays, nice } from '../ui'
import { recStyle } from './rec'
import ShiftPanel from './ShiftPanel'

export default function WeekCalendar({ sestre, odeljenja, config, version, refresh, proposals }) {
  const [start, setStart] = useState(config.nedelja_od)
  const [dept, setDept] = useState('')
  const [onlyIssues, setOnlyIssues] = useState(false)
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
  const needsWork = (r) => r.potreba !== 0 || r.manjak_charge > 0
  const issueDepts = new Set((recs ?? []).filter(needsWork).map((r) => r.odeljenje_id))
  const rows = odeljenja.filter((o) => (!dept || o.id === dept) && (!onlyIssues || issueDepts.has(o.id)))
  const short = (recs ?? []).filter((r) => r.potreba > 0).length
  const planning = start === config.nedelja_od

  return (
    <section className="flex flex-col gap-lg">
      <div className="flex flex-wrap items-end justify-between gap-lg">
        <div>
          <h1 className="font-headline text-headline-lg">
            {nice(start, { month: 'long', day: 'numeric' })} to {nice(days[6], { month: 'long', day: 'numeric' })}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant mt-xs">
            {!recs ? 'Loading recommendations…' : short ? `${short} ${short === 1 ? 'shift needs' : 'shifts need'} more nurses. Select a shift to see who can cover it.` : 'Every shift is staffed.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-sm">
          <label className="inline-flex items-center gap-sm rounded-full bg-surface-low px-md py-sm font-label text-label-sm cursor-pointer">
            <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} className="w-4 h-4 accent-current" />
            Only departments that need action
          </label>
          <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department"
            className="rounded-full bg-surface-low px-md py-sm font-label text-label-sm focus-ring">
            <option value="">All departments</option>
            {odeljenja.map((o) => <option key={o.id} value={o.id}>{o.naziv}</option>)}
          </select>
          <div className="flex items-center gap-xs">
            <button type="button" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}
              className="w-10 h-10 rounded-full bg-surface-low hover:bg-surface-high inline-flex items-center justify-center focus-ring"><Icon name="chevron_left" /></button>
            <button type="button" onClick={() => setStart(config.nedelja_od)} disabled={planning}
              className="rounded-full bg-surface-low hover:bg-surface-high px-md py-sm font-label text-label-sm disabled:opacity-50 focus-ring">Planning week</button>
            <button type="button" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}
              className="w-10 h-10 rounded-full bg-surface-low hover:bg-surface-high inline-flex items-center justify-center focus-ring"><Icon name="chevron_right" /></button>
          </div>
        </div>
      </div>

      <Legend />
      <ErrorNote error={error} />
      {!recs ? <Loading /> : (
        <div className="overflow-x-auto rounded-xl bg-surface-low">
          <table className="w-full border-separate border-spacing-x-[6px] border-spacing-y-[6px] min-w-[1100px] px-sm">
            <thead>
              <tr>
                <th rowSpan={2} className="sticky left-0 z-10 bg-surface-low text-left align-bottom font-label text-label-sm text-on-surface-variant px-sm pb-xs w-[260px]">Department</th>
                {days.map((d) => (
                  <th key={d} colSpan={2} className={`pt-md font-label text-label-lg text-left px-xs ${d === config.danas ? '' : 'text-on-surface-variant'}`}>
                    {nice(d, { weekday: 'short' })} <span className="font-body">{nice(d, { day: 'numeric' })}</span>
                  </th>
                ))}
              </tr>
              <tr>
                {days.flatMap((d) => ['dan', 'noc'].map((s) => (
                  <th key={d + s} className="text-left px-xs font-label text-label-sm text-on-surface-variant">
                    <Icon name={SHIFT[s].icon} size={15} /> <span className="sr-only">{SHIFT[s].label}</span>
                  </th>
                )))}
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <th scope="row" className="sticky left-0 z-10 bg-surface-low text-left px-sm py-xs font-normal">
                    <span className="block font-label text-label-lg leading-snug" title={o.naziv}>{o.naziv}</span>
                    <span className="font-body text-label-sm text-on-surface-variant">
                      {o.tip_rada === '24/7' ? 'Day and night' : 'Weekdays, day only'}, 1 nurse per {o.odnos_pacijenata_po_sestri}
                    </span>
                  </th>
                  {days.flatMap((d) => ['dan', 'noc'].map((s) => {
                    const r = byKey[key(o.id, d, s)]
                    if (!r) return <td key={d + s} aria-label="No shift" />
                    const st = recStyle(r)
                    const isOpen = open && key(open.odeljenje_id, open.datum, open.smena) === key(o.id, d, s)
                    const proposal = hasProposal.has(key(o.id, d, s))
                    return (
                      <td key={d + s} className="p-0">
                        <button type="button" onClick={() => setOpen({ odeljenje_id: o.id, datum: d, smena: s })}
                          aria-label={`${o.naziv}, ${nice(d)}, ${SHIFT[s].label}: ${st.label}${r.manjak_charge ? ', no charge nurse' : ''}${proposal ? ', on-call nurse suggested' : ''}`}
                          className={`relative w-full min-w-[60px] h-14 rounded-md px-sm flex flex-col items-start justify-center transition-all hover:brightness-95 focus-ring ${st.cls} ${
                            r.manjak_charge ? 'ring-2 ring-error ring-inset' : ''} ${isOpen ? 'outline outline-2 outline-offset-2 outline-on-surface' : ''}`}>
                          <span className="font-headline text-title-md tabular-nums leading-none flex items-center gap-xs">
                            {r.manjak_charge > 0 && <Icon name="warning" size={16} fill className="text-error" />}{st.text}
                          </span>
                          <span className="font-body text-label-sm tabular-nums opacity-80 mt-[3px]">{r.rasporedjeno} of {r.potrebno}</span>
                          {proposal && <Icon name="phone_in_talk" size={15} fill className="absolute top-1 right-1" />}
                        </button>
                      </td>
                    )
                  }))}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={15} className="px-md py-lg font-body text-body-md text-on-surface-variant">No department needs action this week.</td></tr>
              )}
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
    ['bg-secondary text-on-secondary', '+1', 'needs more nurses'],
    ['bg-primary text-on-primary', '−1', 'has a spare nurse'],
    ['bg-surface text-on-surface-variant', 'OK', 'fully staffed'],
  ]
  return (
    <ul className="flex flex-wrap items-center gap-x-lg gap-y-sm font-body text-label-sm text-on-surface-variant">
      {items.map(([cls, t, label]) => (
        <li key={t} className="inline-flex items-center gap-sm">
          <span className={`inline-flex items-center justify-center min-w-[32px] h-7 rounded-sm px-xs font-label text-label-sm ${cls}`}>{t}</span>{label}
        </li>
      ))}
      <li className="inline-flex items-center gap-sm"><Icon name="warning" size={18} fill className="text-error" />no charge nurse</li>
      <li className="inline-flex items-center gap-sm"><Icon name="phone_in_talk" size={18} fill />on-call nurse suggested</li>
      <li>Numbers show scheduled of needed.</li>
    </ul>
  )
}
