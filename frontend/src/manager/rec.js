// Izgled preporuke (+1 / +2 / −1 je u redu / OK) u kalendaru menadžera
export function recStyle(r) {
  if (r.potreba > 0) return { cls: 'bg-secondary text-on-secondary', text: `+${r.potreba}`, icon: 'arrow_upward', label: `Add ${r.potreba}` }
  if (r.potreba < 0) return { cls: 'bg-primary text-on-primary', text: `${r.potreba}`.replace('-', '−'), icon: 'arrow_downward', label: `${-r.potreba} spare, can float` }
  return { cls: 'bg-tertiary-container text-on-tertiary-container', text: 'OK', icon: 'check', label: 'Staffing matches' }
}
