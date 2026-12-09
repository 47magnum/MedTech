// Tanak omotač oko FastAPI-ja (vite proxy: /api → :8000)
async function req(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(typeof err.detail === 'string' ? err.detail : `${res.status} ${res.statusText}`)
  }
  return res.json()
}

const qs = (p) => '?' + new URLSearchParams(Object.entries(p).filter(([, v]) => v != null && v !== '')).toString()

export const api = {
  config: () => req('GET', '/config'),
  sestre: () => req('GET', '/sestre'),
  odeljenja: () => req('GET', '/odeljenja'),
  kalendar: (id, od, doo) => req('GET', `/sestra/${id}/kalendar${qs({ od, do: doo })}`),
  dostupnost: (id) => req('GET', `/sestra/${id}/dostupnost`),
  sacuvajDostupnost: (id, body) => req('PUT', `/sestra/${id}/dostupnost`, body),
  tim: (odeljenje_id, datum, smena) => req('GET', `/tim${qs({ odeljenje_id, datum, smena })}`),
  preporuke: (od, doo, odeljenje_id) => req('GET', `/menadzer/preporuke${qs({ od, do: doo, odeljenje_id })}`),
  smena: (odeljenje_id, datum, smena) => req('GET', `/menadzer/smena${qs({ odeljenje_id, datum, smena })}`),
  izmena: (body) => req('PUT', '/menadzer/izmena', body),
  predlozi: () => req('GET', '/menadzer/predlozi'),
  odobri: (id) => req('POST', `/menadzer/predlozi/${id}/odobri`),
  odbij: (id) => req('POST', `/menadzer/predlozi/${id}/odbij`),
  opterecenje: () => req('GET', '/menadzer/opterecenje'),
  metrike: () => req('GET', '/metrike'),
}
