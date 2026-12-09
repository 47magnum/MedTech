import { useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Loading, SHIFT, nice } from '../ui'

export default function Proposals({ odeljenja, proposals, refresh }) {
  if (!proposals) return <Loading />
  const { predlozi, nepopunjeno } = proposals
  return (
    <section className="flex flex-col gap-md max-w-[760px]">
      <div>
        <h1 className="font-headline text-headline-lg">Float proposals</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Suggested by the system for the planning week: strongest link in the department graph, lowest workload, no rule broken.
          Nurses don't accept floats; you approve them.
        </p>
      </div>
      {predlozi.length === 0 && <p className="font-body text-body-md text-on-surface-variant">No open proposals.</p>}
      {predlozi.map((p) => <ProposalCard key={p.id} p={p} odeljenja={odeljenja} refresh={refresh} />)}
      {nepopunjeno.length > 0 && <h2 className="font-headline text-headline-md pt-sm">Still short</h2>}
      {nepopunjeno.map((u, i) => <Unfilled key={i} u={u} odeljenja={odeljenja} />)}
    </section>
  )
}

export function ProposalCard({ p, odeljenja, refresh, here }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const name = (id) => odeljenja.find((o) => o.id === id)?.naziv ?? id
  const act = async (fn) => {
    setBusy(true); setError(null)
    try { await fn(p.id); refresh() } catch (e) { setError(e.message); setBusy(false) }
  }
  const outgoing = here && p.od_odeljenja === here
  return (
    <article className="rounded-lg bg-surface-low p-md flex flex-col gap-sm">
      <div className="flex items-center gap-md">
        <span className="w-10 h-10 rounded-full bg-call text-on-call flex items-center justify-center shrink-0"><Icon name="swap_horiz" /></span>
        <div className="flex flex-col min-w-0">
          <span className="font-title text-title-md">{p.ime ?? p.sestra_id} <span className="font-mono text-mono-xs text-on-surface-variant">{p.sestra_id}</span></span>
          <span className="font-body text-body-md text-on-surface-variant">
            {name(p.od_odeljenja)} <Icon name="arrow_forward" size={14} /> <b className="text-on-surface">{name(p.do_odeljenja)}</b>
            {outgoing ? ' (leaves this shift)' : ''}
          </span>
        </div>
        <span className={`ml-auto inline-flex items-center gap-xs rounded-full px-sm py-xs font-label text-label-sm shrink-0 ${SHIFT[p.smena].cls}`}>
          <Icon name={SHIFT[p.smena].icon} size={13} />{nice(p.datum)}
        </span>
      </div>
      <p className="font-body text-body-md"><span className="text-on-surface-variant">Why: </span>{p.razlog}</p>
      <ErrorNote error={error} />
      <div className="flex gap-sm">
        <button type="button" disabled={busy} onClick={() => act(api.odobri)}
          className="flex-1 inline-flex items-center justify-center gap-xs rounded-md bg-tertiary text-on-tertiary px-md py-sm font-label text-label-lg hover:opacity-90 disabled:opacity-50">
          <Icon name="check" size={18} />Approve
        </button>
        <button type="button" disabled={busy} onClick={() => act(api.odbij)}
          className="flex-1 inline-flex items-center justify-center gap-xs rounded-md bg-surface-high px-md py-sm font-label text-label-lg hover:opacity-90 disabled:opacity-50">
          <Icon name="close" size={18} />Reject
        </button>
      </div>
    </article>
  )
}

export function Unfilled({ u, odeljenja }) {
  const name = odeljenja?.find((o) => o.id === u.odeljenje_id)?.naziv ?? u.odeljenje_id
  return (
    <div className="rounded-lg bg-pending-container text-on-pending-container p-md flex items-start gap-md">
      <Icon name="report" />
      <div className="flex flex-col">
        <span className="font-label text-label-lg">{name} · {nice(u.datum)} · {SHIFT[u.smena].label}{u.charge ? ' · charge nurse' : ''}</span>
        <span className="font-body text-body-md">{u.razlog}</span>
      </div>
    </div>
  )
}
