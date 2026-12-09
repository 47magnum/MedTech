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
  const [popHidden, setPopHidden] = useState(false)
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
    <section className={`flex flex-col gap-lg transition-[padding] ${recs && !open && !popHidden ? 'lg:pr-[484px]' : ''}`}>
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
        <AttentionPopup short={short} noCharge={noCharge} hidden={popHidden} setHidden={setPopHidden}
          proposals={proposals} odeljenja={odeljenja} refresh={refresh} onShow={setShow}
          onOpen={(p) => setOpen({ odeljenje_id: p.do_odeljenja, datum: p.datum, smena: p.smena })} />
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

// Iskačući panel sa desne strane: šta traži pažnju i predlozi za on call, odmah za odobravanje.
// Može da se umanji u dugme; skriva se dok je otvoren panel smene.
function AttentionPopup({ short, noCharge, hidden, setHidden, proposals, odeljenja, refresh, onShow, onOpen }) {
  const list = proposals?.predlozi ?? []
  const unfilled = proposals?.nepopunjeno ?? []
  const items = [
    short > 0 && { show: 'add', cls: 'bg-secondary text-on-secondary', icon: 'group_add',
      text: `${short} ${short === 1 ? 'shift needs' : 'shifts need'} more nurses` },
    noCharge > 0 && { show: 'nocharge', cls: STATES.nocharge.cls, icon: 'shield_person',
      text: `${noCharge} ${noCharge === 1 ? 'shift has' : 'shifts have'} no charge nurse` },
  ].filter(Boolean)

  if (hidden) {
    return (
      <button type="button" onClick={() => setHidden(false)}
        className="fixed z-20 top-24 right-lg rounded-full bg-on-surface text-surface shadow-xl pl-md pr-lg py-sm inline-flex items-center gap-sm font-label text-label-lg focus-ring">
        <Icon name="notifications" size={20} fill />
        {items.length + list.length ? `${items.length + list.length} to review` : 'All clear'}
      </button>
    )
  }
  return (
    <aside role="complementary" aria-label="Needs your attention"
      className="attention-pop fixed z-20 top-24 right-lg max-h-[calc(100vh-120px)] w-[460px] max-w-[calc(100vw-32px)] rounded-xl bg-surface border border-outline-variant shadow-2xl flex flex-col overflow-hidden">
      <div className="px-xl pt-lg pb-md flex items-start justify-between gap-md border-b border-outline-variant">
        <div>
          <h2 className="font-headline text-headline-md">
            {items.length ? `${items.length === 1 ? '1 thing needs' : `${items.length} things need`} your attention` : 'Every shift is staffed'}
          </h2>
          <p className="font-body text-label-sm text-on-surface-variant mt-xs">Planning week. Select an item to filter the calendar.</p>
        </div>
        <button type="button" onClick={() => setHidden(true)} aria-label="Minimize"
          className="w-10 h-10 -mt-1 -mr-2 rounded-full hover:bg-surface-high inline-flex items-center justify-center shrink-0 focus-ring">
          <Icon name="close" size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-xl py-lg flex flex-col gap-lg">
        {items.length > 0 && (
          <ul className="flex flex-col gap-sm">
            {items.map((i) => (
              <li key={i.show}>
                <button type="button" onClick={() => onShow(i.show)}
                  className={`w-full rounded-lg px-md py-md flex items-center gap-md text-left font-label text-label-lg hover:brightness-95 focus-ring ${i.cls}`}>
                  <Icon name={i.icon} size={22} />{i.text}<Icon name="chevron_right" size={20} className="ml-auto" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <section className="flex flex-col gap-md">
          <h3 className="font-headline text-title-md flex items-center gap-sm">
            <Icon name="phone_in_talk" size={20} fill />On-call suggestions{list.length ? ` (${list.length})` : ''}
          </h3>
          {list.length === 0 && <p className="font-body text-body-md text-on-surface-variant">No suggestions waiting.</p>}
          {list.map((p) => <SuggestionRow key={p.id} p={p} odeljenja={odeljenja} refresh={refresh} onOpen={onOpen} />)}
          {unfilled.map((u, i) => (
            <p key={i} className="rounded-lg bg-pending-container text-on-pending-container px-md py-sm font-body text-label-sm flex gap-sm">
              <Icon name="report" size={18} />
              <span><b>{odeljenja.find((o) => o.id === u.odeljenje_id)?.naziv}, {nice(u.datum)}, {SHIFT[u.smena].label.toLowerCase()}:</b> nobody can cover this shift. {u.razlog.split(',')[0]}.</span>
            </p>
          ))}
        </section>
      </div>
    </aside>
  )
}

function SuggestionRow({ p, odeljenja, refresh, onOpen }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const name = (id) => odeljenja.find((o) => o.id === id)?.naziv ?? id
  const act = async (fn) => {
    setBusy(true); setError(null)
    try { await fn(p.id); refresh() } catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <article className="rounded-lg bg-surface-low p-md flex flex-col gap-sm">
      <div className="flex items-start gap-md">
        <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${SHIFT[p.smena].cls}`}><Icon name={SHIFT[p.smena].icon} size={18} /></span>
        <div className="flex flex-col min-w-0">
          <span className="font-label text-label-lg">{p.ime ?? p.sestra_id}</span>
          <span className="font-body text-label-sm text-on-surface-variant">
            {name(p.od_odeljenja)} to <b className="text-on-surface">{name(p.do_odeljenja)}</b>
          </span>
          <span className="font-body text-label-sm text-on-surface-variant">{nice(p.datum, { weekday: 'long', month: 'short', day: 'numeric' })}, {SHIFT[p.smena].label.toLowerCase()} shift</span>
        </div>
        <button type="button" onClick={() => onOpen(p)} aria-label="Open shift" title="Open shift"
          className="ml-auto w-9 h-9 rounded-full hover:bg-surface-high inline-flex items-center justify-center shrink-0 focus-ring">
          <Icon name="open_in_new" size={18} />
        </button>
      </div>
      <ErrorNote error={error} />
      <div className="flex gap-sm">
        <button type="button" disabled={busy} onClick={() => act(api.odobri)}
          className="flex-1 inline-flex items-center justify-center gap-xs rounded-md bg-tertiary text-on-tertiary px-md py-sm font-label text-label-lg hover:opacity-90 disabled:opacity-50 focus-ring">
          <Icon name="check" size={18} />Approve
        </button>
        <button type="button" disabled={busy} onClick={() => act(api.odbij)}
          className="flex-1 inline-flex items-center justify-center rounded-md bg-surface-high px-md py-sm font-label text-label-lg hover:opacity-90 disabled:opacity-50 focus-ring">
          Decline
        </button>
      </div>
    </article>
  )
}
