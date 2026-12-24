// The whole marking flow on one screen. Choosing a step (hover, tap or keyboard) plays its picture.
import { useEffect, useState } from 'react'
import { MAX_ATTEMPTS } from '../lib/store.js'
import { Mark } from './ui.jsx'

const STEP_MS = 3000
const RING = 'M70 13A60 75 0 1 1 69.9 13'

function Person() {
  return (
    <g className="person">
      <path className="shirt" d="M12 162C14 139 40 132 59 126H81C100 132 126 139 128 162Z" />
      <path className="skin" d="M60 104H80V127C76 134 64 134 60 127Z" />
      <path className="skin" d="M46 78C46 100 56 114 70 114C84 114 94 100 94 78C94 62 86 52 70 52C54 52 46 62 46 78Z" />
      <path className="hair" d="M44 82C38 56 50 41 71 41C92 41 102 57 96 82C95 73 92 67 87 63C76 68 62 67 54 62C48 67 45 74 44 82Z" />
      <path className="line" d="M53.5 74.5Q59 71.5 64 74.5M76 74.5Q81 71.5 86.5 74.5M70 83L68 92.5H71.5M62.5 101Q70 106 77.5 101" />
      <g className="open"><circle cx="59" cy="81.5" r="2.7" /><circle cx="81" cy="81.5" r="2.7" /></g>
      <path className="line shut" d="M54.5 81Q59 85 63.5 81M76.5 81Q81 85 85.5 81" />
    </g>
  )
}

const Oval = ({ name }) => (
  <svg className={`oval-pic ${name}`} viewBox="0 0 140 176" aria-hidden="true">
    <clipPath id={`${name}-in`}><ellipse cx="70" cy="88" rx="50" ry="65" /></clipPath>
    <mask id={`${name}-lit`} maskUnits="userSpaceOnUse" x="0" y="0" width="140" height="176">
      <path className="sweep" d={RING} pathLength="1" />
    </mask>
    <g clipPath={`url(#${name}-in)`}>
      <rect className="room" width="140" height="176" />
      <Person />
      <rect className="flash" width="140" height="176" />
    </g>
    <path className="ring" d={RING} pathLength="360" />
    <path className="ring lit" d={RING} pathLength="360" mask={`url(#${name}-lit)`} />
  </svg>
)

const Card = () => (
  <svg viewBox="28 37 84 105" aria-hidden="true"><rect className="room" x="28" y="37" width="84" height="105" /><Person /></svg>
)

const STEPS = [
  {
    title: 'Press Mark attendance',
    detail: 'In the register, choose the class and press the button beside the student’s name. If the browser asks for the camera, choose Allow.',
  },
  {
    title: 'Place the face in the oval',
    detail: 'The student looks straight at the camera and holds still for about two seconds. The ring turns green once the face is in place.',
    picture: () => <Oval name="place" />,
  },
  {
    title: 'Blink to capture',
    detail: 'One normal blink takes the photo. A printed photo can’t blink, so holding one up to the camera won’t work.',
    picture: () => <Oval name="blink" />,
  },
  {
    title: 'Use the photo',
    detail: 'Press Use this photo if the face is clear, or Try again for a new one. The app then compares it with the college photo.',
    picture: () => <span className="cards"><Card /><Card /></span>,
  },
  {
    title: 'Read the result',
    detail: `A match marks the student present. If it misses, they can try again. After ${MAX_ATTEMPTS} misses, the organization decides.`,
    results: true,
  },
]

export default function GuideFlow() {
  const [step, setStep] = useState(0)
  const [run, setRun] = useState(0) // a new run replays the picture
  // The steps walk through once on their own, until someone chooses one.
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    if (!playing) return
    const last = step === STEPS.length - 1
    const id = setTimeout(() => (last ? setPlaying(false) : setStep(step + 1)), STEP_MS)
    return () => clearTimeout(id)
  }, [playing, step])

  const choose = (i) => {
    setPlaying(false)
    setStep(i)
    setRun((r) => r + 1)
  }

  return (
    <>
      <div className="head">
        <h1>How to mark attendance</h1>
        <p>Choose a step to see how it works.</p>
      </div>

      <div className="flow" style={{ '--n': step }}>
        <ol>
          {STEPS.map(({ title, detail, picture, results }, i) => {
            const on = i === step
            return (
              <li key={title} className={`${on ? 'on' : ''}${i <= step ? ' reached' : ''}${picture ? '' : ' plain'}`}>
                {i > 0 && <svg className="arrow" viewBox="0 0 36 14" aria-hidden="true"><path d="M2 7H33" pathLength="1" /><path d="M27 1.5L33.5 7L27 12.5" pathLength="1" /></svg>}
                <button type="button" aria-pressed={on} onPointerEnter={(e) => e.pointerType === 'mouse' && choose(i)} onClick={() => choose(i)}>
                  {picture && <span className="pic" key={on ? `on-${run}` : 'off'}>{picture()}</span>}
                  <span className="name"><i>{i + 1}</i>{title}</span>
                  {results && (
                    <span className="results" key={on ? `on-${run}` : 'off'}>
                      <span><Mark status="present" draw={on} />Match: present</span>
                      <span><Mark status="absent" draw={on} />No match: absent</span>
                      <span><Mark status="review" draw={on} />{MAX_ATTEMPTS} misses: review</span>
                    </span>
                  )}
                </button>
                <p>{detail}</p>
              </li>
            )
          })}
        </ol>
        <div className={`again${step === STEPS.length - 1 ? ' on' : ''}`} aria-hidden="true"><span>No match? Try again, up to {MAX_ATTEMPTS} times</span></div>
        <div className="rail" aria-hidden="true"><i /></div>
      </div>
    </>
  )
}
