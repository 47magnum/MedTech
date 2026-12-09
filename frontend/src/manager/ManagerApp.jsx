import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { Header, Tabs } from '../ui'
import WeekCalendar from './WeekCalendar'
import Proposals from './Proposals'
import Workload from './Workload'
import Metrics from './Metrics'

const TABS = [
  { id: 'calendar', icon: 'calendar_month', label: 'Calendar' },
  { id: 'proposals', icon: 'swap_horiz', label: 'Float proposals' },
  { id: 'workload', icon: 'monitor_heart', label: 'Workload' },
]

// Desktop prikaz za menadžera (README 9): bez mockupa, u WardPulse stilu
export default function ManagerApp({ sestre, odeljenja, config, dark, setDark, onSwitch }) {
  const [tab, setTab] = useState('calendar')
  const [version, setVersion] = useState(0) // raste posle svake izmene → svi ekrani se osvežavaju
  const [proposals, setProposals] = useState(null)
  const refresh = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    const ime = Object.fromEntries(sestre.map((s) => [s.id, s.ime]))
    api.predlozi()
      .then((r) => setProposals({ ...r, predlozi: r.predlozi.map((p) => ({ ...p, ime: ime[p.sestra_id] })) }))
      .catch(() => setProposals({ predlozi: [], nepopunjeno: [] }))
  }, [version])

  const props = { sestre, odeljenja, config, version, refresh, proposals }
  return (
    <div className="min-h-screen w-full max-w-[1320px] mx-auto flex flex-col">
      <Header subtitle="Nurse manager · all departments" dark={dark} setDark={setDark} onSwitch={onSwitch} />
      <div className="px-lg pb-md">
        <Tabs tabs={TABS.map((t) => t.id === 'proposals' && proposals?.predlozi.length
          ? { ...t, label: `${t.label} (${proposals.predlozi.length})` } : t)} active={tab} onChange={setTab} className="max-w-[560px]" />
      </div>
      <main className="flex-1 px-lg pb-section flex flex-col gap-lg">
        <Metrics version={version} />
        {tab === 'calendar' && <WeekCalendar {...props} />}
        {tab === 'proposals' && <Proposals {...props} />}
        {tab === 'workload' && <Workload {...props} />}
      </main>
    </div>
  )
}
