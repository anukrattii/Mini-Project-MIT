import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Mark, Photo } from '../components/ui.jsx'
import { createCamera } from '../lib/camera.js'
import { MATCH_PERCENT, percentOf } from '../lib/score.js'
import { addAttempt, canAttempt, dayOf, findStudent, MAX_ATTEMPTS, roster, useStore } from '../lib/store.js'
import { today } from '../lib/dates.js'

const ERRORS = {
  NotAllowedError: ['The camera is blocked', 'Press the icon beside the web address, allow the camera, then try again.'],
  NotFoundError: ['No camera found', 'Connect a camera, or open this page on a phone.'],
  NotReadableError: ['Another app is using the camera', 'Close video calls and other camera apps, then try again.'],
  insecure: ['The camera needs a secure page', 'Open the https:// address of this site.'],
}

export default function MarkAttendance() {
  const { id } = useParams()
  const who = findStudent(useStore(), id)
  return who ? <Session key={id} who={who} /> : <Navigate to="/" replace />
}

function Session({ who }) {
  const s = useStore()
  const day = dayOf(s, who.id, today())
  const [allowed] = useState(() => canAttempt(day))
  const video = useRef(null)
  const overlay = useRef(null)
  const oval = useRef(null)
  const camera = useRef(null)
  const [view, setView] = useState({ phase: 'loading', title: 'Getting ready', hint: 'Loading the face check.', progress: 0 })
  const [shot, setShot] = useState(null) // the photo just taken
  const [comparing, setComparing] = useState(false)
  const [result, setResult] = useState(null)
  const dialog = useRef(null)
  const [run, setRun] = useState(0)
  const [facing, setFacing] = useState('user')
  const [canFlip, setCanFlip] = useState(false)

  const fail = (err) => {
    console.error(err)
    const [title, hint] = ERRORS[err.name] ?? ERRORS[err.message] ?? ['The face check didn’t load', 'Check the internet connection, then try again.']
    setShot(null)
    setComparing(false)
    setView((v) => ({ ...v, phase: 'error', title, hint }))
  }

  useEffect(() => {
    if (!allowed) return
    const cam = createCamera({
      video: video.current,
      overlay: overlay.current,
      oval: oval.current,
      photo: who.photo,
      others: roster(s).filter((st) => st.id !== who.id),
      facing,
      onView: (next) => setView((v) => ({ ...v, ...next })),
      onCapture: setShot,
      onError: fail,
    })
    camera.current = cam
    return () => cam.stop()
    // The camera belongs to one student; a change elsewhere in the store must not restart it.
  }, [allowed, run, facing, who.id])

  // Phones and tablets: let the teacher use the rear camera.
  useEffect(() => {
    if (!matchMedia('(pointer: coarse)').matches) return
    navigator.mediaDevices?.enumerateDevices().then((d) => setCanFlip(d.filter((x) => x.kind === 'videoinput').length > 1), () => {})
  }, [view.phase])

  const open = comparing || !!result
  useEffect(() => {
    if (open) dialog.current?.showModal()
    else dialog.current?.close()
  }, [open])

  if (!allowed) return <Navigate to={`/student/${who.id}`} replace />

  const first = who.name.split(' ')[0]
  const left = result ? MAX_ATTEMPTS - result.used : 0
  const next = roster(s, who.classId).find((st) => st.id !== who.id && dayOf(s, st.id, today()).status === 'open')
  const again = () => {
    setResult(null)
    setShot(null)
    camera.current.restart()
  }
  const retry = () => {
    setView((v) => ({ ...v, phase: 'loading', title: 'Getting ready', hint: 'Loading the face check.' }))
    setRun(run + 1)
  }
  const submit = async () => {
    setComparing(true)
    try {
      const { matched, score, closer } = await camera.current.check()
      const saved = addAttempt(who.id, { matched, score, closer, img: shot })
      setResult({ score, closer, used: saved.attempts.length, status: saved.status })
      setComparing(false)
    } catch (err) {
      fail(err)
    }
  }

  return (
    <div className={`cam ${view.phase}`}>
      <header className="camtop">
        <Link to="/" className="link" viewTransition>Back to register</Link>
        <span><b>{who.name}</b><small>Try {result ? result.used : day.attempts.length + 1} of {MAX_ATTEMPTS}</small></span>
      </header>

      <div className="lens">
        <div className="oval" ref={oval}><video ref={video} playsInline muted /></div>
        <canvas ref={overlay} />
      </div>

      <div className="say" role="status">
        <h1>{view.title}</h1>
        <p>{view.hint}</p>
        {view.phase === 'loading' && <div className="load"><i style={{ transform: `scaleX(${view.progress})` }} /></div>}
        {view.phase === 'error' && <button type="button" className="btn" onClick={retry}>Try again</button>}
        {view.phase === 'align' && canFlip && <button type="button" className="link" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>Switch camera</button>}
        {shot && (
          <div className="acts">
            <button type="button" className="btn" onClick={submit} disabled={open}>Use this photo</button>
            <button type="button" className="btn quiet" onClick={again} disabled={open}>Try again</button>
          </div>
        )}
      </div>

      <dialog ref={dialog} className="modal compare" aria-labelledby="verdict" onCancel={(e) => e.preventDefault()}>
        {open && (
          <>
            <div className={`faces${comparing ? ' busy' : ''}`}>
              <figure><Photo who={who} alt={`College photo of ${who.name}`} /><figcaption>College photo</figcaption></figure>
              <figure><img src={shot} alt="The photo just taken" /><figcaption>Just now</figcaption></figure>
            </div>
            <h2 id="verdict" role="status">
              {comparing && 'Comparing the photos'}
              {result && <Mark status={result.status} draw />}
              {result?.status === 'present' && `${first} is present`}
              {result?.status === 'absent' && 'No match'}
              {result?.status === 'review' && 'Sent for review'}
            </h2>
            <p>
              {comparing && `Checking this photo against ${first}’s college photo.`}
              {result?.status === 'present' && `The photos are ${percentOf(result.score)}% similar. ${MATCH_PERCENT}% is enough to match.`}
              {result?.status === 'absent' && `${result.closer ? `This face looks more like ${result.closer}.` : `The photos are ${percentOf(result.score)}% similar and need ${MATCH_PERCENT}%.`} ${first} is absent for now, with ${left} ${left === 1 ? 'try' : 'tries'} left.`}
              {result?.status === 'review' && `Five photos didn’t match. The organization will look at them and approve or decline ${first}’s attendance.`}
            </p>
            {result && (
              <div className="acts">
                {result.status === 'absent' ? (
                  <button type="button" className="btn" onClick={again}>Try again</button>
                ) : next ? (
                  <Link to={`/student/${next.id}/mark`} className="btn" replace>Next: {next.name}</Link>
                ) : (
                  <Link to="/" className="btn">Back to register</Link>
                )}
                {result.status === 'review' ? <Link to="/organization" className="link">Open review</Link> : next && <Link to="/" className="link">Back to register</Link>}
              </div>
            )}
          </>
        )}
      </dialog>
    </div>
  )
}
