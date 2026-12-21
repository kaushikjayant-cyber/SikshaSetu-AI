import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { api } from '../api/client'
import { homeFor, useAuth } from '../auth/AuthContext'
import { Avatar, Icon, Logo } from './ui'
import ThemeToggle from './ThemeToggle'
import { classCache, forgetClasses } from './classCache'
import DoubtLauncher from './doubts/DoubtLauncher'
import { isOpen } from './student/theme'

// [to, label, icon, end]. Routes are defined in App.jsx.
const STUDENT_NAV = [
  ['/student', 'Dashboard', 'home', true],
  ['/student/assignments', 'Assignments', 'calendar'],
  ['/student/subjects', 'My subjects', 'layers'],
  ['/student/tutor', 'AI tutor & doubts', 'chat'],
  ['/student/progress', 'My progress', 'trend'],
]

const TEACHER_NAV = [
  ['/teacher', 'Overview', 'home', true],
  ['/teacher/assignments', 'Assignments', 'calendar'],
  ['/teacher/questions', 'Question bank', 'quiz'],
  ['/teacher/gaps', 'Learning gaps', 'radar'],
  ['/teacher/classes', 'My classes', 'users'],
  ['/teacher/materials', 'Study materials', 'file'],
]

// Presentation only: which nav entries sit under which section heading.
const STUDENT_SECTIONS = [
  ['Learn', ['/student', '/student/assignments', '/student/subjects', '/student/tutor']],
  ['Track', ['/student/progress']],
]
const TEACHER_SECTIONS = [
  ['Teaching', ['/teacher']],
  ['Assessments', ['/teacher/assignments', '/teacher/questions']],
  ['Classes', ['/teacher/gaps', '/teacher/classes']],
  ['Content', ['/teacher/materials']],
]
// Admins get the teacher screens (every class) plus the school admin page on top.
const ADMIN_NAV = [['/admin', 'School admin', 'settings'], ...TEACHER_NAV]
const ADMIN_SECTIONS = [['Administration', ['/admin']], ...TEACHER_SECTIONS]

// Each page renders its own <Layout>, so the sidebar remounts on navigation.
// Cache the teacher's class list per user so the sub-links don't flicker or refetch.

function useTeacherClasses(enabled, username) {
  const cached = enabled && classCache.user === username ? classCache.list : null
  const [classes, setClasses] = useState(cached)
  useEffect(() => {
    if (!enabled || cached) return
    let alive = true
    api('/teacher/classes')
      .then((list) => {
        if (!Array.isArray(list)) return
        classCache.user = username
        classCache.list = list
        if (alive) setClasses(list)
      })
      .catch(() => {}) // Sub-links are a shortcut; the "My classes" page still works if this fails.
    return () => { alive = false }
  }, [enabled, cached, username])
  // A request that resolves after a re-render fills the cache but cancels its own setState, so read the cache too.
  return classes || cached
}

// Number of assignments the student still has to submit (shown as a badge in the sidebar).
const pendingCache = { user: null, count: null }

