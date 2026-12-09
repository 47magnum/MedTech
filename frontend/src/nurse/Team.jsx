import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Loading, Pill, SHIFT, initials, kindOf, nice } from '../ui'

// Ko radi sa sestrom u njenim smenama (mockup team_roster)
export default function Team({ nurse, config }) {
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
    <div className="flex flex-col gap-lg">
      <div>
        <h1 className="font-headline text-headline-lg">Team on shift</h1>
        <p className="font-body text-body-md text-on-surface-variant mt-xs">Pick one of your shifts to see who works it with you.</p>
      </div>
      <ErrorNote error={error} />
      {!shifts ? <Loading what="your shifts" /> : shifts.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">You have no shifts scheduled yet.</p>
      ) : (
        <div className="grid lg:grid-cols-[260px_minmax(0,1fr)] gap-xl items-start">
          <nav aria-label="Your shifts" className="flex lg:flex-col flex-wrap gap-sm">
            {shifts.map((s) => {
              const on = active && key(active) === key(s)
              return (
                <button key={key(s)} type="button" onClick={() => setActive(s)} aria-pressed={on}
                  className={`flex items-center gap-sm rounded-full lg:rounded-lg px-md py-sm text-left transition-all focus-ring ${SHIFT[kindOf(s)].cls} ${on ? 'ring-2 ring-on-surface ring-offset-2 ring-offset-surface' : ''}`}>
                  <Icon name={SHIFT[s.smena].icon} size={18} />
                  <span className="flex flex-col">
                    <span className="font-label text-label-lg">{nice(s.datum)}</span>
                    <span className="hidden lg:block font-mono text-mono-xs">{s.pocetak}–{s.kraj}, {s.odeljenje_id}</span>
                  </span>
                </button>
              )
            })}
          </nav>

          {active && (
            <section aria-live="polite" className="flex flex-col gap-md">
              <div>
                <h2 className="font-headline text-headline-md">{nice(active.datum, { weekday: 'long', month: 'long', day: 'numeric' })}, {SHIFT[active.smena].label.toLowerCase()} shift</h2>
                <p className="font-body text-body-md text-on-surface-variant mt-xs">
                  {active.odeljenje}, {active.pocetak} to {active.kraj}{team ? `. ${team.length} nurses.` : ''}
                </p>
              </div>
              {!team ? <Loading what="team" /> : (
                <ul className="grid sm:grid-cols-2 gap-sm">
                  {team.map((m) => {
                    const you = m.sestra_id === nurse.id
                    return (
                      <li key={m.sestra_id} className={`rounded-lg bg-surface-low p-md flex items-center gap-md ${you ? 'ring-2 ring-on-surface' : ''}`}>
                        <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 font-label text-label-lg ${SHIFT[m.je_pozajmica ? 'oncall' : active.smena].cls}`}>
                          {initials(m.ime)}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-md truncate">{m.ime}{you ? ' (you)' : ''}</span>
                          <span className="font-body text-label-sm text-on-surface-variant">{m.je_charge_nurse ? 'Charge nurse' : 'Staff nurse'}</span>
                        </div>
                        {m.je_pozajmica && <Pill kind="oncall" className="ml-auto"><Icon name="phone_in_talk" size={15} />On call</Pill>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
