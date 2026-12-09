import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Loading, SHIFT, addDays, nice } from '../ui'
import { STATES, recStyle, stateOf } from './rec'
import ShiftPanel from './ShiftPanel'

export default function WeekCalendar({ sestre, odeljenja, config, version, refresh, proposals }) {
  const [start, setStart] = useState(config.nedelja_od)
  const [dept, setDept] = useState('')
  const [show, setShow] = useState('all') // all | add | spare | nocharge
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
  const matches = (r) => show === 'all' || SHOW[show].states.includes(stateOf(r))
  const matchDepts = new Set((recs ?? []).filter(matches).map((r) => r.odeljenje_id))
  const rows = odeljenja.filter((o) => (!dept || o.id === dept) && (show === 'all' || matchDepts.has(o.id)))
  const count = (k) => (recs ?? []).filter((r) => SHOW[k].states.includes(stateOf(r))).length
  const noCharge = (recs ?? []).filter((r) => r.manjak_charge > 0).length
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
            {!recs ? 'Loading recommendations…' : 'Select a shift to see who is on it and who can cover it.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-sm">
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

      <ShowFilter show={show} setShow={setShow} count={count} />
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
                    const quiet = st.key === 'ok'
                    return (
                      <td key={d + s} className="p-0">
                        <button type="button" onClick={() => setOpen({ odeljenje_id: o.id, datum: d, smena: s })}
                          aria-label={`${o.naziv}, ${nice(d)}, ${SHIFT[s].label}: ${st.label}, ${r.rasporedjeno} of ${r.potrebno} scheduled${proposal ? ', on-call nurse suggested' : ''}`}
                          className={`relative w-full min-w-[60px] h-14 rounded-md px-sm flex flex-col items-start justify-center transition-all hover:brightness-95 focus-ring ${st.cls} ${
                            matches(r) ? '' : 'opacity-25'} ${isOpen ? 'outline outline-2 outline-offset-2 outline-on-surface' : ''}`}>
                          {!quiet && (
                            <>
                              <span className="font-headline text-title-md tabular-nums leading-none flex items-center gap-xs">
                                {st.key === 'nocharge' && <Icon name="shield_person" size={17} />}{st.text}
                              </span>
                              <span className="font-body text-label-sm tabular-nums opacity-80 mt-[3px]">{r.rasporedjeno} of {r.potrebno}</span>
                            </>
                          )}
                          {proposal && <Icon name="phone_in_talk" size={15} fill className="absolute top-1 right-1" />}
                        </button>
                      </td>
                    )
                  }))}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={15} className="px-md py-lg font-body text-body-md text-on-surface-variant">No shifts match this filter this week.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {recs && !open && (
        <AttentionPopup key={`${start}-${short}-${noCharge}-${proposals?.predlozi.length}`} short={short} noCharge={noCharge}
          suggestions={proposals?.predlozi.length ?? 0} onShow={setShow} />
      )}
      {open && <ShiftPanel shift={open} odeljenja={odeljenja} sestre={sestre} version={version} refresh={refresh} onClose={() => setOpen(null)} />}
    </section>
  )
}

// Jedno mesto za izbor šta se vidi; ujedno i legenda boja
const SHOW = {
  all: { label: 'All shifts', states: [], swatch: 'bg-surface-mid border border-outline-variant' },
  add: { label: 'Needs nurses', states: ['plus1', 'plus2'], swatch: 'bg-secondary' },
  spare: { label: 'Spare nurses', states: ['minus1', 'minus2'], swatch: 'bg-primary' },
  nocharge: { label: 'No charge nurse', states: ['nocharge'], swatch: STATES.nocharge.cls, icon: 'shield_person' },
}

function ShowFilter({ show, setShow, count }) {
  return (
    <div className="flex flex-wrap items-center gap-sm">
      <div role="radiogroup" aria-label="Show" className="flex flex-wrap gap-sm">
        {Object.entries(SHOW).map(([k, f]) => {
          const on = show === k
          return (
            <button key={k} type="button" role="radio" aria-checked={on} onClick={() => setShow(k)}
              className={`inline-flex items-center gap-sm rounded-full pl-sm pr-md py-xs font-label text-label-sm transition-all focus-ring ${
                on ? 'bg-on-surface text-surface' : 'bg-surface-low hover:bg-surface-high'}`}>
              <span aria-hidden="true" className={`inline-flex items-center justify-center w-6 h-6 rounded-sm ${f.swatch}`}>
                {f.icon && <Icon name={f.icon} size={14} />}
              </span>
              {f.label}{k !== 'all' && <span className="tabular-nums opacity-70">{count(k)}</span>}
            </button>
          )
        })}
      </div>
      <span className="font-body text-label-sm text-on-surface-variant inline-flex items-center gap-xs ml-sm">
        Plain tiles are fully staffed. <Icon name="phone_in_talk" size={16} fill /> means an on-call nurse is suggested.
      </span>
    </div>
  )
}

// Iskačuće obaveštenje gore desno: šta traži pažnju ove nedelje. Pojavljuje se ponovo kad se brojevi promene.
function AttentionPopup({ short, noCharge, suggestions, onShow }) {
  const [hidden, setHidden] = useState(false)
  const items = [
    short > 0 && { show: 'add', cls: 'bg-secondary text-on-secondary', icon: 'group_add',
      text: `${short} ${short === 1 ? 'shift needs' : 'shifts need'} more nurses` },
    noCharge > 0 && { show: 'nocharge', cls: STATES.nocharge.cls, icon: 'shield_person',
      text: `${noCharge} ${noCharge === 1 ? 'shift has' : 'shifts have'} no charge nurse` },
  ].filter(Boolean)
  if (hidden) return null
  return (
    <aside role="status" aria-label="Needs your attention"
      className="attention-pop fixed z-20 top-24 right-lg w-[340px] max-w-[calc(100vw-32px)] rounded-xl bg-surface border border-outline-variant shadow-xl p-lg flex flex-col gap-md">
      <div className="flex items-start justify-between gap-md">
        <h2 className="font-headline text-title-md">
          {items.length ? `${items.length === 1 ? '1 thing needs' : `${items.length} things need`} your attention` : 'Every shift is staffed'}
        </h2>
        <button type="button" onClick={() => setHidden(true)} aria-label="Dismiss"
          className="w-8 h-8 -mt-1 -mr-1 rounded-full hover:bg-surface-high inline-flex items-center justify-center shrink-0 focus-ring">
          <Icon name="close" size={18} />
        </button>
      </div>
      {items.length > 0 && (
        <ul className="flex flex-col gap-sm">
          {items.map((i) => (
            <li key={i.show}>
              <button type="button" onClick={() => onShow(i.show)}
                className={`w-full rounded-lg px-md py-sm flex items-center gap-md text-left font-label text-label-lg hover:brightness-95 focus-ring ${i.cls}`}>
                <Icon name={i.icon} size={20} />{i.text}<Icon name="chevron_right" size={18} className="ml-auto" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {suggestions > 0 && (
        <p className="font-body text-label-sm text-on-surface-variant flex items-center gap-sm">
          <Icon name="phone_in_talk" size={16} fill />{suggestions} on-call {suggestions === 1 ? 'suggestion is' : 'suggestions are'} ready. Open a marked shift to approve.
        </p>
      )}
    </aside>
  )
}
