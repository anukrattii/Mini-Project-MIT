import { useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router-dom'
import { college } from '../data/students.js'
import { reviewQueue, useStore } from '../lib/store.js'

export const STATUS = { present: 'Present', absent: 'Absent', review: 'Under review', open: 'Not marked', holiday: 'Holiday', off: 'No class' }

// One pen stroke per path, the way a teacher writes P and A in a register.
const PEN = {
  present: ['M7 20.6C7.6 14.6 8 9.4 8.2 4.2C13 2.4 18.4 4.2 17.8 8.6C17.1 12.6 12 13.4 8 12.6'],
  absent: ['M4.2 20.6C7.2 14.4 9.6 8.8 12.1 3.6C14.2 9 16.6 14.8 19.4 20.2', 'M6.8 14.8C10.4 13.9 13.8 13.7 17.4 14'],
  review: ['M7 20.6C7.6 14.6 8 9.4 8.2 4.2C13 2.4 18.2 4 17.6 8C17 11.6 12 12.4 8 11.8', 'M11.6 12.2C13.6 15 15.6 17.8 18.6 20.4'],
}

export function Mark({ status, draw = false }) {
  if (!PEN[status]) return null
  return (
    <svg className={`mark ${status}${draw ? ' draw' : ''}`} viewBox="0 0 24 24" aria-hidden="true">
      {PEN[status].map((d, i) => <path key={d} d={d} pathLength="1" style={{ '--i': i }} />)}
    </svg>
  )
}

export const Status = ({ status }) => (
  <span className={`status ${status}`}><Mark status={status} />{STATUS[status]}</span>
)

/** A row of choices with one picked. */
export const Switch = ({ label, value, onChange, options }) => (
  <div className="switch" role="group" aria-label={label}>
    {options.map((o) => <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
  </div>
)

/** A student's photo, or their initials if the picture can't be loaded. */
export function Photo({ who, alt = '' }) {
  const [broken, setBroken] = useState(null)
  if (broken !== who.photo) return <img src={who.photo} alt={alt} onError={() => setBroken(who.photo)} />
  const initials = who.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  return <span className="initials">{initials}</span>
}

export function Layout() {
  const waiting = reviewQueue(useStore()).length
  return (
    <>
      <header className="top">
        <div>
          <Link to="/" className="brand" viewTransition>
            <img src="/logo-mit.png" alt="" />
            <span><b>{college.name}</b><small>Face attendance, {college.city}</small></span>
          </Link>
          <nav>
            <NavLink to="/" end viewTransition>Register</NavLink>
            <NavLink to="/organization" viewTransition>Organization{waiting > 0 && <i aria-label={`${waiting} waiting`}>{waiting}</i>}</NavLink>
            <NavLink to="/guide" viewTransition>Guide</NavLink>
          </nav>
        </div>
      </header>
      <main><Outlet /></main>
      <footer className="end">
        <div>
          <p><b>{college.name}, {college.city}</b><small>A student project, not the official college website.</small></p>
          <nav aria-label="Footer">
            <Link to="/guide" viewTransition>How to mark attendance</Link>
            <a href={college.site} target="_blank" rel="noreferrer">College website</a>
          </nav>
        </div>
      </footer>
      <ScrollRestoration />
    </>
  )
}
