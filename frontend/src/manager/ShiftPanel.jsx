import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { ErrorNote, Icon, Loading, SHIFT, Spinner, initials, nice } from '../ui'
import { recStyle } from './rec'
import { ProposalCard, Unfilled } from './Proposals'

// Detalji jedne smene: prognoza, izmena parametara (odmah preračunava), predlozi, tim
export default function ShiftPanel({ shift, odeljenja, sestre, version, refresh, notify, onClose }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [preview, setPreview] = useState(null) // k sa brzog izbora, dok server ne odgovori
  const closeRef = useRef(null)
  const o = odeljenja.find((x) => x.id === shift.odeljenje_id)
  const ime = (id) => sestre.find((s) => s.id === id)?.ime

  useEffect(() => {
    setError(null)
    api.smena(shift.odeljenje_id, shift.datum, shift.smena).then(setD).catch((e) => setError(e.message))
  }, [shift.odeljenje_id, shift.datum, shift.smena, version])

  useEffect(() => {
    closeRef.current?.focus()
    const esc = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  const st = d && recStyle(preview == null ? d : { ...d, potreba: d.manjak_charge ? Math.max(preview, d.manjak_charge) : preview, potrebno: d.rasporedjeno + preview })
  return (
    <>
      <div className="fixed inset-0 z-30 bg-on-surface/20" onClick={onClose} aria-hidden="true" />
      <aside role="dialog" aria-modal="true" aria-labelledby="panel-title"
        className="fixed inset-y-0 right-0 z-40 w-full max-w-[520px] bg-surface border-l border-outline-variant shadow-2xl overflow-y-auto">
        <div className="sticky top-0 z-10 bg-surface px-xl pt-lg pb-md flex items-start justify-between gap-md">
          <div className="min-w-0">
            <h2 id="panel-title" className="font-headline text-headline-md">{o.naziv}</h2>
            <p className="font-body text-body-md text-on-surface-variant mt-xs flex items-center gap-sm">
              <Icon name={SHIFT[shift.smena].icon} size={18} />
              {nice(shift.datum, { weekday: 'long', month: 'long', day: 'numeric' })}, {SHIFT[shift.smena].label.toLowerCase()} shift
            </p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close"
            className="w-10 h-10 rounded-full bg-surface-low hover:bg-surface-high inline-flex items-center justify-center shrink-0 focus-ring">
            <Icon name="close" />
          </button>
        </div>

        <div className="px-xl pb-xl flex flex-col gap-xl">
          <ErrorNote error={error} />
          {!d ? <Loading what="shift" /> : (
            <>
              <section key={st.key + st.text} className={`pop-in rounded-xl p-lg flex items-center gap-lg transition-colors ${st.cls}`}>
                <span className="font-headline text-display-lg tabular-nums min-w-[56px] flex justify-center">
                  {st.text || <Icon name={st.key === 'nocharge' ? 'shield_person' : 'check'} size={40} />}
                </span>
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-lg">{st.label}</span>
                  <span className="font-body text-body-md flex items-center gap-sm">
                    {preview != null && <Spinner size={16} />}
                    {d.rasporedjeno} of {preview == null ? d.potrebno : d.rasporedjeno + preview} nurses scheduled, {d.charge} of {d.min_charge} charge
                  </span>
                </div>
              </section>
              {d.manjak_charge > 0 && (
                <p className="rounded-lg bg-error-container text-on-error-container px-md py-sm flex items-center gap-sm font-body text-body-md">
                  <Icon name="warning" size={20} fill />This shift has no charge nurse.
                </p>
              )}

              <section className="flex flex-col gap-md">
                <h3 className="font-headline text-title-md">Who can cover</h3>
                {d.predlozi.length === 0 && d.nepopunjeno.length === 0 && (
                  <p className="font-body text-body-md text-on-surface-variant">No on-call suggestions for this shift.</p>
                )}
                {d.predlozi.map((p) => <ProposalCard key={p.id} p={{ ...p, ime: ime(p.sestra_id) }} odeljenja={odeljenja} refresh={refresh} notify={notify} here={shift.odeljenje_id} />)}
                {d.nepopunjeno.map((u, i) => <Unfilled key={i} u={u} odeljenja={odeljenja} />)}
              </section>

              <section className="flex flex-col gap-sm">
                <h3 className="font-headline text-title-md">Forecast</h3>
                <p className="font-body text-body-md max-w-[60ch]">
                  {d.prognoza_pacijenata == null ? 'There is no patient history for this shift, so the department minimum applies.'
                    : <>On a typical {nice(shift.datum, { weekday: 'long' })} this shift has about <b>{Math.round(d.prognoza_pacijenata * 10) / 10} patients</b>
                      {d.izmena?.faktor_prognoze ? <>, adjusted by ×{d.izmena.faktor_prognoze}</> : null}. With one nurse per {d.odnos_pacijenata_po_sestri} patients
                      and a minimum of {o.min_sestara}, it needs {d.potrebno}.</>}
                  {d.izmena?.potrebno_sestara != null && <> You set this shift to <b>{d.izmena.potrebno_sestara}</b> nurses.</>}
                </p>
              </section>

              <Override d={d} shift={shift} onPreview={setPreview} onSaved={(nd, msg) => {
                setD(nd); setPreview(null); refresh()
                notify?.(msg ?? (nd.potreba > 0 ? `${o.naziv} now needs ${nd.potreba} more. Suggestions updated.`
                  : nd.potreba < 0 ? `${o.naziv} now has ${-nd.potreba} spare. Suggestions updated.` : `${o.naziv} is now fully staffed.`))
              }} />

              <section className="flex flex-col gap-sm">
                <h3 className="font-headline text-title-md">On this shift ({d.tim.length})</h3>
                <ul className="flex flex-col gap-sm">
                  {d.tim.map((m) => (
                    <li key={m.sestra_id} className="flex items-center gap-md">
                      <span className={`w-10 h-10 rounded-full flex items-center justify-center font-label text-label-sm shrink-0 ${SHIFT[m.je_pozajmica ? 'oncall' : shift.smena].cls}`}>{initials(m.ime)}</span>
                      <span className="flex flex-col min-w-0">
                        <span className="font-label text-label-lg truncate">{m.ime}</span>
                        <span className="font-body text-label-sm text-on-surface-variant">
                          {m.je_charge_nurse ? 'Charge nurse' : 'Staff nurse'}{m.je_pozajmica ? ', on call from another department' : ''}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>
      </aside>
    </>
  )
}

function Override({ d, shift, onSaved, onPreview }) {
  const init = () => ({
    potrebno_sestara: d.izmena?.potrebno_sestara ?? '',
    min_charge_nurse: d.izmena?.min_charge_nurse ?? '',
    faktor_prognoze: d.izmena?.faktor_prognoze ?? '',
  })
  const [f, setF] = useState(init)
  const [busy, setBusy] = useState(false)
  const [pressed, setPressed] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => setF(init()), [d.izmena?.potrebno_sestara, d.izmena?.min_charge_nurse, d.izmena?.faktor_prognoze])

  const num = (v) => (v === '' ? null : Number(v))
  const send = async (body) => {
    const bad = [body.potrebno_sestara, body.min_charge_nurse].some((v) => v != null && (!Number.isInteger(v) || v < 0))
      || (body.faktor_prognoze != null && !(body.faktor_prognoze > 0))
    if (bad) return setError('Enter whole numbers of 0 or more for nurses, and a forecast factor above 0.')
    setBusy(true); setError(null)
    try { onSaved(await api.izmena({ ...shift, ...body }), body.potrebno_sestara == null && body.min_charge_nurse == null && body.faktor_prognoze == null ? 'Back to the forecast.' : undefined) }
    catch (e) { setError(e.message); onPreview(null) }
    finally { setBusy(false); setPressed(null) }
  }
  const fields = [
    ['potrebno_sestara', 'Nurses needed', d.potrebno, '1'],
    ['min_charge_nurse', 'Charge nurses', d.min_charge, '1'],
    ['faktor_prognoze', 'Forecast factor', '1.0', '0.1'],
  ]
  // Brzi izbor: menadžer kaže koliko sestara dodati (+) ili pustiti (−) u odnosu na raspoređene,
  // to se čuva kao ručni "potrebno sestara" = raspoređeno + k
  const QUICK = [-2, -1, 0, 1, 2]
  const current = d.izmena?.potrebno_sestara != null ? d.izmena.potrebno_sestara - d.rasporedjeno : null
  const quickCls = (k) => (k >= 2 ? 'bg-secondary text-on-secondary' : k === 1 ? 'bg-secondary-container text-on-secondary-container'
    : k <= -2 ? 'bg-primary text-on-primary' : k === -1 ? 'bg-primary-container text-on-primary-container' : 'bg-surface-mid')
  return (
    <section className="rounded-xl bg-surface-low p-lg flex flex-col gap-md">
      <div>
        <h3 className="font-headline text-title-md">Change this shift</h3>
        <p className="font-body text-label-sm text-on-surface-variant mt-xs">
          Pick how many nurses to add or release. Suggestions update right away.
        </p>
      </div>
      <div role="radiogroup" aria-label="Nurses to add or release" className="grid grid-cols-5 gap-sm">
        {QUICK.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={current === k} disabled={busy || d.rasporedjeno + k < 0}
            onClick={() => { setPressed(k); onPreview(k); send({ potrebno_sestara: d.rasporedjeno + k, min_charge_nurse: num(f.min_charge_nurse), faktor_prognoze: num(f.faktor_prognoze) }) }}
            className={`rounded-lg py-md font-headline text-title-md tabular-nums transition-all disabled:opacity-40 focus-ring ${quickCls(k)} ${
              current === k || pressed === k ? 'ring-2 ring-on-surface ring-offset-2 ring-offset-surface-low' : 'hover:brightness-95'}`}>
            {pressed === k ? <Spinner /> : k > 0 ? `+${k}` : k < 0 ? `−${-k}` : '0'}
          </button>
        ))}
      </div>
      {d.izmena && (
        <p className="font-body text-label-sm text-on-surface-variant flex items-center gap-sm">
          You changed this shift by hand.
          <button type="button" disabled={busy} onClick={() => send({})} className="font-label underline underline-offset-2 focus-ring rounded-sm">Use forecast</button>
        </p>
      )}
      <details className="group">
        <summary className="cursor-pointer font-label text-label-sm text-on-surface-variant list-none inline-flex items-center gap-xs focus-ring rounded-sm">
          <Icon name="expand_more" size={18} className="group-open:rotate-180 transition-transform" />Exact numbers
        </summary>
        <div className="flex flex-col gap-md pt-md">
      <div className="grid grid-cols-3 gap-md">
        {fields.map(([k, label, ph, stepv]) => (
          <label key={k} className="flex flex-col gap-xs">
            <span className="font-label text-label-sm">{label}</span>
            <input type="number" min="0" step={stepv} value={f[k]} placeholder={String(ph)}
              onChange={(e) => setF({ ...f, [k]: e.target.value })}
              className="rounded-md bg-surface border border-outline-variant px-md py-sm font-body text-title-md tabular-nums w-full focus-ring" />
          </label>
        ))}
      </div>
      <p className="font-body text-label-sm text-on-surface-variant">Leave a field empty to use the forecast.</p>
      <div className="flex gap-sm">
        <button type="button" disabled={busy} onClick={() => send({ potrebno_sestara: num(f.potrebno_sestara), min_charge_nurse: num(f.min_charge_nurse), faktor_prognoze: num(f.faktor_prognoze) })}
          className="flex-1 inline-flex items-center justify-center gap-sm rounded-lg bg-primary text-on-primary px-md py-md font-label text-label-lg hover:opacity-90 disabled:opacity-50 focus-ring">
          {busy && pressed == null ? <><Spinner />Applying…</> : 'Apply changes'}
        </button>
      </div>
        </div>
      </details>
      <ErrorNote error={error} />
    </section>
  )
}
