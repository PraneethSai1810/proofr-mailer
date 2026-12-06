import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import Layout from './components/Layout'
import Landing from './pages/Landing'
import Matches from './pages/Matches'
import Person from './pages/Person'
import Profile from './pages/Profile'
import Email from './pages/Email'
import Outreach from './pages/Outreach'

function RequireAuth({ children }) {
  const { isAuthed } = useAuth()
  return isAuthed ? children : <Navigate to="/" replace />
}

function Placeholder({ title }) {
  return (
    <div>
      <h1 className="text-3xl font-medium">{title}</h1>
      <p className="mt-2 text-muted">This page is built in an upcoming step.</p>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route path="/profile" element={<Profile />} />
            <Route path="/matches" element={<Matches />} />
            <Route path="/people/:id" element={<Person />} />
            <Route path="/people/:id/email" element={<Email />} />
           <Route path="/outreach" element={<Outreach />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}