// All dates are the local calendar day as "YYYY-MM-DD".
const pad = (n) => String(n).padStart(2, '0')

export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => toKey(new Date())
export const fromKey = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const fmt = (opts) => {
  const f = new Intl.DateTimeFormat('en-IN', opts)
  return (key) => f.format(fromKey(key))
}
export const longDate = fmt({ weekday: 'long', day: 'numeric', month: 'long' })
export const shortDate = fmt({ weekday: 'short', day: 'numeric', month: 'short' })
export const monthName = fmt({ month: 'long', year: 'numeric' })

const clock = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
export const timeOf = (ms) => clock.format(new Date(ms))

/** Every day of the month `offset` months away from the one holding `key`. */
export function monthDays(key, offset = 0) {
  const d = fromKey(key)
  const [y, m] = [d.getFullYear(), d.getMonth() + offset]
  const count = new Date(y, m + 1, 0).getDate()
  return Array.from({ length: count }, (_, i) => toKey(new Date(y, m, i + 1)))
}
