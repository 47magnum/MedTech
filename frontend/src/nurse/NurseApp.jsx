import { useState } from 'react'
import { Header, Tabs } from '../ui'
import Calendar from './Calendar'
import Team from './Team'
import Settings from './Settings'

const TABS = [
  { id: 'calendar', icon: 'calendar_month', label: 'Calendar' },
  { id: 'team', icon: 'group', label: 'Team' },
  { id: 'settings', icon: 'settings', label: 'Settings' },
]

// Mobilni prikaz za sestru (mockupi shift_calendar, team_roster, settings)
export default function NurseApp({ nurse, odeljenja, config, dark, setDark, onSwitch }) {
  const [tab, setTab] = useState('calendar')
  const dept = Object.fromEntries(odeljenja.map((o) => [o.id, o]))
  const props = { nurse, dept, config }
  return (
    <div className="min-h-screen w-full max-w-[430px] mx-auto flex flex-col">
      <Header subtitle={`RN ${nurse.ime} · ${dept[nurse.maticno_odeljenje_id].naziv}`} dark={dark} setDark={setDark} onSwitch={onSwitch} />
      <main className="flex-1 px-lg pb-md flex flex-col gap-sm">
        {tab === 'calendar' && <Calendar {...props} />}
        {tab === 'team' && <Team {...props} />}
        {tab === 'settings' && <Settings {...props} />}
      </main>
      <nav className="sticky bottom-0 z-20 bg-surface-low border-t border-outline-variant px-sm py-sm">
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
      </nav>
    </div>
  )
}
