import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Pill, SHIFT, initials, nice } from '../ui'

// Ko radi sa sestrom u njenim smenama (mockup team_roster)
export default function Team({ nurse, dept, config }) {
  const [shifts, setShifts] = useState(null)
  const [active, setActive] = useState(null)
  const [team, setTeam] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.kalendar(nurse.id).then((k) => {
      setShifts(k.smene)
      setActive(k.smene.find((s) => s.datum > config.danas) ?? k.smene.at(-1) ?? null)
    }).catch((e) => setError(e.message))
  }, [nurse.id])

  useEffect(() => {
    if (!active) return
    setTeam(null)
    api.tim(active.odeljenje_id, active.datum, active.smena).then(setTeam).catch((e) => setError(e.message))
  }, [active])

  const key = (s) => `${s.datum}-${s.smena}`
  return (
    <>
      <section className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">Team on Shift</h1>
        <p className="font-body text-body-md text-on-surface-variant">See who is working alongside you.</p>
      </section>
      <ErrorNote error={error} />
      {shifts?.length === 0 && <p className="font-body text-body-md text-on-surface-variant">No shifts scheduled.</p>}

      <section aria-label="Select shift" className="flex flex-wrap gap-xs">
        {shifts?.map((s) => (
          <button key={key(s)} type="button" onClick={() => setActive(s)}
            className={`inline-flex items-center gap-xs rounded-full px-md py-xs transition-all ${SHIFT[s.je_pozajmica ? 'float' : s.smena].cls} ${
              active && key(active) === key(s) ? 'ring-2 ring-on-surface' : ''}`}>
            <Icon name={SHIFT[s.smena].icon} size={14} />
            <span className="font-label text-label-sm">{nice(s.datum, { month: 'short', day: 'numeric' })} · {s.pocetak.slice(0, 2)}–{s.kraj.slice(0, 2)}</span>
          </button>
        ))}
      </section>

      {active && (
        <section className="rounded-lg bg-surface-low p-md flex items-center justify-between gap-sm">
          <div className="flex flex-col">
            <span className="font-title text-title-md">{nice(active.datum)} · {SHIFT[active.smena].label} Shift</span>
            <span className="font-body text-body-md text-on-surface-variant">
              {active.pocetak} – {active.kraj} · {active.odeljenje}{team ? ` · ${team.length} nurses` : ''}
            </span>
          </div>
          <Pill kind={active.je_pozajmica ? 'float' : active.smena}>
            <Icon name={SHIFT[active.smena].icon} size={14} />{active.je_pozajmica ? 'Float' : SHIFT[active.smena].label}
          </Pill>
        </section>
      )}

      <section aria-label="Nurses on shift" className="flex flex-col gap-sm">
        {team?.map((m) => {
          const you = m.sestra_id === nurse.id
          const kind = m.je_pozajmica ? 'float' : active.smena
          return (
            <article key={m.sestra_id} className="rounded-lg bg-surface-low p-md flex items-center justify-between gap-md">
              <div className="flex items-center gap-md min-w-0">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-label text-label-lg ${SHIFT[kind].cls}`}>
                  {initials(m.ime)}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-title-md truncate">RN {m.ime}{you ? ' (You)' : ''}</span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    {m.je_charge_nurse ? 'Charge Nurse' : 'Staff Nurse'}{m.je_pozajmica ? ' · Float' : ''}
                  </span>
                </div>
              </div>
              {m.je_charge_nurse ? <Pill kind="bg-tertiary text-on-tertiary"><Icon name="shield_person" size={14} />Charge</Pill>
                : m.je_pozajmica ? <Pill kind="float"><Icon name="swap_horiz" size={14} />Float</Pill> : null}
            </article>
          )
        })}
      </section>
    </>
  )
}
