// Izgled preporuke (+1 / +2 / −1 je u redu / OK) u kalendaru menadžera
export function recStyle(r) {
  if (r.potreba > 0) return { cls: 'bg-secondary text-on-secondary', text: `+${r.potreba}`, label: `Needs ${r.potreba} more` }
  if (r.potreba < 0) return { cls: 'bg-primary text-on-primary', text: `−${-r.potreba}`, label: `${-r.potreba} spare, can go on call` }
  return { cls: 'bg-surface text-on-surface-variant', text: 'OK', label: 'Fully staffed' }
}
