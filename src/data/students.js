export const college = {
  name: 'Mahakal Institute of Technology',
  city: 'Ujjain',
  site: 'https://mitujjain.ac.in',
}

// The classes a teacher can switch between. `prefix` starts the roll numbers.
export const classes = [
  { id: 'cse-a', name: 'CSE A', course: 'Computer Science and Engineering', prefix: 'CS' },
  { id: 'csd-a', name: 'CSD A', course: 'Computer Science, AI and Data Science', prefix: 'CD' },
]
export const classOf = (student) => classes.find((c) => c.id === student.classId) ?? classes[0]

// The students the app starts with. `photo` is the college photo every live capture is compared with.
// More are added from the register with "Add student", and those are kept in the browser (see store.js).
export const students = [
  { id: 'anukrati', classId: 'cse-a', name: 'Anukrati Vishwadharma', roll: 'CS-01', photo: '/students/anukrati.jpg' },
  { id: 'aarav', classId: 'cse-a', name: 'Aarav Patel', roll: 'CS-02', photo: '/students/aarav.jpg' },
  { id: 'kabir', classId: 'cse-a', name: 'Kabir Joshi', roll: 'CS-03', photo: '/students/kabir.jpg' },
  { id: 'meera', classId: 'cse-a', name: 'Meera Solanki', roll: 'CS-04', photo: '/students/meera.jpg' },
  { id: 'riya', classId: 'cse-a', name: 'Riya Sharma', roll: 'CS-05', photo: '/students/riya.jpg' },
  { id: 'rohan', classId: 'cse-a', name: 'Rohan Verma', roll: 'CS-06', photo: '/students/rohan.jpg' },
  { id: 'krishna', classId: 'cse-a', name: 'Krishna Dixit', roll: 'CS-07', photo: '/students/krishna.jpg' },

  { id: 'ananya', classId: 'csd-a', name: 'Ananya Tiwari', roll: 'CD-01', photo: '/students/ananya.jpg' },
  { id: 'arjun', classId: 'csd-a', name: 'Arjun Rathore', roll: 'CD-02', photo: '/students/arjun.jpg' },
  { id: 'dev', classId: 'csd-a', name: 'Dev Malviya', roll: 'CD-03', photo: '/students/dev.jpg' },
  { id: 'kavya', classId: 'csd-a', name: 'Kavya Nair', roll: 'CD-04', photo: '/students/kavya.jpg' },
  { id: 'nikhil', classId: 'csd-a', name: 'Nikhil Chouhan', roll: 'CD-05', photo: '/students/nikhil.jpg' },
  { id: 'tara', classId: 'csd-a', name: 'Tara Mehta', roll: 'CD-06', photo: '/students/tara.jpg' },
]
