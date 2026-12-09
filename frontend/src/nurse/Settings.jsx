import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, addDays, nice } from '../ui'

// Obrazac iz mockupa → broj_smena_zeli u dostupnost.csv
// shortcut: 4×10 se čuva samo kao "4 smene"; smene od 10 h ne postoje u podacima
const PATTERNS = [
  { n: null, title: 'Default (Whatever works)', sub: 'No preference · Any shift length', badge: <Icon name="all_inclusive" />, cls: 'bg-surface-high text-on-surface' },
  { n: 3, title: '3 days · 12 hours', sub: 'Three 12-hr shifts/week (36 hrs)', badge: '3×12', cls: 'bg-secondary text-on-secondary' },
  { n: 4, title: '4 days · 10 hours', sub: 'Four 10-hr shifts/week (40 hrs)', badge: '4×10', cls: 'bg-primary text-on-primary' },
  { n: 5, title: '5 days · 8 hours', sub: 'Five 8-hr shifts/week (40 hrs)', badge: '5×8', cls: 'bg-tertiary text-on-tertiary' },
]
const TIMES = [['dan', 'Day', 'wb_sunny'], ['noc', 'Night', 'bedtime'], ['svejedno', 'Any', 'all_inclusive']]
const STATUS = [['moze', 'Can', 'bg-tertiary text-on-tertiary'], ['radije_ne', 'Rather not', 'bg-pending-container text-on-pending-container'], ['ne_moze', "Can't", 'bg-pending text-on-pending']]