function usePendingAssignments(enabled, username) {
  const [count, setCount] = useState(enabled && pendingCache.user === username ? pendingCache.count : null)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    api('/me/assignments')
      .then((list) => {
        const n = Array.isArray(list) ? list.filter((a) => isOpen(a)).length : 0
        pendingCache.user = username
        pendingCache.count = n
        if (alive) setCount(n)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [enabled, username])
  return count
}

const displayName = (name = '') => name.replace(/\s*\(demo\)\s*/i, '').trim() || name

function NavItem({ to, label, icon, end, badge, onNavigate }) {
  return (
    <NavLink to={to} end={end} onClick={onNavigate}
      className={({ isActive }) =>
        `group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
      {({ isActive }) => (
        <>
          <span className={`absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-brand-600 transition-opacity ${isActive ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true" />
          <Icon name={icon} className={`h-5 w-5 shrink-0 ${isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-600'}`} />
          <span className="truncate">{label}</span>
          {badge > 0 && (
            <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[0.7rem] font-semibold tabular-nums leading-none text-white">
              {badge}<span className="sr-only"> to do</span>
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

function ClassLinks({ classes, onNavigate }) {
  if (!classes || classes.length === 0) return null
  return (
    <ul className="mb-1 ml-[1.375rem] mt-0.5 space-y-0.5 border-l border-slate-200 pl-[9px]" aria-label="Your classes">
      {classes.map((c) => (
        <li key={c.id}>
          <NavLink to={`/teacher/classes/${c.id}`} onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                isActive ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
            <span className="truncate">Class {c.name}</span>
            {typeof c.students === 'number' && (
              <span className="shrink-0 rounded-full bg-slate-100 px-1.5 text-[0.7rem] font-medium tabular-nums text-slate-500" title={`${c.students} students`}>
                {c.students}<span className="sr-only"> students</span>
              </span>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

// fit: the page sizes itself to the window (the tutor chat), so no extra bottom space for the floating button.
export default function Layout({ children, fit = false }) {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const closeBtn = useRef(null)
  const menuBtn = useRef(null)
  const isTeacher = user.role !== 'student'
  const isAdmin = user.role === 'admin'
  const nav = isAdmin ? ADMIN_NAV : isTeacher ? TEACHER_NAV : STUDENT_NAV
  const sections = isAdmin ? ADMIN_SECTIONS : isTeacher ? TEACHER_SECTIONS : STUDENT_SECTIONS
  const classes = useTeacherClasses(isTeacher, user.username)
  const pending = usePendingAssignments(!isTeacher, user.username)
  const name = displayName(user.name)
  const roleLine = isTeacher
    ? `${user.role === 'admin' ? 'Admin' : 'Teacher'}${classes ? ` · ${classes.length} class${classes.length === 1 ? '' : 'es'}` : ''}`
    : user.class_name ? `Student · Class ${user.class_name}` : 'Student'

  // Mobile drawer: Escape closes it, focus moves into it on open and back to the menu button on close.
  useEffect(() => {
    if (!open) return
    closeBtn.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    const menu = menuBtn.current
    return () => {
      document.removeEventListener('keydown', onKey)
      menu?.focus()
    }
  }, [open])

  const close = () => setOpen(false)
  function handleLogout() {
    forgetClasses()
    pendingCache.user = null
    pendingCache.count = null
    logout()
  }

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-brand-700 focus:shadow-lg">
        Skip to content
      </a>

      {open && <div className="fixed inset-0 z-30 bg-slate-950/45 backdrop-blur-[2px] lg:hidden" onClick={close} aria-hidden="true" />}

      <aside id="app-sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white transition-[transform,visibility] duration-200 lg:sticky lg:top-0 lg:visible lg:h-screen lg:w-64 lg:translate-x-0 ${
          open ? 'visible translate-x-0 shadow-2xl' : 'invisible -translate-x-full'}`}
        aria-label="Sidebar"
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-3">
          <Link to={homeFor(user.role)} onClick={close} className="flex min-w-0 items-center gap-2.5 rounded-lg px-3 py-1">
            <Logo className="h-9 w-9" />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-display text-base font-bold text-slate-900">ShikshaSetu AI</span>
              <span className="text-xs font-medium text-slate-500">{isAdmin ? 'School admin' : isTeacher ? 'Educator Portal' : 'Student Portal'}</span>
            </span>
          </Link>
          <button ref={closeBtn} type="button" onClick={close} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Close menu">
            <Icon name="close" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label={isTeacher ? 'Teacher navigation' : 'Student navigation'}>
          {sections.map(([heading, routes]) => (
            <div key={heading} className="mt-5 first:mt-0">
              <p className="mb-1 px-3 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-slate-400">{heading}</p>
              <ul className="space-y-0.5">
                {nav.filter(([to]) => routes.includes(to)).map(([to, label, icon, end]) => (
                  <li key={to}>
                    <NavItem to={to} label={label} icon={icon} end={end} onNavigate={close}
                      badge={to === '/student/assignments' ? pending : 0} />
                    {to === '/teacher/assignments' && (
                      <Link to="/teacher/assignments?new=1" onClick={close}
                        className="mb-1 ml-[1.375rem] mt-0.5 flex items-center gap-2 rounded-lg border-l border-slate-200 py-1.5 pl-[21px] pr-3 text-sm font-medium text-brand-700 hover:bg-brand-50">
                        <Icon name="plus" className="h-3.5 w-3.5" />New assignment
                      </Link>
                    )}
                    {to === '/teacher/classes' && <ClassLinks classes={classes} onNavigate={close} />}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-slate-200 p-3">
          <div className="flex items-center gap-3 px-3 py-1">
            <Avatar name={name} className="h-9 w-9 text-sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
              <p className="truncate text-xs text-slate-500">{roleLine}</p>
            </div>
            <ThemeToggle className="-mr-1" />
            <button type="button" onClick={handleLogout} title="Log out" aria-label="Log out"
              className="-mr-2 shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-red-700">
              <Icon name="logout" className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:hidden">
          <button ref={menuBtn} type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="app-sidebar"
            className="-ml-2 rounded-lg p-2 text-slate-700 hover:bg-slate-100" aria-label="Open menu">
            <Icon name="menu" />
          </button>
          <Link to={homeFor(user.role)} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg">
            <Logo className="h-8 w-8" />
            <span className="truncate font-display font-bold text-slate-900">ShikshaSetu AI</span>
          </Link>
          <ThemeToggle />
          <Avatar name={name} className="h-8 w-8 text-xs" />
        </header>

        {user.is_demo && (
          <p className="truncate border-b border-amber-200/70 bg-amber-50 px-4 py-1 text-center text-xs leading-5 text-amber-900">
            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500 align-middle" aria-hidden="true" />
            <b className="font-semibold">Demo mode</b> · all students and scores are synthetic
          </p>
        )}

        {/* Students get extra bottom space so the floating "Ask a doubt" button never covers the last content. */}
        <main id="main" tabIndex={-1}
          className={`mx-auto w-full max-w-7xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8 ${isTeacher || fit ? '' : 'pb-24 lg:pb-24'}`}>
          {children}
        </main>
      </div>
      {!isTeacher && <DoubtLauncher />}
    </div>
  )
}
