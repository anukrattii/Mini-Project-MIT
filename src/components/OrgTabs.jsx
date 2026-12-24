import { NavLink } from 'react-router-dom'
import { reviewQueue, useStore } from '../lib/store.js'

export default function OrgTabs() {
  const waiting = reviewQueue(useStore()).length
  return (
    <nav className="switch orgtabs" aria-label="Organization">
      <NavLink to="/organization" end viewTransition>Reviews{waiting > 0 && ` (${waiting})`}</NavLink>
      <NavLink to="/organization/holidays" viewTransition>Holidays</NavLink>
    </nav>
  )
}
