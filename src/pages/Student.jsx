import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Calendar, MonthBar, MonthKey } from '../components/Calendar.jsx'
import { Photo, Status } from '../components/ui.jsx'
import { classOf } from '../data/students.js'
import { monthDays, monthName, shortDate, timeOf, today } from '../lib/dates.js'
import { canAttempt, clearToday, dayOf, dayPlan, findStudent, historyStart, removeStudent, summary, useStore } from '../lib/store.js'

/** One line on how a day got its mark. */
const how = (day, { closed, opened }) => {
  if (day.status === 'holiday') return closed
  if (day.status === 'review') return 'Five photos didn’t match. Waiting for the organization.'
  if (day.via === 'review') return `${day.status === 'present' ? 'Approved' : 'Declined'} by the organization at ${timeOf(day.at)}.`
  if (day.via === 'face') return `Face matched at ${timeOf(day.at)}.`
  if (day.attempts.length) return `${day.attempts.length} ${day.attempts.length === 1 ? 'photo' : 'photos'} didn’t match.`
  if (day.status === 'absent') return 'Attendance was not marked.'
  return opened ? `College open for ${opened}.` : ''
}

export default function Student() {
  const { id } = useParams()
  const s = useStore()
  const now = today()
  const [offset, setOffset] = useState(0)
  const [picked, setPicked] = useState(now)
  const [removing, setRemoving] = useState(false)
  const go = useNavigate()
  const who = findStudent(s, id)
  if (!who) return <Navigate to="/" replace />

  const dates = monthDays(now, offset)
  const sum = summary(s, id, dates)
  const day = dayOf(s, id, now)
  const chosen = dayOf(s, id, picked)
  const plan = (d) => dayPlan(s, d, who.classId)
  const turn = (by) => {
    const next = monthDays(now, offset + by)
    setOffset(offset + by)
    setPicked(next.includes(now) ? now : next[next.length - 1])
  }

  return (
    <div className="wrap narrow">
      <div className="profile">
        <Photo who={who} alt={`College photo of ${who.name}`} />
        <div>
          <h1>{who.name}</h1>
          <p>{who.roll}, {classOf(who).name}</p>
          <div className="todayline">
            <Status status={day.status} /> <span>today</span>
            {canAttempt(day) && <Link to={`/student/${id}/mark`} className="btn" viewTransition>{day.attempts.length ? 'Try again' : 'Mark attendance'}</Link>}
          </div>
        </div>
      </div>

      <MonthBar title={monthName(dates[0])} onTurn={turn} first={dates[0] <= historyStart(s, id)} last={offset === 0} />

      <dl className="sums">
        <div><dt>Attendance</dt><dd>{sum.percent === null ? 'None yet' : `${sum.percent}%`}</dd></div>
        <div><dt>Present</dt><dd>{sum.present}</dd></div>
        <div><dt>Absent</dt><dd>{sum.absent}</dd></div>
        <div><dt>In review</dt><dd>{sum.review}</dd></div>
      </dl>

      <Calendar dates={dates} plan={plan} status={(d) => dayOf(s, id, d).status} picked={picked} onPick={setPicked} />
      <MonthKey dates={dates} plan={plan} />

      <p className="detail" aria-live="polite">
        <b>{shortDate(picked)}</b> <Status status={chosen.status} /> <span>{how(chosen, plan(picked))}</span>
      </p>
      {picked === now && day.at && (
        <button type="button" className="link" onClick={() => clearToday(id)}>Clear today’s entry</button>
      )}
      {who.since && (
        <div className="remove">
          {removing ? (
            <>
              <span>Remove {who.name} and their whole record? This can’t be undone.</span>
              <button type="button" className="btn danger" onClick={() => (removeStudent(id), go('/'))}>Remove</button>
              <button type="button" className="btn quiet" onClick={() => setRemoving(false)}>Keep</button>
            </>
          ) : (
            <button type="button" className="link" onClick={() => setRemoving(true)}>Remove student</button>
          )}
        </div>
      )}
    </div>
  )
}
