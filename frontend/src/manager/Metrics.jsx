import { useEffect, useState } from 'react'
import { api } from '../api'

// Pre / posle odobrenih pozajmica, za nedelju koja se planira (README 11)
const ITEMS = [
  ['smene_sa_manjkom', 'Short-staffed shifts', (v) => v],
  ['charge_pokrivenost_pct', 'Shifts with a charge nurse', (v) => `${v}%`],
  ['sestre_u_crvenom', 'Overloaded nurses', (v) => v],
  ['overtime_sati', 'Overtime hours', (v) => v],
]

export default function Metrics({ version }) {
  const [m, setM] = useState(null)
  useEffect(() => { api.metrike().then(setM).catch(() => setM(null)) }, [version])
  if (!m) return null
  return (
    <section aria-labelledby="metrics-title" className="border-t border-outline-variant pt-lg flex flex-col gap-md">
      <h2 id="metrics-title" className="font-headline text-headline-md">This week, before and after your approvals</h2>
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-lg">
        {ITEMS.map(([k, label, fmt]) => {
          const changed = m.pre[k] !== m.posle[k]
          return (
            <div key={k}>
              <dt className="font-body text-label-sm text-on-surface-variant">{label}</dt>
              <dd className="font-headline text-headline-lg tabular-nums mt-xs">
                {changed && <span className="text-on-surface-variant line-through decoration-2 mr-sm">{fmt(m.pre[k])}</span>}
                {fmt(m.posle[k])}
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
