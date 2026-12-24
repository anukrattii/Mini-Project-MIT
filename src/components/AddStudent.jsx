import { useEffect, useRef, useState } from 'react'
import { classes } from '../data/students.js'
import { addStudent, openClass, roster, rollTaken, useStore } from '../lib/store.js'

export default function AddStudent({ onClose }) {
  const s = useStore()
  const dialog = useRef(null)
  const latest = useRef(0)
  const [name, setName] = useState('')
  const [roll, setRoll] = useState('')
  const [classId, setClassId] = useState(openClass(s).id)
  const [photo, setPhoto] = useState(null)
  const [checking, setChecking] = useState(false)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])
  const clear = (field) => setErrors((e) => ({ ...e, [field]: undefined, form: undefined }))

  const choose = async (file) => {
    if (!file) return
    const turn = ++latest.current // a second choice cancels the first
    clear('photo')
    setPhoto(null)
    setChecking(true)
    try {
      const { preparePhoto } = await import('../lib/enroll.js')
      const ready = await preparePhoto(file)
      if (turn === latest.current) setPhoto(ready)
    } catch (err) {
      if (turn !== latest.current) return
      if (!err.friendly) console.error(err)
      setErrors((e) => ({
        ...e,
        photo: err.friendly ? err.message : 'The photo check didn’t load. Check the connection and choose the photo again.',
      }))
    }
    if (turn === latest.current) setChecking(false)
  }

  const submit = (e) => {
    e.preventDefault()
    const clean = { name: name.trim().replace(/\s+/g, ' '), roll: roll.trim().toUpperCase() }
    const holder = rollTaken(s, clean.roll)
    const found = {
      name: clean.name ? undefined : 'Enter the student’s name.',
      roll: !clean.roll ? 'Enter the roll number.' : holder ? `${holder.name} already has this roll number.` : undefined,
      photo: photo ? undefined : (errors.photo ?? 'Choose a photo of the student.'),
    }
    setErrors(found)
    if (found.name || found.roll || found.photo) return
    const student = addStudent({ ...clean, classId, photo })
    if (student) onClose(student.id)
    else setErrors({ form: 'This browser has no room for another photo. Remove a student you added, then try again.' })
  }

  // Suggest the number after the highest one in this class.
  const { prefix } = classes.find((c) => c.id === classId)
  const last = Math.max(0, ...roster(s, classId).map((st) => Number(st.roll.match(new RegExp(`^${prefix}-(\\d{1,3})$`))?.[1] ?? 0)))
  const example = `${prefix}-${String(last + 1).padStart(2, '0')}`
  const field = (id) => ({ 'aria-invalid': !!errors[id], 'aria-describedby': errors[id] ? `${id}-error` : undefined })
  const error = (id) => errors[id] && <small className="error" id={`${id}-error`} role="alert">{errors[id]}</small>

  return (
    <dialog ref={dialog} className="modal add" aria-labelledby="add-title" onClose={() => onClose()}>
      <form onSubmit={submit} noValidate>
        <h2 id="add-title">Add student</h2>

        <label htmlFor="name">Full name</label>
        <input id="name" className="field" value={name} onChange={(e) => (setName(e.target.value), clear('name'))} autoComplete="off" maxLength={60} autoFocus {...field('name')} />
        {error('name')}

        <div className="duo">
          <div>
            <label htmlFor="class">Class</label>
            <select id="class" className="field" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="roll">Roll number</label>
            <input id="roll" className="field" value={roll} onChange={(e) => (setRoll(e.target.value), clear('roll'))} autoComplete="off" maxLength={20} placeholder={`Like ${example}`} {...field('roll')} />
          </div>
        </div>
        {error('roll')}

        <span className="label">Photo</span>
        <div className="pick">
          <div className={`preview${checking ? ' busy' : ''}`}>{photo && <img src={photo} alt="The photo that will be saved" />}</div>
          <div>
            <input id="photo" type="file" accept="image/*" className="hidden-file" onChange={(e) => (choose(e.target.files[0]), (e.target.value = ''))} {...field('photo')} />
            <label className="btn quiet" htmlFor="photo">{photo ? 'Change photo' : 'Choose photo'}</label>
            <small role="status">
              {checking ? 'Looking for the face.' : photo ? 'Face found. This photo is ready.' : 'One face, looking at the camera, in good light.'}
            </small>
            {error('photo')}
          </div>
        </div>

        {error('form')}
        <div className="acts">
          <button type="submit" className="btn" disabled={checking}>Add student</button>
          <button type="button" className="btn quiet" onClick={() => dialog.current.close()}>Cancel</button>
        </div>
      </form>
    </dialog>
  )
}
