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

// Telefon: jedna kolona i tabovi dole (mockupi). Računar: šire, tabovi u zaglavlju.
export default function NurseApp({ nurse, odeljenja, config, dark, setDark, onSwitch }) {
  const [tab, setTab] = useState('calendar')
  const dept = Object.fromEntries(odeljenja.map((o) => [o.id, o]))
  const props = { nurse, dept, config }
  return (
    <div className="min-h-screen w-full max-w-[480px] lg:max-w-[1180px] mx-auto flex flex-col">
      <Header subtitle={`RN ${nurse.ime}, ${dept[nurse.maticno_odeljenje_id].naziv}`} dark={dark} setDark={setDark} onSwitch={onSwitch}>
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
      </Header>
      <main className="flex-1 px-lg lg:px-xl pt-sm pb-xl flex flex-col gap-lg">
        {tab === 'calendar' && <Calendar {...props} />}
        {tab === 'team' && <Team {...props} />}
        {tab === 'settings' && <Settings {...props} />}
      </main>
      <nav className="lg:hidden sticky bottom-0 z-20 bg-surface-low border-t border-outline-variant px-sm py-sm">
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
      </nav>
    </div>
  )
}
