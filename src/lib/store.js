// The whole "database": one JSON object in this browser's localStorage.
// Every open tab stays in step through the `storage` event.
import { useSyncExternalStore } from 'react'
import { holidayOn } from '../data/holidays.js'
import { classes, students } from '../data/students.js'
import { fromKey, toKey, today } from './dates.js'

const KEY = 'mit-attendance-v1'
export const MAX_ATTEMPTS = 5

// added: students enrolled in this browser. calendar: days the college opened or closed itself.
const fresh = () => ({ startedOn: today(), classId: classes[0].id, days: {}, added: [], calendar: {} })

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    if (saved?.startedOn && saved.days) {
      const added = (saved.added ?? []).map((st) => ({ classId: classes[0].id, ...st })) // saved before classes existed
      return { ...fresh(), ...saved, added }
    }
  } catch {
    /* unreadable data falls through to a fresh start */
  }
  return fresh()
}

let state = read()
const listeners = new Set()

/** @returns {boolean} false when the browser had no room left and the change lives in memory only */
function save(next) {
  state = next
  let kept = true
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Storage is full: drop photos of settled days, keep those still waiting for review.
    for (const day of Object.values(state.days)) {
      if (day.status !== 'review') day.attempts = day.attempts.map(({ img, ...rest }) => rest)
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      kept = false
    }
  }
  listeners.forEach((fn) => fn())
  return kept
}

// Remember the first day of use, so sample history stops there and real records begin.
save(state)

window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return
  state = read()
  listeners.forEach((fn) => fn())
})

export const useStore = () =>
  useSyncExternalStore(
    (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    () => state,
  )

const slot = (id, date) => `${id}/${date}`

/* ---------- classes and students ---------- */

/** The class the register is showing. */
export const openClass = (s) => classes.find((c) => c.id === s.classId) ?? classes[0]
export const setClass = (classId) => save({ ...state, classId })

/** Everyone, or one class. */
export const roster = (s, classId) => [...students, ...s.added].filter((st) => !classId || st.classId === classId)
export const findStudent = (s, id) => roster(s).find((st) => st.id === id)
export const rollTaken = (s, roll) => roster(s).find((st) => st.roll.toUpperCase() === roll.toUpperCase())

/** @returns the new student, or null when the browser has no room for another photo */
export function addStudent({ name, roll, classId, photo }) {
  const before = state
  const student = { id: `s${Date.now().toString(36)}`, name, roll, classId, photo, since: today() }
  if (save({ ...state, classId, added: [...state.added, student] })) return student
  save(before)
  return null
}

export function removeStudent(id) {
  const days = Object.fromEntries(Object.entries(state.days).filter(([key]) => !key.startsWith(`${id}/`)))
  save({ ...state, days, added: state.added.filter((st) => st.id !== id) })
}

/* ---------- sample history ---------- */

const hash = (text) => {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return (h ^ (h >>> 13)) >>> 0
}

function sample(id, date) {
  const n = hash(id + date)
  const at = fromKey(date)
  at.setHours(9, 5 + (n % 50))
  return n % 100 < 86
    ? { status: 'present', via: 'face', at: at.getTime(), attempts: [] }
    : { status: 'absent', via: null, at: null, attempts: [] }
}

/* ---------- the college calendar ---------- */

/** What kind of day it is for a class: { closed: why }, { opened: why }, or neither on a working day. */
export function dayPlan(s, date, classId) {
  const change = s.calendar[date]
  if (change && (!change.classId || change.classId === classId)) return change.open ? { opened: change.note } : { closed: change.note }
  return { closed: holidayOn(date) }
}

/** Opens the college on a holiday, or closes it on a working day. No classId means every class. */
export const changeDay = (date, { open, note, classId }) => save({ ...state, calendar: { ...state.calendar, [date]: { open, note, classId } } })

export function undoChange(date) {
  const calendar = { ...state.calendar }
  delete calendar[date]
  save({ ...state, calendar })
}

/* ---------- reading ---------- */

/** The first day with a record: sample history for the starting class, the joining day for anyone added. */
export function historyStart(s, id) {
  const since = findStudent(s, id)?.since
  if (since) return since
  const d = fromKey(s.startedOn)
  return toKey(new Date(d.getFullYear(), d.getMonth() - 2, 1))
}

/** One student's record for one day. status: present | absent | review | open | holiday | off */
export function dayOf(s, id, date) {
  const real = s.days[slot(id, date)]
  if (real) return real
  const none = { via: null, at: null, attempts: [] }
  const now = today()
  if (dayPlan(s, date, findStudent(s, id)?.classId).closed) return { status: 'holiday', ...none }
  if (date === now) return { status: 'open', ...none }
  if (date > now || date < historyStart(s, id)) return { status: 'off', ...none }
  return date < s.startedOn ? sample(id, date) : { status: 'absent', ...none }
}

/** Totals over a list of dates. Today counts once it is marked; a day under review does not count yet. */
export function summary(s, id, dates) {
  const n = { present: 0, absent: 0, review: 0 }
  for (const d of dates) {
    const { status } = dayOf(s, id, d)
    if (status in n) n[status]++
  }
  const total = n.present + n.absent
  return { ...n, total, percent: total ? Math.round((n.present / total) * 100) : null }
}

const records = (s) =>
  Object.entries(s.days).map(([key, day]) => {
    const [id, date] = key.split('/')
    return { key, id, date, ...day }
  })

export const reviewQueue = (s) =>
  records(s)
    .filter((r) => r.status === 'review')
    .sort((a, b) => a.at - b.at)

export const reviewed = (s) =>
  records(s)
    .filter((r) => r.via === 'review')
    .sort((a, b) => b.at - a.at)

/* ---------- writing ---------- */

const put = (id, date, day) => save({ ...state, days: { ...state.days, [slot(id, date)]: day } })

/** Can this student still use the camera today? */
export const canAttempt = (day) => ['open', 'absent'].includes(day.status) && day.via !== 'review' && day.attempts.length < MAX_ATTEMPTS

/** Adds one camera attempt. A match is present, a miss is absent, the fifth miss goes to review.
    `closer` names another student the face looks more like. */
export function addAttempt(id, { matched, score, closer, img }) {
  const date = today()
  const day = dayOf(state, id, date)
  if (!canAttempt(day)) return day
  const at = Date.now()
  const attempts = [...day.attempts, { at, score, closer, img }]
  const status = matched ? 'present' : attempts.length >= MAX_ATTEMPTS ? 'review' : 'absent'
  const next = { status, via: matched ? 'face' : null, at, attempts }
  put(id, date, next)
  return next
}

export function decide(id, date, status) {
  const day = state.days[slot(id, date)]
  if (day) put(id, date, { ...day, status, via: 'review', at: Date.now() })
}

export function undoDecision(id, date) {
  const day = state.days[slot(id, date)]
  if (day) put(id, date, { ...day, status: 'review', via: null, at: day.attempts.at(-1)?.at ?? Date.now() })
}

export function clearToday(id) {
  const days = { ...state.days }
  delete days[slot(id, today())]
  save({ ...state, days })
}
