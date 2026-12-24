import { useState } from 'react'
import { Link } from 'react-router-dom'
import OrgTabs from '../components/OrgTabs.jsx'
import { Photo, Status } from '../components/ui.jsx'
import { classOf } from '../data/students.js'
import { shortDate, timeOf } from '../lib/dates.js'
import { percentOf } from '../lib/score.js'
import { decide, findStudent, reviewed, reviewQueue, undoDecision, useStore } from '../lib/store.js'

function Case({ item, who }) {
  const [look, setLook] = useState(item.attempts.length - 1)
  const shot = item.attempts[look]

  return (
    <article className="case">
      <header>
        <h2><Link to={`/student/${who.id}`} viewTransition>{who.name}</Link></h2>
        <p><b>{classOf(who).name}</b>, {who.roll}, {shortDate(item.date)}. None of the five photos matched.</p>
      </header>

      <div className="pair">
        <figure>
          <Photo who={who} alt={`College photo of ${who.name}`} />
          <figcaption>College photo</figcaption>
        </figure>
        <figure>
          {shot.img ? <img src={shot.img} alt={`Attempt ${look + 1}`} /> : <div className="noimg">Photo not stored</div>}
          <figcaption>Attempt {look + 1} at {timeOf(shot.at)}, {percentOf(shot.score)}% similar{shot.closer && `, closer to ${shot.closer}`}</figcaption>
        </figure>
      </div>

      <div className="strip" role="group" aria-label="All five attempts">
        {item.attempts.map((a, i) => (
          <button key={a.at} type="button" aria-pressed={i === look} onClick={() => setLook(i)}>
            {a.img ? <img src={a.img} alt={`Attempt ${i + 1}`} /> : <span className="noimg" />}
            <small>{percentOf(a.score)}%</small>
          </button>
        ))}
      </div>

      <div className="verdict">
        <span>Approve marks {who.name.split(' ')[0]} present. Decline marks {who.name.split(' ')[0]} absent.</span>
        <button type="button" className="btn" onClick={() => decide(item.id, item.date, 'present')}>Approve</button>
        <button type="button" className="btn quiet" onClick={() => decide(item.id, item.date, 'absent')}>Decline</button>
      </div>
    </article>
  )
}

export default function Organization() {
  const s = useStore()
  const queue = reviewQueue(s)
  const done = reviewed(s)

  return (
    <div className="wrap">
      <OrgTabs />
      <div className="head">
        <h1>{queue.length ? `${queue.length} ${queue.length === 1 ? 'student' : 'students'} under review` : 'Nothing to review'}</h1>
        <p>
          {queue.length
            ? 'Face recognition failed all five times. Compare the photos, then approve or decline.'
            : 'When a student’s face doesn’t match five times in a day, their five photos appear here to compare.'}
        </p>
      </div>

      {queue.map((item) => <Case key={item.key} item={item} who={findStudent(s, item.id)} />)}

      {done.length > 0 && (
        <section className="decided">
          <h2>Already decided</h2>
          <ul>
            {done.map((r) => (
              <li key={r.key}>
                <span><b>{findStudent(s, r.id).name}</b><small>{classOf(findStudent(s, r.id)).name}, {shortDate(r.date)}, {r.status === 'present' ? 'approved' : 'declined'} at {timeOf(r.at)}</small></span>
                <Status status={r.status} />
                <button type="button" className="link" onClick={() => undoDecision(r.id, r.date)}>Undo</button>
                <div className="strip">
                  {r.attempts.map((a, i) => a.img && <img key={a.at} src={a.img} alt={`Attempt ${i + 1}`} />)}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
