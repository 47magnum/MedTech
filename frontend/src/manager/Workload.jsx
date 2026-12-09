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
          <p className="font-body text-body-md text-on-surface-variant">
            Score 0–100 from the last 7 days: hours, consecutive shifts, floats and overtime this month, short rest. {red} in the red.
          </p>
        </div>
        <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department filter"
          className="rounded-full bg-surface-low px-md py-sm font-label text-label-lg">
          <option value="">All departments</option>
          {odeljenja.map((o) => <option key={o.id} value={o.id}>{o.naziv}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto rounded-lg bg-surface-low">
        <table className="w-full text-left font-body text-body-md">
          <thead className="font-label text-label-sm text-on-surface-variant">
            <tr>
              {['Nurse', 'Home', 'Score', 'Hours (7d)', 'In a row', 'Floats (mo)', 'Overtime (mo)', 'Short rest'].map((h) => (
                <th key={h} className="px-md py-sm">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {shown.map((r) => (
              <tr key={r.sestra_id} className={r.u_crvenom ? 'bg-error-container text-on-error-container' : ''}>
                <td className="px-md py-sm font-label text-label-lg">
                  {r.u_crvenom && <Icon name="local_fire_department" size={16} fill className="mr-xs" />}{r.ime}
                  <span className="font-mono text-mono-xs opacity-70 ml-xs">{r.sestra_id}</span>
                </td>
                <td className="px-md py-sm font-mono text-mono-xs">{r.maticno_odeljenje_id}</td>
                <td className="px-md py-sm">
                  <div className="flex items-center gap-sm">
                    <div className="w-24 h-2 rounded-full bg-surface-high overflow-hidden" aria-hidden="true">
                      <div className={`h-full ${bar(r.ocena)}`} style={{ width: `${r.ocena}%` }} />
                    </div>
                    <span className="font-mono tabular-nums">{r.ocena}</span>
                  </div>
                </td>
                {[r.sati_7d, r.uzastopne, r.pozajmice_mesec, r.overtime_h_mesec, r.odmor_prekrsaja].map((v, i) => (
                  <td key={i} className="px-md py-sm font-mono tabular-nums">{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
