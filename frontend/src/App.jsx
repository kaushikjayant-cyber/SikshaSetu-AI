import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { homeFor, useAuth } from './auth/AuthContext'
import Login from './pages/Login'
import Landing from './pages/Landing'
import Gaps from './pages/teacher/Gaps'
import StudentDashboard from './pages/student/Dashboard'
import TeacherDashboard from './pages/teacher/Dashboard'
import Chapter from './pages/student/Chapter'
import Quiz from './pages/student/Quiz'
import Result from './pages/student/Result'
import QuestionBank from './pages/teacher/QuestionBank'
import Materials from './pages/teacher/Materials'
import Progress from './pages/student/Progress'
import StudentDetail from './pages/teacher/StudentDetail'
import Subjects from './pages/student/Subjects'
import Subject from './pages/student/Subject'
import Tutor from './pages/student/Tutor'
import Classes from './pages/teacher/Classes'
import ClassWorkspace from './pages/teacher/ClassWorkspace'
import TeacherAssignments from './pages/teacher/Assignments'
import AssignmentDetail from './pages/teacher/AssignmentDetail'
import StudentAssignments from './pages/student/Assignments'
import Admin from './pages/admin/Admin'

// Redirects to /login if signed out, or to the user's own home if their role isn't allowed.
function Protected({ roles, children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <p className="p-8 text-slate-500">Loading…</p>
  // Remember the page so sign-in can return there.
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />
  return children
}

function Root() {
  const { user, loading } = useAuth()
  if (loading) return <p className="p-8 text-slate-500">Loading…</p>
  return user ? <Navigate to={homeFor(user.role)} replace /> : <Landing />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Root />} />
      <Route path="/login" element={<Login />} />
      <Route path="/student" element={<Protected roles={['student']}><StudentDashboard /></Protected>} />
      <Route path="/student/chapters/:id" element={<Protected roles={['student']}><Chapter /></Protected>} />
      <Route path="/student/quizzes/:id" element={<Protected roles={['student']}><Quiz /></Protected>} />
      <Route path="/student/attempts/:id" element={<Protected roles={['student']}><Result /></Protected>} />
      <Route path="/student/assignments" element={<Protected roles={['student']}><StudentAssignments /></Protected>} />
      <Route path="/student/subjects" element={<Protected roles={['student']}><Subjects /></Protected>} />
      <Route path="/student/subjects/:id" element={<Protected roles={['student']}><Subject /></Protected>} />
      <Route path="/student/tutor" element={<Protected roles={['student']}><Tutor /></Protected>} />
      <Route path="/student/progress" element={<Protected roles={['student']}><Progress /></Protected>} />
      <Route path="/student/*" element={<Navigate to="/student" replace />} />
      <Route path="/admin" element={<Protected roles={['admin']}><Admin /></Protected>} />
      <Route path="/teacher" element={<Protected roles={['teacher', 'admin']}><TeacherDashboard /></Protected>} />
      <Route path="/teacher/classes" element={<Protected roles={['teacher', 'admin']}><Classes /></Protected>} />
      <Route path="/teacher/classes/:classId" element={<Protected roles={['teacher', 'admin']}><ClassWorkspace /></Protected>} />
      <Route path="/teacher/assignments" element={<Protected roles={['teacher', 'admin']}><TeacherAssignments /></Protected>} />
      <Route path="/teacher/assignments/:id" element={<Protected roles={['teacher', 'admin']}><AssignmentDetail /></Protected>} />
      <Route path="/teacher/gaps" element={<Protected roles={['teacher', 'admin']}><Gaps /></Protected>} />
      <Route path="/teacher/questions" element={<Protected roles={['teacher', 'admin']}><QuestionBank /></Protected>} />
      <Route path="/teacher/materials" element={<Protected roles={['teacher', 'admin']}><Materials /></Protected>} />
      <Route path="/teacher/classes/:classId/students/:studentId" element={<Protected roles={['teacher', 'admin']}><StudentDetail /></Protected>} />
      <Route path="/teacher/*" element={<Navigate to="/teacher" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
