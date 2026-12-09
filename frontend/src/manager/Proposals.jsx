import { useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Loading, SHIFT, Spinner, nice } from '../ui'

export default function Proposals({ odeljenja, proposals, refresh, notify }) {
  if (!proposals) return <Loading what="suggestions" />
  const { predlozi, nepopunjeno } = proposals
  return (
    <section className="flex flex-col gap-xl">
      <div className="max-w-[70ch]">
        <h1 className="font-headline text-headline-lg">On-call suggestions</h1>
        <p className="font-body text-body-md text-on-surface-variant mt-xs">
          Nurses the system suggests moving to a short-staffed shift. It picks the nurse who knows the department best,
          has the lightest workload, and breaks no rest or overtime rule. Nothing changes until you approve.
        </p>
      </div>
      {predlozi.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">No suggestions are waiting for you.</p>
      ) : (
        <div className="grid xl:grid-cols-2 gap-lg">
          {predlozi.map((p) => <ProposalCard key={p.id} p={p} odeljenja={odeljenja} refresh={refresh} notify={notify} />)}
        </div>
      )}
      {nepopunjeno.length > 0 && (
        <div className="flex flex-col gap-md">
          <h2 className="font-headline text-headline-md">Shifts nobody can cover</h2>
          <div className="grid xl:grid-cols-2 gap-lg">
            {nepopunjeno.map((u, i) => <Unfilled key={i} u={u} odeljenja={odeljenja} />)}
          </div>
        </div>
      )}
    </section>
  )
}

// Odobri / odbij: dugme odmah pokaže da radi, kartica pokaže ishod, dole izađe poruka
export function useDecision(p, odeljenja, refresh, notify) {
  const [state, setState] = useState(null) // null | 'approve' | 'decline' | 'approved' | 'declined'
  const [error, setError] = useState(null)
  const dept = (id) => odeljenja.find((o) => o.id === id)?.naziv ?? id
  const act = async (kind) => {
    setState(kind); setError(null)
    try {
      await (kind === 'approve' ? api.odobri : api.odbij)(p.id)
      setState(kind === 'approve' ? 'approved' : 'declined')
      notify?.(kind === 'approve'
        ? `Approved. ${p.ime ?? p.sestra_id} covers ${dept(p.do_odeljenja)} on ${nice(p.datum)}.`
        : `Declined. ${p.ime ?? p.sestra_id} stays in ${dept(p.od_odeljenja)}.`)
      refresh()
    } catch (e) { setError(e.message); setState(null) }
  }
  return { state, error, act, busy: state !== null }
}

export function DecisionButtons({ d, size = 'md' }) {
  const pad = size === 'sm' ? 'py-sm' : 'py-md'
  if (d.state === 'approved' || d.state === 'declined') {
    return (
      <p className={`pop-in rounded-lg px-md ${pad} flex items-center justify-center gap-sm font-label text-label-lg ${
        d.state === 'approved' ? 'bg-tertiary text-on-tertiary' : 'bg-surface-high'}`}>
        <Icon name={d.state === 'approved' ? 'check_circle' : 'do_not_disturb_on'} size={20} fill />
        {d.state === 'approved' ? 'Approved' : 'Declined'}
      </p>
    )
  }
  return (
    <div className="flex gap-sm">
      <button type="button" disabled={d.busy} onClick={() => d.act('approve')}
        className={`flex-1 inline-flex items-center justify-center gap-sm rounded-lg bg-tertiary text-on-tertiary px-md ${pad} font-label text-label-lg hover:brightness-95 disabled:opacity-60 focus-ring`}>
        {d.state === 'approve' ? <><Spinner />Approving…</> : <><Icon name="check" size={18} />Approve</>}
      </button>
      <button type="button" disabled={d.busy} onClick={() => d.act('decline')}
        className={`flex-1 inline-flex items-center justify-center gap-sm rounded-lg bg-surface-high px-md ${pad} font-label text-label-lg hover:brightness-95 disabled:opacity-60 focus-ring`}>
        {d.state === 'decline' ? <><Spinner />Declining…</> : 'Decline'}
      </button>
    </div>
  )
}

export function ProposalCard({ p, odeljenja, refresh, notify, here }) {
  const d = useDecision(p, odeljenja, refresh, notify)
  const name = (id) => odeljenja.find((o) => o.id === id)?.naziv ?? id
  const leaving = here && p.od_odeljenja === here
  return (
    <article className={`rounded-xl bg-surface-low p-lg flex flex-col gap-md ${d.state === 'approved' || d.state === 'declined' ? 'done-out' : ''}`}>
      <div className="flex items-start gap-md">
        <span className="w-12 h-12 rounded-full bg-call text-on-call flex items-center justify-center shrink-0"><Icon name="phone_in_talk" size={22} /></span>
        <div className="flex flex-col min-w-0 gap-xs">
          <h3 className="font-headline text-title-md">{p.ime ?? p.sestra_id}</h3>
          <p className="font-body text-body-md">
            {leaving ? 'Leaves this shift for ' : <>From {name(p.od_odeljenja)} to </>}<b>{name(p.do_odeljenja)}</b>
          </p>
          <p className="font-body text-label-sm text-on-surface-variant flex items-center gap-xs">
            <Icon name={SHIFT[p.smena].icon} size={16} />{nice(p.datum, { weekday: 'long', month: 'long', day: 'numeric' })}, {SHIFT[p.smena].label.toLowerCase()} shift
          </p>
        </div>
      </div>
      <p className="font-body text-body-md text-on-surface-variant max-w-[60ch]">{p.razlog}</p>
      <ErrorNote error={d.error} />
      <DecisionButtons d={d} />
    </article>
  )
}

export function Unfilled({ u, odeljenja }) {
  const name = odeljenja?.find((o) => o.id === u.odeljenje_id)?.naziv ?? u.odeljenje_id
  return (
    <div className="rounded-xl bg-pending-container text-on-pending-container p-lg flex items-start gap-md">
      <Icon name="report" size={24} />
      <div className="flex flex-col gap-xs">
        <span className="font-label text-label-lg">
          {name}, {nice(u.datum, { weekday: 'long', month: 'long', day: 'numeric' })}, {SHIFT[u.smena].label.toLowerCase()}{u.charge ? ' (needs a charge nurse)' : ''}
        </span>
        <span className="font-body text-body-md">{u.razlog}</span>
      </div>
    </div>
  )
}
