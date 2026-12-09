import { useEffect, useState } from 'react'
import { api } from '../api'
import { Icon } from '../ui'

// Pre / posle odobrenih pozajmica, za nedelju koja se planira (README 11)
const ITEMS = [
  ['smene_sa_manjkom', 'Understaffed shifts', 'group_remove', (v) => v],
  ['overtime_sati', 'Overtime hours', 'more_time', (v) => v],
  ['sestre_u_crvenom', 'Nurses in the red', 'local_fire_department', (v) => v],
  ['charge_pokrivenost_pct', 'Charge nurse coverage', 'shield_person', (v) => `${v}%`],
]

export default function Metrics({ version }) {
  const [m, setM] = useState(null)
  useEffect(() => { api.metrike().then(setM).catch(() => setM(null)) }, [version])
  return (
    <section aria-label="Before and after" className="grid grid-cols-2 lg:grid-cols-4 gap-sm">
      {ITEMS.map(([k, label, icon, fmt]) => {
        const changed = m && m.pre[k] !== m.posle[k]
        return (
          <div key={k} className="rounded-lg bg-surface-low p-md flex items-center gap-md">
            <span className="w-10 h-10 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0"><Icon name={icon} /></span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-sm text-on-surface-variant">{label}</span>
              <span className="font-headline text-headline-md tabular-nums">
                {m ? (changed ? <>{fmt(m.pre[k])} <span className="text-on-surface-variant">→</span> {fmt(m.posle[k])}</> : fmt(m.posle[k])) : '…'}
              </span>
            </div>
          </div>
        )
      })}
    </section>
  )
}
