import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { homeFor, useAuth } from '../auth/AuthContext'
import { Icon, Logo } from '../components/ui'
import ThemeToggle from '../components/ThemeToggle'

// Shown on the login page in local development only, unless VITE_DEMO_PASSWORD is set for the build.
// Never set it on a public site: the demo accounts include a teacher and an admin.
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || (import.meta.env.DEV ? 'demo1234' : '')
const DEMO_ACCOUNTS = [
  ['Students', [['aarav', 'Class 10-A'], ['diya', 'Class 10-A'], ['kabir', 'Class 10-A']]],
  ['Teachers', [['teacher1', '3 classes'], ['teacher2', 'Class 9-A']]],
  ['Admin', [['admin1', 'Whole school']]],
]

const SCHOOL_NAME = 'PM SHRI Govt. Senior Sec. School, Jodkiya'

const POINTS = [
  ['radar', 'See topic-level gaps early'],
  ['bot', 'A tutor that cites its source'],
  ['users', 'Teachers stay in control'],
]

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const from = useLocation().state?.from
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // After sign-in, go back to the page that asked for it if it belongs to this role's area.
  const destination = (role) => {
    const home = homeFor(role)
    return typeof from === 'string' && (from === home || from.startsWith(`${home}/`) || from.startsWith(`${home}?`)) ? from : home
  }

  if (user) return <Navigate to={destination(user.role)} replace />

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const u = await login(username, password)
      navigate(destination(u.role), { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function fillDemo(name) {
    setUsername(name)
    setPassword(DEMO_PASSWORD)
    setError('')
  }

  const input =
    'w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15'

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <ThemeToggle className="fixed right-4 top-4 z-10" />
      {/* Brand panel */}
      <aside className="theme-light relative hidden overflow-hidden bg-linear-to-br from-brand-600 via-brand-700 to-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.10)_1px,transparent_1px)] bg-[length:20px_20px]" aria-hidden="true" />
        <div className="absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-accent-500/30 blur-3xl" aria-hidden="true" />

        <Link to="/" className="relative flex items-center gap-3 self-start rounded-lg font-display text-xl font-bold text-white focus-visible:outline-white">
          <Logo inverted className="h-10 w-10" />ShikshaSetu AI
        </Link>

        <div className="relative max-w-md">
          <h2 className="text-balance font-display text-4xl font-bold leading-tight text-white">{SCHOOL_NAME}</h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map(([icon, title]) => (
              <li key={title} className="flex items-center gap-3 font-medium text-brand-50">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20"><Icon name={icon} className="h-[18px] w-[18px]" /></span>
                {title}
              </li>
            ))}
          </ul>
        </div>

        <span aria-hidden="true" />
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center bg-slate-50 px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-in">
          <Link to="/" className="mb-8 flex items-center gap-2.5 rounded-lg font-display text-lg font-bold text-slate-900 lg:hidden">
            <Logo className="h-9 w-9" />ShikshaSetu AI
          </Link>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
            <h1 className="font-display text-2xl font-bold text-slate-900">Welcome back</h1>
            <p className="mt-1 text-sm text-slate-600">Sign in with your school account.</p>

            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="username" className="mb-1.5 block text-sm font-semibold text-slate-800">Username</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400"><Icon name="user" className="h-[18px] w-[18px]" /></span>
                  <input id="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required
                    value={username} onChange={(e) => setUsername(e.target.value)} className={input} placeholder="e.g. aarav"
                    aria-invalid={error ? true : undefined} aria-describedby={error ? 'login-error' : undefined} />
                </div>
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-slate-800">Password</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400"><Icon name="lock" className="h-[18px] w-[18px]" /></span>
                  <input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required
                    value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} pr-12`}
                    aria-invalid={error ? true : undefined} aria-describedby={error ? 'login-error' : undefined} />
                  <button type="button" onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} aria-controls="password"
                    className="absolute inset-y-0 right-1 my-1 flex w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800">
                    <Icon name={showPassword ? 'eyeOff' : 'eye'} className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {error && (
                <p id="login-error" role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                  <Icon name="alert" className="mt-px h-4 w-4 shrink-0 text-danger" />{error}
                </p>
              )}

              <button type="submit" disabled={busy}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white shadow-sm shadow-brand-600/20 transition hover:bg-brand-700 disabled:opacity-60">
                {busy
                  ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />Signing in…</>
                  : <>Sign in <Icon name="arrow" className="h-4 w-4" /></>}
              </button>
            </form>
          </div>

          {DEMO_PASSWORD && <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-card" aria-labelledby="demo-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 id="demo-heading" className="text-sm font-semibold text-slate-900">Demo accounts</h2>
              <p className="text-xs text-slate-500">Password <code className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-800">{DEMO_PASSWORD}</code> · synthetic data</p>
            </div>
            <dl className="mt-3 space-y-2">
              {DEMO_ACCOUNTS.map(([group, accounts]) => (
                <div key={group} className="flex flex-wrap items-center gap-2">
                  <dt className="w-16 shrink-0 text-xs font-medium text-slate-500">{group}</dt>
                  {accounts.map(([name, note]) => (
                    <dd key={name}>
                      <button type="button" onClick={() => fillDemo(name)} title={note}
                        aria-label={`Fill in demo account ${name} (${note})`} aria-pressed={username === name}
                        className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          username === name ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700'}`}>
                        {name}
                      </button>
                    </dd>
                  ))}
                </div>
              ))}
            </dl>
          </section>}

          <p className="mt-6 text-center text-sm text-slate-500">
            <Link to="/" className="rounded font-medium text-brand-700 hover:underline">← Back to home</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
