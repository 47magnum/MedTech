import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { Header, Tabs, Toast, useToast } from '../ui'
import WeekCalendar from './WeekCalendar'
import Proposals from './Proposals'
import Workload from './Workload'
import Metrics from './Metrics'

const TABS = [
  { id: 'calendar', icon: 'calendar_month', label: 'Calendar' },
  { id: 'proposals', icon: 'phone_in_talk', label: 'On call' },
  { id: 'workload', icon: 'monitor_heart', label: 'Workload' },
]

// Desktop prikaz za menadžera (README 9): bez mockupa, u WardPulse stilu
export default function ManagerApp({ sestre, odeljenja, config, dark, setDark, onSwitch }) {
  const [tab, setTab] = useState('calendar')
  const [version, setVersion] = useState(0) // raste posle svake izmene → svi ekrani se osvežavaju
  const [proposals, setProposals] = useState(null)
  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  const [toast, notify, closeToast] = useToast()

  useEffect(() => {
    const ime = Object.fromEntries(sestre.map((s) => [s.id, s.ime]))
    api.predlozi()
      .then((r) => setProposals({ ...r, predlozi: r.predlozi.map((p) => ({ ...p, ime: ime[p.sestra_id] })) }))
      .catch(() => setProposals({ predlozi: [], nepopunjeno: [] }))
  }, [version])

  const n = proposals?.predlozi.length
  const tabs = TABS.map((t) => (t.id === 'proposals' && n ? { ...t, label: `On call (${n})` } : t))
  const props = { sestre, odeljenja, config, version, refresh, proposals, notify }
  return (
    <div className="min-h-screen w-full max-w-[1680px] mx-auto flex flex-col">
      <Header subtitle="Nurse manager, all departments" dark={dark} setDark={setDark} onSwitch={onSwitch}>
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
      </Header>
      <div className="lg:hidden px-lg pb-md"><Tabs tabs={tabs} active={tab} onChange={setTab} /></div>
      <main className="flex-1 px-lg lg:px-xl pt-sm pb-section flex flex-col gap-xl">
        {tab === 'calendar' && <WeekCalendar {...props} />}
        {tab === 'proposals' && <Proposals {...props} />}
        {tab === 'workload' && <Workload {...props} />}
        <Metrics version={version} />
      </main>
      <Toast toast={toast} onClose={closeToast} />
    </div>
  )
}
