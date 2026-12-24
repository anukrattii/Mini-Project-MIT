import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Calendar, MonthBar, MonthKey } from '../components/Calendar.jsx'
import OrgTabs from '../components/OrgTabs.jsx'
import { Switch } from '../components/ui.jsx'
import { festivalsIn, holidayOn, YEARS } from '../data/holidays.js'
import { classes } from '../data/students.js'
import { fromKey, longDate, monthDays, monthName, shortDate, today } from '../lib/dates.js'
import { changeDay, undoChange, useStore } from '../lib/store.js'

const className = (id) => classes.find((c) => c.id === id)?.name

/** The college's view of a day: its own change first, then the public holidays. */
const planOf = (s) => (date) => {
  const change = s.calendar[date]
  if (!change) return { closed: holidayOn(date) }
  const note = change.classId ? `${change.note}, ${className(change.classId)} only` : change.note
  return change.open ? { opened: note } : { closed: note }
}

function DayPanel({ date }) {
  const s = useStore()
  const change = s.calendar[date]
  const usual = holidayOn(date)
  const [note, setNote] = useState('')
  const [classId, setClassId] = useState('')
  const [error, setError] = useState(false)
  const past = date < today()

  if (change) {
    const others = change.open ? 'a holiday' : 'a normal day'
    return (
      <div className="panel">
        <h2>{longDate(date)}</h2>
        <p>
          {change.open ? 'College open' : 'Holiday'}: <b>{change.note}</b>. {change.classId ? `This is for ${className(change.classId)} only. Other classes have ${others}.` : 'This is for all classes.'}
        </p>
        {change.open && <p>Attendance can be marked on this day. A student who isn’t marked counts as absent.</p>}
        <button type="button" className="btn quiet" onClick={() => undoChange(date)}>{change.open ? 'Close the college again' : 'Remove this holiday'}</button>
      </div>
    )
  }

  if (usual && past) {
    return (
      <div className="panel">
        <h2>{longDate(date)}</h2>
        <p>Holiday: <b>{usual}</b>. This day has passed, so it can’t be opened.</p>
      </div>
    )
  }

  const submit = (e) => {
    e.preventDefault()
    const text = note.trim().replace(/\s+/g, ' ')
    if (!text) return setError(true)
    changeDay(date, { open: !!usual, note: text, classId: classId || null })
  }

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>{longDate(date)}</h2>
      <p>{usual ? <>Holiday: <b>{usual}</b>. Open the college to take attendance on this day.</> : 'Working day. Mark it as a holiday if the college is closed.'}</p>

      <label htmlFor="note">{usual ? 'Reason for opening' : 'Holiday name'}</label>
      <input
        id="note" className="field" value={note} maxLength={40} autoComplete="off"
        placeholder={usual ? 'For example Seminar' : 'For example Annual function'}
        onChange={(e) => (setNote(e.target.value), setError(false))}
        aria-invalid={error} aria-describedby={error ? 'note-error' : undefined}
      />
      {error && <small className="error" id="note-error" role="alert">{usual ? 'Enter a reason, so teachers know why.' : 'Enter a name for the holiday.'}</small>}

      <label htmlFor="for">Classes</label>
      <select id="for" className="field" value={classId} onChange={(e) => setClassId(e.target.value)}>
        <option value="">All classes</option>
        {classes.map((c) => <option key={c.id} value={c.id}>{c.name} only</option>)}
      </select>

      <button type="submit" className="btn">{usual ? 'Open the college' : 'Mark as holiday'}</button>
    </form>
  )
}

export default function Holidays() {
  const s = useStore()
  const now = today()
  const [query] = useSearchParams()
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(query.get('date') ?? '') ? query.get('date') : now
  const [month, setMonth] = useState(asked)
  const [picked, setPicked] = useState(asked)
  const [year, setYear] = useState(YEARS.includes(fromKey(now).getFullYear()) ? fromKey(now).getFullYear() : YEARS.at(-1))
  const top = useRef(null)

  const plan = planOf(s)
  const dates = monthDays(month)
  const turn = (by) => {
    const next = monthDays(month, by)
    setMonth(next[0])
    setPicked(next.includes(now) ? now : next[0])
  }
  const jump = (date) => {
    setMonth(date)
    setPicked(date)
    top.current.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  const list = [...new Set([...festivalsIn(year), ...Object.keys(s.calendar).filter((d) => d.startsWith(year))])].sort()

  return (
    <div className="wrap">
      <OrgTabs />
      <div className="head">
        <h1>Holidays</h1>
        <p>Choose a date to open the college on a holiday, such as a Saturday seminar, or to add a holiday of your own.</p>
      </div>

      <div className="planner" ref={top}>
        <div>
          <MonthBar title={monthName(dates[0])} onTurn={turn} first={dates[0] <= `${YEARS[0]}-01-01`} last={dates.at(-1) >= `${YEARS.at(-1)}-12-31`} />
          <Calendar dates={dates} plan={plan} picked={picked} onPick={setPicked} />
          <MonthKey dates={dates} plan={plan} />
        </div>
        <DayPanel key={picked} date={picked} />
      </div>

      <section className="yearlist">
        <div className="head split">
          <h2>All holidays in {year}</h2>
          <Switch label="Year" value={year} onChange={setYear} options={YEARS.map((y) => ({ value: y, label: y }))} />
        </div>
        <p>Every Saturday and Sunday is also a holiday.</p>
        <ul>
          {list.map((d) => {
            const { closed, opened } = plan(d)
            return (
              <li key={d}>
                <button type="button" className={d < now ? 'past' : undefined} onClick={() => jump(d)}>
                  <span>{shortDate(d)}</span>
                  <b>{closed ?? holidayOn(d)}{opened && <small>College open: {opened}</small>}</b>
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
