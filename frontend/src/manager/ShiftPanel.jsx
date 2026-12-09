import { useEffect, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Loading, SHIFT, initials, nice } from '../ui'
import { recStyle } from './rec'
import { ProposalCard, Unfilled } from './Proposals'

// Detalji jedne smene: prognoza, izmena parametara (odmah preračunava), predlozi, tim
export default function ShiftPanel({ shift, odeljenja, sestre, version, refresh, onClose }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const o = odeljenja.find((x) => x.id === shift.odeljenje_id)

  useEffect(() => {
    setError(null)
    api.smena(shift.odeljenje_id, shift.datum, shift.smena).then(setD).catch((e) => setError(e.message))
  }, [shift.odeljenje_id, shift.datum, shift.smena, version])

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  const st = d && recStyle(d)
  return (
    <aside role="dialog" aria-label="Shift details"
      className="fixed inset-y-0 right-0 z-30 w-full max-w-[440px] bg-surface border-l border-outline-variant shadow-2xl overflow-y-auto">
      <div className="sticky top-0 bg-surface px-lg py-md flex items-start justify-between gap-md border-b border-outline-variant">
        <div className="min-w-0">
          <h2 className="font-headline text-headline-md truncate">{o.naziv}</h2>
          <p className="font-body text-body-md text-on-surface-variant flex items-center gap-xs">
            <Icon name={SHIFT[shift.smena].icon} size={16} />
            {nice(shift.datum, { weekday: 'long', month: 'short', day: 'numeric' })} · {SHIFT[shift.smena].label} · {o.trajanje_smene_h} h
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full bg-surface-low hover:bg-surface-high inline-flex items-center justify-center shrink-0">
          <Icon name="close" />
        </button>
      </div>

      <div className="p-lg flex flex-col gap-lg">
        <ErrorNote error={error} />
        {!d ? <Loading /> : (
          <>
            <section className={`rounded-lg p-md flex items-center justify-between gap-md ${st.cls}`}>
              <div className="flex flex-col">
                <span className="font-headline text-headline-lg tabular-nums">{st.text}</span>
                <span className="font-label text-label-sm">{st.label}</span>
              </div>
              <div className="text-right font-label text-label-lg">
                <div>{d.rasporedjeno} scheduled / {d.potrebno} needed</div>
                <div className="font-label text-label-sm">Charge nurses: {d.charge} / {d.min_charge}</div>
              </div>
            </section>
            {d.manjak_charge > 0 && (
              <div className="rounded-md bg-error-container text-on-error-container px-md py-sm flex items-center gap-sm font-body text-body-md">
                <Icon name="warning" size={18} fill />No charge nurse on this shift
              </div>
            )}

            <section className="flex flex-col gap-xs">
              <h3 className="font-title text-title-md">Forecast</h3>
              <p className="font-body text-body-md text-on-surface-variant">
                {d.prognoza_pacijenata == null ? 'No patient history for this shift; using the department minimum.'
                  : <>Average for {nice(shift.datum, { weekday: 'long' })}s: <b className="text-on-surface">{+d.prognoza_pacijenata.toFixed(1)} patients</b>
                    {d.izmena?.faktor_prognoze ? <> × {d.izmena.faktor_prognoze}</> : null}, ratio 1:{d.odnos_pacijenata_po_sestri} → at least {o.min_sestara} nurses.</>}
                {d.izmena?.potrebno_sestara != null && <> Manually set to <b className="text-on-surface">{d.izmena.potrebno_sestara}</b>.</>}
              </p>
            </section>

            <Override d={d} shift={shift} onSaved={(nd) => { setD(nd); refresh() }} />

            <section className="flex flex-col gap-sm">
              <h3 className="font-title text-title-md">Float proposals</h3>
              {d.predlozi.length === 0 && d.nepopunjeno.length === 0 && (
                <p className="font-body text-body-md text-on-surface-variant">No proposals for this shift.</p>
              )}
              {d.predlozi.map((p) => <ProposalCard key={p.id} p={{ ...p, ime: sestre.find((s) => s.id === p.sestra_id)?.ime }} odeljenja={odeljenja} refresh={refresh} here={shift.odeljenje_id} />)}
              {d.nepopunjeno.map((u, i) => <Unfilled key={i} u={u} />)}
            </section>

            <section className="flex flex-col gap-sm">
              <h3 className="font-title text-title-md">On shift ({d.tim.length})</h3>
              {d.tim.map((m) => (
                <div key={m.sestra_id} className="rounded-md bg-surface-low px-md py-sm flex items-center gap-md">
                  <span className={`w-9 h-9 rounded-full flex items-center justify-center font-label text-label-lg ${SHIFT[m.je_pozajmica ? 'float' : shift.smena].cls}`}>{initials(m.ime)}</span>
                  <span className="flex flex-col min-w-0">
                    <span className="font-label text-label-lg truncate">{m.ime}</span>
                    <span className="font-label text-label-sm text-on-surface-variant">{m.sestra_id}{m.je_pozajmica ? ' · float' : ''}</span>
                  </span>
                  {m.je_charge_nurse && <span className="ml-auto inline-flex items-center gap-xs rounded-full bg-tertiary text-on-tertiary px-sm py-xs font-label text-label-sm"><Icon name="shield_person" size={13} />Charge</span>}
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </aside>
  )
}

function Override({ d, shift, onSaved }) {
  const init = () => ({
    potrebno_sestara: d.izmena?.potrebno_sestara ?? '',
    min_charge_nurse: d.izmena?.min_charge_nurse ?? '',
    faktor_prognoze: d.izmena?.faktor_prognoze ?? '',
  })
  const [f, setF] = useState(init)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  useEffect(() => setF(init()), [d.izmena?.potrebno_sestara, d.izmena?.min_charge_nurse, d.izmena?.faktor_prognoze])

  const num = (v) => (v === '' ? null : Number(v))
  const send = async (body) => {
    const bad = [body.potrebno_sestara, body.min_charge_nurse].some((v) => v != null && (!Number.isInteger(v) || v < 0))
      || (body.faktor_prognoze != null && !(body.faktor_prognoze > 0))
    if (bad) return setError('Use whole numbers ≥ 0 for nurses and a factor greater than 0.')
    setBusy(true); setError(null)
    try { onSaved(await api.izmena({ ...shift, ...body })) } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const fields = [
    ['potrebno_sestara', 'Nurses needed', d.potrebno, '1'],
    ['min_charge_nurse', 'Min. charge nurses', d.min_charge, '1'],
    ['faktor_prognoze', 'Forecast factor', '1.0', '0.1'],
  ]
  return (
    <section className="rounded-lg bg-surface-low p-md flex flex-col gap-sm">
      <h3 className="font-title text-title-md flex items-center gap-xs"><Icon name="tune" size={18} />Adjust this shift</h3>
      <div className="grid grid-cols-3 gap-sm">
        {fields.map(([k, label, ph, stepv]) => (
          <label key={k} className="flex flex-col gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">{label}</span>
            <input type="number" min="0" step={stepv} value={f[k]} placeholder={String(ph)}
              onChange={(e) => setF({ ...f, [k]: e.target.value })}
              className="rounded-md bg-surface border border-outline-variant px-sm py-sm font-mono text-body-md w-full" />
          </label>
        ))}
      </div>
      <ErrorNote error={error} />
      <div className="flex gap-sm">
        <button type="button" disabled={busy} onClick={() => send({ potrebno_sestara: num(f.potrebno_sestara), min_charge_nurse: num(f.min_charge_nurse), faktor_prognoze: num(f.faktor_prognoze) })}
          className="flex-1 inline-flex items-center justify-center gap-xs rounded-md bg-primary text-on-primary px-md py-sm font-label text-label-lg hover:opacity-90 disabled:opacity-50">
          <Icon name="check" size={18} />Apply & recalculate
        </button>
        {d.izmena && (
          <button type="button" disabled={busy} onClick={() => send({})}
            className="inline-flex items-center gap-xs rounded-md bg-surface-high px-md py-sm font-label text-label-lg disabled:opacity-50">
            <Icon name="restart_alt" size={18} />Reset
          </button>
        )}
      </div>
      <p className="font-label text-label-sm text-on-surface-variant">Empty fields use the forecast and department defaults.</p>
    </section>
  )
}
