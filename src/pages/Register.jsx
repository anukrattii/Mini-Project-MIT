import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import AddStudent from '../components/AddStudent.jsx'
import { Photo, Status, Switch } from '../components/ui.jsx'
import { classes } from '../data/students.js'
import { longDate, monthDays, timeOf, today } from '../lib/dates.js'
import { canAttempt, dayOf, dayPlan, MAX_ATTEMPTS, openClass, roster, setClass, summary, useStore } from '../lib/store.js'

export default function Register() {
  const s = useStore()
  const now = today()
  const month = monthDays(now)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(null)
  const newest = useRef(null)
  const group = openClass(s)
  const { closed, opened } = dayPlan(s, now, group.id)
  const rows = roster(s, group.id).map((st) => ({ ...st, day: dayOf(s, st.id, now), month: summary(s, st.id, month) }))
  const left = rows.filter((r) => r.day.status === 'open').length
  const present = rows.filter((r) => r.day.status === 'present').length

  // Bring a student who was just added into view.
  useEffect(() => {
    newest.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [added])

  const count = `${rows.length} ${rows.length === 1 ? 'student' : 'students'}`
  const progress = closed ? `${count}.` : left === rows.length ? `${count} to mark.` : `${present} present, ${left} still to mark.`

  return (
    <div className="wrap">
      <div className="head split">
        <div>
          <h1>{longDate(now)}</h1>
          <p>{group.course}. {progress}</p>
          {closed && (
            <p className="today-off">
              Today is a holiday ({closed}), so attendance is closed. <Link to={`/organization/holidays?date=${now}`} viewTransition>Open the college today</Link>
            </p>
          )}
          {opened && <p>The college is open today for {opened}.</p>}
        </div>
        <div className="tools">
          <Switch label="Class" value={group.id} onChange={setClass} options={classes.map((c) => ({ value: c.id, label: c.name }))} />
          <button type="button" className="btn quiet" onClick={() => setAdding(true)}>Add student</button>
        </div>
      </div>

      <ul className="rows" key={group.id} aria-label={`Students of ${group.name}`}>
        {rows.map((r) => (
          <li key={r.id} ref={r.id === added ? newest : null} className={r.id === added ? 'fresh' : undefined}>
            <Link to={`/student/${r.id}`} className="who" viewTransition>
              <Photo who={r} />
              <span><b>{r.name}</b><small>{r.roll}</small></span>
            </Link>
            <span className="month">
              {r.month.percent === null ? 'No record' : `${r.month.percent}%`}
              <small>this month</small>
            </span>
            <span className="now">
              <Status status={r.day.status} />
              {r.day.status === 'present' && <small>{timeOf(r.day.at)}</small>}
              {r.day.status === 'absent' && canAttempt(r.day) && <small>Try {r.day.attempts.length} of {MAX_ATTEMPTS}</small>}
            </span>
            <span className="act">
              {canAttempt(r.day) ? (
                <Link to={`/student/${r.id}/mark`} className="btn" aria-label={`Mark attendance for ${r.name}`} viewTransition>
                  {r.day.attempts.length ? 'Try again' : 'Mark attendance'}
                </Link>
              ) : (
                <Link to={`/student/${r.id}`} className="link" aria-label={`View record of ${r.name}`} viewTransition>View record</Link>
              )}
            </span>
          </li>
        ))}
      </ul>

      {adding && <AddStudent onClose={(id) => (setAdding(false), id && setAdded(id))} />}
    </div>
  )
}
