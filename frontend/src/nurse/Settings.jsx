import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Spinner, nice } from '../ui'

// Obrazac iz mockupa → broj_smena_zeli u dostupnost.csv
// shortcut: 4×10 se čuva samo kao "4 smene"; smene od 10 h ne postoje u podacima
const PATTERNS = [
  { n: null, title: 'Whatever works', sub: 'No preference, any shift length', badge: <Icon name="all_inclusive" />, cls: 'bg-surface-high text-on-surface' },
  { n: 3, title: '3 days of 12 hours', sub: '36 hours a week', badge: '3×12', cls: 'bg-secondary text-on-secondary' },
  { n: 4, title: '4 days of 10 hours', sub: '40 hours a week', badge: '4×10', cls: 'bg-primary text-on-primary' },
  { n: 5, title: '5 days of 8 hours', sub: '40 hours a week', badge: '5×8', cls: 'bg-tertiary text-on-tertiary' },
]
const TIMES = [['dan', 'Days', 'wb_sunny'], ['noc', 'Nights', 'bedtime'], ['svejedno', 'Either', 'all_inclusive']]

export default function Settings({ nurse, dept }) {
  const [form, setForm] = useState(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.dostupnost(nurse.id).then((d) => setForm({ ...d, preferencija: d.preferencija ?? 'svejedno' })).catch((e) => setError(e.message))
  }, [nurse.id])

  if (!form) return <ErrorNote error={error} />
  const set = (patch) => { setForm({ ...form, ...patch }); setSaved(false) }

  const save = async () => {
    setError(null); setSaving(true)
    try {
      // dani (ne može / radije ne) se više ne menjaju u aplikaciji, šaljemo postojeće da se ne obrišu
      await api.sacuvajDostupnost(nurse.id, {
        nedelja_od: form.nedelja_od, broj_smena_zeli: form.broj_smena_zeli, preferencija: form.preferencija, dani: form.dani,
      })
      setSaved(true)
    } catch (e) { setError(e.message) } finally { setSaving(false) }
  }

  return (
    <div className="flex flex-col gap-lg">
      <div>
        <h1 className="font-headline text-headline-lg">Settings</h1>
        <p className="font-body text-body-md text-on-surface-variant mt-xs">
          Your preferences for the week of {nice(form.nedelja_od, { month: 'long', day: 'numeric' })}. The manager plans around them.
        </p>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-xl items-start">
        <section aria-labelledby="pref-title" className="rounded-xl bg-surface-low p-lg flex flex-col gap-lg">
          <div className="flex flex-col gap-sm">
            <h2 id="pref-title" className="font-headline text-headline-md">How do you want to work?</h2>
            <div role="radiogroup" aria-labelledby="pref-title" className="grid sm:grid-cols-2 gap-sm">
              {PATTERNS.map((p) => {
                const on = p.n === form.broj_smena_zeli
                return (
                  <button key={p.title} type="button" role="radio" aria-checked={on} onClick={() => set({ broj_smena_zeli: p.n })}
                    className={`rounded-lg bg-surface p-md flex items-center gap-md text-left transition-all focus-ring ${on ? 'ring-2 ring-on-surface' : 'hover:bg-surface-mid'}`}>
                    <span className={`w-12 h-12 rounded-md flex items-center justify-center shrink-0 font-mono text-label-sm ${p.cls}`}>{p.badge}</span>
                    <span className="flex flex-col min-w-0">
                      <span className="font-title text-title-md">{p.title}</span>
                      <span className="font-body text-label-sm text-on-surface-variant">{p.sub}</span>
                    </span>
                    <Icon name={on ? 'check_circle' : 'radio_button_unchecked'} size={22} fill={on} className={`ml-auto ${on ? '' : 'text-outline'}`} />
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col gap-sm">
            <h2 id="time-title" className="font-headline text-headline-md">Days or nights?</h2>
            <div role="radiogroup" aria-labelledby="time-title" className="grid grid-cols-3 gap-sm">
              {TIMES.map(([v, label, icon]) => {
                const on = form.preferencija === v
                return (
                  <button key={v} type="button" role="radio" aria-checked={on} onClick={() => set({ preferencija: v })}
                    className={`inline-flex items-center justify-center gap-sm rounded-lg px-md py-md font-label text-label-lg transition-all focus-ring ${
                      on ? `${v === 'dan' ? 'bg-secondary text-on-secondary' : v === 'noc' ? 'bg-primary text-on-primary' : 'bg-surface-high'} ring-2 ring-on-surface` : 'bg-surface hover:bg-surface-mid'}`}>
                    <Icon name={icon} size={18} />{label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col gap-sm">
            <button type="button" onClick={save} disabled={saving}
              className="inline-flex items-center justify-center gap-sm rounded-lg bg-primary text-on-primary px-lg py-md hover:opacity-90 disabled:opacity-70 focus-ring">
              {saving ? <Spinner /> : <Icon name="check" size={18} />}
              <span className="font-label text-label-lg">{saving ? 'Saving…' : 'Save preferences'}</span>
            </button>
            {saved && (
              <p role="status" className="pop-in rounded-lg bg-tertiary text-on-tertiary px-md py-sm flex items-center gap-sm font-body text-body-md">
                <Icon name="check_circle" size={18} fill />Preferences saved.
              </p>
            )}
            <ErrorNote error={error} />
          </div>
        </section>

        <section aria-labelledby="profile-title" className="rounded-xl bg-surface-low p-lg flex flex-col gap-md">
          <h2 id="profile-title" className="font-headline text-headline-md">Profile</h2>
          <dl className="flex flex-col gap-md">
            {[
              ['Name', `RN ${nurse.ime}`],
              ['Home department', dept[nurse.maticno_odeljenje_id].naziv],
              ['Role', nurse.je_charge_nurse ? 'Charge nurse' : 'Staff nurse'],
              ['Qualifications', nurse.kvalifikacije?.replaceAll(';', ', ') || 'None listed'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="font-body text-label-sm text-on-surface-variant">{k}</dt>
                <dd className="font-label text-label-lg">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  )
}
