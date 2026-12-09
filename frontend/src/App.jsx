import { useEffect, useState } from 'react'
import { api } from './api'
import { ErrorNote, Icon, Loading, ThemeToggle, useTheme } from './ui'
import NurseApp from './nurse/NurseApp'
import ManagerApp from './manager/ManagerApp'

// Nema login-a (demo): bira se menadžer ili sestra iz liste, pamti se u localStorage
export default function App() {
  const [dark, setDark] = useTheme()
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'))
  const [boot, setBoot] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    Promise.all([api.config(), api.sestre(), api.odeljenja()])
      .then(([config, sestre, odeljenja]) => setBoot({ config, sestre, odeljenja }))
      .catch((e) => setError(`Backend is not reachable (${e.message}). Start it with: uvicorn backend.main:app`))
  }, [])

  const choose = (u) => { localStorage.setItem('user', JSON.stringify(u)); setUser(u) }
  const props = { ...boot, dark, setDark, onSwitch: () => choose(null) }

  if (error) return <div className="p-lg"><ErrorNote error={error} /></div>
  if (!boot) return <Loading />
  if (user?.role === 'manager') return <ManagerApp {...props} />
  if (user?.role === 'nurse') return <NurseApp {...props} nurse={boot.sestre.find((s) => s.id === user.id)} />
  return <Login {...boot} dark={dark} setDark={setDark} onChoose={choose} />
}

function Login({ sestre, odeljenja, dark, setDark, onChoose }) {
  const [id, setId] = useState('N001')
  const dept = Object.fromEntries(odeljenja.map((o) => [o.id, o.naziv]))
  return (
    <div className="min-h-screen flex items-center justify-center p-lg">
      <div className="w-full max-w-[480px] flex flex-col gap-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-sm">
            <div className="w-11 h-11 rounded-md bg-primary text-on-primary flex items-center justify-center"><Icon name="medical_services" size={24} /></div>
            <div>
              <h1 className="font-headline text-headline-lg">WardPulse</h1>
              <p className="font-label text-label-sm text-on-surface-variant">Staffing across departments</p>
            </div>
          </div>
          <ThemeToggle dark={dark} setDark={setDark} />
        </div>

        <button type="button" onClick={() => onChoose({ role: 'manager' })}
          className="rounded-lg bg-surface-low hover:bg-surface-mid p-lg flex items-center gap-md text-left transition-colors">
          <span className="w-10 h-10 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center"><Icon name="dashboard" /></span>
          <span className="flex flex-col">
            <span className="font-title text-title-md">Nurse manager</span>
            <span className="font-body text-body-md text-on-surface-variant">See every department's week and approve on-call nurses</span>
          </span>
          <Icon name="chevron_right" className="ml-auto text-on-surface-variant" />
        </button>

        <div className="rounded-lg bg-surface-low p-lg flex flex-col gap-md">
          <div className="flex items-center gap-md">
            <span className="w-10 h-10 rounded-md bg-secondary text-on-secondary flex items-center justify-center"><Icon name="badge" /></span>
            <span className="flex flex-col">
              <span className="font-title text-title-md">Nurse</span>
              <span className="font-body text-body-md text-on-surface-variant">See your shifts, your team and your preferences</span>
            </span>
          </div>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">Continue as</span>
            <select value={id} onChange={(e) => setId(e.target.value)}
              className="rounded-md bg-surface border border-outline-variant px-md py-sm font-body text-body-md">
              {sestre.map((s) => (
                <option key={s.id} value={s.id}>{s.ime}, {dept[s.maticno_odeljenje_id]}{s.je_charge_nurse ? ' (charge)' : ''}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => onChoose({ role: 'nurse', id })}
            className="inline-flex items-center justify-center gap-sm rounded-md bg-primary text-on-primary px-lg py-md hover:opacity-90">
            <Icon name="login" size={18} /><span className="font-label text-label-lg">Continue</span>
          </button>
        </div>
      </div>
    </div>
  )
}
