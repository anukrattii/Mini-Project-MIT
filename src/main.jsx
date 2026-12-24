import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import '@fontsource-variable/anek-latin/standard.css'
import './styles.css'
import { Layout } from './components/ui.jsx'
import Register from './pages/Register.jsx'
import Student from './pages/Student.jsx'
import Organization from './pages/Organization.jsx'
import Holidays from './pages/Holidays.jsx'
import Guide from './pages/Guide.jsx'

// The camera page carries the face engine, so it only downloads when it is opened.
const MarkAttendance = lazy(() => import('./pages/MarkAttendance.jsx'))

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Register /> },
      { path: '/student/:id', element: <Student /> },
      { path: '/organization', element: <Organization /> },
      { path: '/organization/holidays', element: <Holidays /> },
      { path: '/guide', element: <Guide /> },
    ],
  },
  {
    path: '/student/:id/mark',
    element: (
      <Suspense fallback={<div className="cam" />}>
        <MarkAttendance />
      </Suspense>
    ),
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

createRoot(document.getElementById('root')).render(<RouterProvider router={router} />)
