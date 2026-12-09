import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Loading } from '../ui'

// Opterećenje sestara, sestre u crvenom na vrhu (README 4.8)
export default function Workload({ odeljenja, version }) {
  const [rows, setRows] = useState(null)
  const [dept, setDept] = useState('')
  const [error, setError] = useState(null)
  useEffect(() => { api.opterecenje().then(setRows).catch((e) => setError(e.message)) }, [version])

  if (error) return <ErrorNote error={error} />
  if (!rows) return <Loading />
  const shown = rows.filter((r) => !dept || r.maticno_odeljenje_id === dept)
  const red = rows.filter((r) => r.u_crvenom).length
  const bar = (v) => (v >= 70 ? 'bg-error' : v >= 40 ? 'bg-pending' : 'bg-tertiary')

  return (
    <section className="flex flex-col gap-md">
      <div className="flex flex-wrap items-end justify-between gap-md">
        <div>
          <h1 className="font-headline text-headline-lg">Nurse workload</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-xs max-w-[70ch]">
            A score from 0 to 100 built from hours worked in the last 7 days, shifts in a row, on-call shifts and overtime this month,
            and short rest between shifts. {red ? `${red} ${red === 1 ? 'nurse is' : 'nurses are'} overloaded.` : 'Nobody is overloaded.'}
          </p>
        </div>
        <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department filter"
          className="rounded-full bg-surface-low px-md py-sm font-label text-label-sm focus-ring">
          <option value="">All departments</option>
          {odeljenja.map((o) => <option key={o.id} value={o.id}>{o.naziv}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto rounded-lg bg-surface-low">
        <table className="w-full text-left font-body text-body-md">
          <thead className="font-label text-label-sm text-on-surface-variant">
            <tr>
              {['Nurse', 'Home department', 'Score', 'Hours, 7 days', 'Shifts in a row', 'On call this month', 'Overtime this month', 'Short rests'].map((h) => (
                <th key={h} className="px-md py-md font-body">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {shown.map((r) => (
              <tr key={r.sestra_id} className={r.u_crvenom ? 'bg-error-container text-on-error-container' : ''}>
                <td className="px-md py-sm font-label text-label-lg">
                  {r.u_crvenom && <Icon name="local_fire_department" size={16} fill className="mr-xs" />}{r.ime}
                  
                </td>
                <td className="px-md py-sm">{odeljenja.find((o) => o.id === r.maticno_odeljenje_id)?.naziv}</td>
                <td className="px-md py-sm">
                  <div className="flex items-center gap-sm">
                    <div className="w-24 h-2 rounded-full bg-surface-high overflow-hidden" aria-hidden="true">
                      <div className={`h-full ${bar(r.ocena)}`} style={{ width: `${r.ocena}%` }} />
                    </div>
                    <span className="tabular-nums font-label text-label-lg">{Math.round(r.ocena)}</span>
                  </div>
                </td>
                {[r.sati_7d, r.uzastopne, r.pozajmice_mesec, r.overtime_h_mesec, r.odmor_prekrsaja].map((v, i) => (
                  <td key={i} className="px-md py-sm tabular-nums">{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
