// One month, Monday first. Used for a student's record and for the college holidays.
import { weekendOn } from '../data/holidays.js'
import { fromKey, shortDate, today } from '../lib/dates.js'
import { Mark, STATUS } from './ui.jsx'

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const dayNumber = (key) => fromKey(key).getDate()

export const MonthBar = ({ title, onTurn, first, last }) => (
  <div className="monthbar">
    <h2>{title}</h2>
    <div>
      <button type="button" onClick={() => onTurn(-1)} disabled={first} aria-label="Previous month">‹</button>
      <button type="button" onClick={() => onTurn(1)} disabled={last} aria-label="Next month">›</button>
    </div>
  </div>
)

/** `plan(day)` says if the college is closed or specially opened. `status(day)` is a student's mark, if there is one to show. */
export function Calendar({ dates, plan, status = () => undefined, picked, onPick }) {
  const now = today()
  const describe = (d) => {
    const { closed, opened } = plan(d)
    const mark = status(d)
    const day = closed ? `Holiday, ${closed}` : opened ? `College open, ${opened}` : ''
    const known = mark && !['holiday', 'off'].includes(mark) ? STATUS[mark] : ''
    return [day, known].filter(Boolean).join('. ') || (d > now ? 'Upcoming' : 'Working day')
  }

  return (
    <div className="cal">
      {WEEK.map((w, i) => <span key={w} className={i > 4 ? 'red' : undefined}>{w}</span>)}
      {dates.map((d, i) => {
        const { closed, opened } = plan(d)
        const mark = status(d)
        return (
          <button
            key={d}
            type="button"
            style={i ? undefined : { gridColumnStart: ((fromKey(d).getDay() + 6) % 7) + 1 }}
            className={[closed && 'holiday', opened && 'opened', d === now && 'is-today'].filter(Boolean).join(' ')}
            title={closed ?? opened}
            aria-pressed={d === picked}
            aria-label={`${shortDate(d)}: ${describe(d)}`}
            disabled={mark === 'off'}
            onClick={() => onPick(d)}
          >
            <small>{dayNumber(d)}</small>
            <Mark status={mark} />
          </button>
        )
      })}
    </div>
  )
}

/** Names the coloured days of the month. */
export function MonthKey({ dates, plan }) {
  const list = (pick) => dates.map((d) => [pick(plan(d), d), d]).filter(([name]) => name).map(([name, d]) => `${name} (${dayNumber(d)})`)
  const holidays = list(({ closed }, d) => closed !== weekendOn(d) && closed)
  const opened = list((p) => p.opened)
  return (
    <div className="key">
      <p><span className="swatch" />Holidays: {['Saturdays', 'Sundays', ...holidays].join(', ')}</p>
      {opened.length > 0 && <p><span className="swatch gold" />College open: {opened.join(', ')}</p>}
    </div>
  )
}