export default function Settings({ nurse, dept }) {
  const [open, setOpen] = useState(true)
  const [form, setForm] = useState(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.dostupnost(nurse.id).then((d) => setForm({
      ...d, preferencija: d.preferencija ?? 'svejedno',
      dani: Object.fromEntries(d.dani.map((x) => [x.datum, x.status])),
    })).catch((e) => setError(e.message))
  }, [nurse.id])

  if (!form) return <ErrorNote error={error} />
  const set = (patch) => { setForm({ ...form, ...patch }); setSaved(false) }
  const week = Array.from({ length: 7 }, (_, i) => addDays(form.nedelja_od, i))
  const pattern = PATTERNS.find((p) => p.n === form.broj_smena_zeli) ?? PATTERNS[0]

  const save = async () => {
    setError(null)
    try {
      await api.sacuvajDostupnost(nurse.id, {
        nedelja_od: form.nedelja_od, broj_smena_zeli: form.broj_smena_zeli, preferencija: form.preferencija,
        dani: Object.entries(form.dani).filter(([, s]) => s !== 'moze').map(([datum, status]) => ({ datum, status })),
      })
      setSaved(true)
    } catch (e) { setError(e.message) }
  }

  return (
    <>
      <section className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">Settings</h1>
        <p className="font-body text-body-md text-on-surface-variant">Manage your shift preferences and availability for next week.</p>
      </section>

      <section aria-label="Weekly schedule preferences" className="rounded-lg bg-surface-low border border-outline-variant overflow-hidden">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
          className="w-full p-lg flex items-center justify-between gap-md text-left hover:bg-surface-mid transition-colors">
          <div className="flex items-center gap-md min-w-0">
            <span className="w-10 h-10 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0"><Icon name="tune" /></span>
            <div className="flex flex-col min-w-0">
              <h2 className="font-headline text-headline-md">Shift Preferences</h2>
              <span className="font-label text-label-sm text-on-surface-variant truncate">
                Week of {nice(form.nedelja_od, { month: 'short', day: 'numeric' })} · {pattern.title}
              </span>
            </div>
          </div>
          <Icon name={open ? 'expand_less' : 'expand_more'} size={22} className="text-on-surface-variant" />
        </button>

        {open && (
          <div className="px-md pb-md pt-sm flex flex-col gap-sm border-t border-outline-variant">
            {PATTERNS.map((p) => {
              const on = p === pattern
              return (
                <button key={p.title} type="button" onClick={() => set({ broj_smena_zeli: p.n })}
                  className={`rounded-md bg-surface p-md flex items-center justify-between gap-md text-left transition-all ${on ? 'ring-2 ring-on-surface' : ''}`}>
                  <div className="flex items-center gap-md">
                    <span className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 font-mono text-mono-xs ${p.cls}`}>{p.badge}</span>
                    <div className="flex flex-col gap-xs">
                      <span className="font-title text-title-md">{p.title}</span>
                      <span className="font-body text-body-md text-on-surface-variant">{p.sub}</span>
                    </div>
                  </div>
                  <Icon name={on ? 'check_circle' : 'radio_button_unchecked'} size={22} className={on ? '' : 'text-on-surface-variant'} />
                </button>
              )
            })}

            <h3 className="font-title text-title-md pt-sm">Preferred shift</h3>
            <div className="grid grid-cols-3 gap-xs">
              {TIMES.map(([v, label, icon]) => (
                <button key={v} type="button" onClick={() => set({ preferencija: v })} aria-pressed={form.preferencija === v}
                  className={`inline-flex items-center justify-center gap-xs rounded-md px-sm py-sm font-label text-label-lg ${
                    form.preferencija === v ? 'bg-primary-container text-on-primary-container ring-2 ring-on-surface' : 'bg-surface'}`}>
                  <Icon name={icon} size={16} />{label}
                </button>
              ))}
            </div>

            <h3 className="font-title text-title-md pt-sm">Availability</h3>
            <div className="flex flex-col gap-xs">
              {week.map((d) => {
                const cur = form.dani[d] ?? 'moze'
                return (
                  <div key={d} className="rounded-md bg-surface px-md py-sm flex items-center justify-between gap-sm">
                    <span className="font-label text-label-lg w-24">{nice(d)}</span>
                    <div className="flex gap-xs" role="radiogroup" aria-label={`Availability ${nice(d)}`}>
                      {STATUS.map(([v, label, cls]) => (
                        <button key={v} type="button" role="radio" aria-checked={cur === v}
                          onClick={() => set({ dani: { ...form.dani, [d]: v } })}
                          className={`rounded-full px-sm py-xs font-label text-label-sm transition-all ${cur === v ? `${cls} ring-2 ring-on-surface` : 'bg-surface-low text-on-surface-variant'}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>

            <button type="button" onClick={save}
              className="w-full inline-flex items-center justify-center gap-sm rounded-md bg-primary text-on-primary px-lg py-md hover:opacity-90 mt-xs">
              <Icon name="check" size={18} /><span className="font-label text-label-lg">Save preference</span>
            </button>
            {saved && (
              <div role="status" className="rounded-md bg-tertiary text-on-tertiary px-md py-sm flex items-center gap-sm font-body text-body-md">
                <Icon name="check_circle" size={18} />Preference saved.
              </div>
            )}
            <ErrorNote error={error} />
          </div>
        )}
      </section>

      <section aria-label="Profile" className="flex flex-col gap-sm">
        <h2 className="font-headline text-headline-md">General</h2>
        <div className="rounded-lg bg-surface-low divide-y divide-outline-variant">
          {[
            ['local_hospital', 'Home Department', dept[nurse.maticno_odeljenje_id].naziv],
            ['badge', 'Profile & Role', `RN ${nurse.ime} · ${nurse.je_charge_nurse ? 'Charge Nurse' : 'Staff Nurse'}`],
            ['verified', 'Qualifications', nurse.kvalifikacije?.replaceAll(';', ', ') || '—'],
          ].map(([icon, title, sub]) => (
            <div key={title} className="p-md flex items-center gap-md">
              <Icon name={icon} className="text-on-surface-variant" />
              <div className="flex flex-col">
                <span className="font-title text-title-md">{title}</span>
                <span className="font-label text-label-sm text-on-surface-variant">{sub}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
