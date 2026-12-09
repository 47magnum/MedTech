// Stanje smene u kalendaru menadžera. Jačina boje prati koliko fali / koliko je viška (do ±2),
// "u redu" je samo neutralna pločica bez natpisa, a manjak charge nurse ima svoju kategoriju.
export const STATES = {
  plus2: { cls: 'bg-secondary text-on-secondary', label: 'Needs 2 or more nurses', short: '+2' },
  plus1: { cls: 'bg-secondary-container text-on-secondary-container', label: 'Needs 1 more nurse', short: '+1' },
  ok: { cls: 'bg-surface-mid text-on-surface-variant', label: 'Fully staffed', short: '' },
  minus1: { cls: 'bg-primary-container text-on-primary-container', label: '1 spare nurse', short: '−1' },
  minus2: { cls: 'bg-primary text-on-primary', label: '2 or more spare nurses', short: '−2' },
  nocharge: { cls: 'bg-error-container text-on-error-container', label: 'No charge nurse', short: '' },
}

export function stateOf(r) {
  if (r.manjak_charge > 0) return 'nocharge'
  if (r.potreba >= 2) return 'plus2'
  if (r.potreba === 1) return 'plus1'
  if (r.potreba <= -2) return 'minus2'
  if (r.potreba === -1) return 'minus1'
  return 'ok'
}

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '')

export function recStyle(r) {
  const st = STATES[stateOf(r)]
  const text = signed(r.potreba)
  return { ...st, text, key: stateOf(r) }
}
