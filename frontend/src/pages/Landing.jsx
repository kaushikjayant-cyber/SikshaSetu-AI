import { Link } from 'react-router-dom'
import { Icon, Logo } from '../components/ui'
import ThemeToggle from '../components/ThemeToggle'

const FEATURES = [
  ['radar', 'Find learning gaps', 'Chapter quizzes show which topics need practice.', 'bg-brand-50 text-brand-600 ring-brand-100'],
  ['bot', 'Grounded AI tutor', 'Answers from school material, with the source page.', 'bg-accent-50 text-accent-700 ring-accent-100'],
  ['target', 'Targeted practice', 'Practice sets built from teacher-approved questions.', 'bg-amber-50 text-amber-700 ring-amber-100'],
  ['chart', 'Teacher insights', 'Class gaps, trends and students who may need support.', 'bg-violet-50 text-violet-700 ring-violet-100'],
]

const STEPS = [
  ['radar', 'Identify', 'A short quiz flags weak topics.'],
  ['book', 'Understand', 'The tutor explains from the textbook.'],
  ['target', 'Improve', 'Practise the exact topic.'],
  ['trend', 'Measure', 'The next quiz shows progress.'],
]

const FOR_STUDENTS = ['See which topics need practice', 'Ask doubts in English or Hindi', 'Get class assignments in one place']
const FOR_TEACHERS = ['Topic gaps for every class', 'Assign compulsory quizzes', 'Approve every AI-drafted question']

const TRUST = [
  ['shield', 'No diagnosis, only quiz evidence'],
  ['users', 'Teachers make every decision'],
  ['database', 'Scores visible only to the student and their teachers'],
  ['book', 'Answers only from approved material'],
]

// Illustration only — clearly labelled; not real student data.
const SAMPLE = [
  ['Standard form', 0.9, 'secure'],
  ['Solving by factorisation', 0.62, 'developing'],
  ['Discriminant', 0.55, 'developing'],
  ['Nature of roots', 0.38, 'needs_support'],
]
const SAMPLE_STYLE = {
  secure: ['bg-green-600', 'text-success', 'Secure'],
  developing: ['bg-amber-500', 'text-warning', 'Developing'],
  needs_support: ['bg-red-600', 'text-danger', 'Needs support'],
}

const container = 'mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'
const section = 'scroll-mt-16 py-16 lg:py-20'
const linkBase = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 font-semibold transition'
const linkPrimary = `${linkBase} bg-brand-600 text-white shadow-sm shadow-brand-600/25 hover:bg-brand-700`
const linkSecondary = `${linkBase} border border-slate-300 bg-white text-slate-800 shadow-sm hover:border-slate-400 hover:bg-slate-50`

function SectionHeading({ eyebrow, title }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">{eyebrow}</p>
      <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">{title}</h2>
    </div>
  )
}

function GapRadarPreview() {
  return (
    <figure className="relative w-full max-w-lg justify-self-center lg:justify-self-end" aria-label="Sample view of the Learning Gap Radar, with illustrative data">
      <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-linear-to-br from-brand-200/60 via-accent-100/60 to-transparent blur-2xl" aria-hidden="true" />
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-brand-900/5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Icon name="radar" className="h-[18px] w-[18px]" /></span>
              Learning Gap Radar
            </p>
            <p className="mt-1 text-sm text-slate-500">Mathematics · Quadratic Equations</p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-wide text-slate-500">Sample view</span>
        </div>

        <ul className="mt-5 space-y-4">
          {SAMPLE.map(([topic, value, status]) => {
            const [bar, text, label] = SAMPLE_STYLE[status]
            return (
              <li key={topic}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate font-medium text-slate-800">{topic}</span>
                  <span className={`shrink-0 text-xs font-semibold tabular-nums ${text}`}>{label} · {Math.round(value * 100)}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                  <div className={`h-full rounded-full ${bar}`} style={{ width: `${value * 100}%` }} />
                </div>
              </li>
            )
          })}
        </ul>

        <figcaption className="mt-5 flex items-center gap-3 rounded-xl bg-brand-50 px-4 py-3 text-sm text-slate-700">
          <Icon name="sparkle" className="h-4 w-4 shrink-0 text-brand-600" />
          <span>Next step: practise <b className="text-slate-900">Nature of roots</b>.</span>
        </figcaption>
      </div>
      <p className="mt-3 text-center text-xs text-slate-500">Example values, not real student data.</p>
    </figure>
  )
}

function AudienceCard({ icon, title, items, dark = false }) {
  return (
    <article className={`h-full rounded-2xl p-6 sm:p-8 ${dark ? 'bg-brand-700 text-white' : 'border border-slate-200 bg-white shadow-card'}`}>
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${dark ? 'bg-white/15 text-white' : 'bg-accent-50 text-accent-700'}`}><Icon name={icon} /></span>
        <h3 className={`font-display text-xl font-bold ${dark ? 'text-white' : 'text-slate-900'}`}>{title}</h3>
      </div>
      <ul className="mt-5 space-y-3">
        {items.map((t) => (
          <li key={t} className={`flex items-center gap-3 ${dark ? 'text-brand-50' : 'text-slate-700'}`}>
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${dark ? 'bg-accent-500 text-white' : 'bg-accent-100 text-accent-700'}`}><Icon name="check" className="h-3.5 w-3.5" /></span>
            {t}
          </li>
        ))}
      </ul>
    </article>
  )
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg">Skip to content</a>

      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className={`${container} flex h-16 items-center justify-between gap-4`}>
          <Link to="/" className="flex items-center gap-2.5 rounded-lg font-display text-lg font-bold text-slate-900">
            <Logo className="h-9 w-9" />ShikshaSetu AI
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex" aria-label="Page sections">
            <a href="#features" className="rounded hover:text-brand-700">Features</a>
            <a href="#how-it-works" className="rounded hover:text-brand-700">How it works</a>
            <a href="#audiences" className="rounded hover:text-brand-700">For schools</a>
            <a href="#trust" className="rounded hover:text-brand-700">Trust</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/login" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700">
              Sign in <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main id="content">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-linear-to-b from-brand-50/80 via-white to-white" aria-hidden="true" />
          <div className="bg-dots absolute inset-x-0 top-0 -z-10 h-[28rem] [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden="true" />
          <div className={`${container} grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-20`}>
            <div className="animate-fade-in">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-200 bg-accent-50 px-3 py-1 text-xs font-semibold text-accent-700">
                <Icon name="school" className="h-3.5 w-3.5" />For Classes 9–12
              </span>
              <h1 className="mt-5 font-display text-4xl font-bold leading-[1.1] tracking-tight text-slate-900 sm:text-5xl">
                Find learning gaps early.{' '}
                <span className="bg-linear-to-r from-brand-600 to-accent-600 bg-clip-text text-transparent">Help every student improve.</span>
              </h1>
              <p className="mt-5 max-w-lg text-lg text-slate-600">
                Short quizzes show where each student needs practice, and a tutor explains from your school’s own textbooks.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/login" className={linkPrimary}>Sign in <Icon name="arrow" className="h-4 w-4" /></Link>
                <a href="#how-it-works" className={linkSecondary}>See how it works</a>
              </div>
            </div>
            <GapRadarPreview />
          </div>
        </section>

        {/* Features */}
        <section id="features" className={`${section} border-t border-slate-100 bg-slate-50`}>
          <div className={container}>
            <SectionHeading eyebrow="Features" title="Built for real classrooms" />
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map(([icon, title, text, tone]) => (
                <article key={title} className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${tone}`}><Icon name={icon} /></span>
                  <h3 className="mt-4 font-display text-base font-bold text-slate-900">{title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className={section}>
          <div className={container}>
            <SectionHeading eyebrow="How it works" title="One simple loop" />
            <ol className="relative mt-10 grid gap-8 sm:grid-cols-2 md:grid-cols-4 md:gap-6">
              <span className="absolute left-[12.5%] right-[12.5%] top-6 hidden h-px bg-linear-to-r from-brand-200 via-accent-200 to-brand-200 md:block" aria-hidden="true" />
              {STEPS.map(([icon, title, text], i) => (
                <li key={title} className="relative text-center">
                  <span className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-brand-100 bg-white text-brand-600 shadow-card">
                    <Icon name={icon} />
                    <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[0.7rem] font-bold text-white ring-2 ring-white">{i + 1}</span>
                  </span>
                  <h3 className="mt-4 font-display text-base font-bold text-slate-900">{title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Audiences */}
        <section id="audiences" className={`${section} bg-slate-50`}>
          <div className={container}>
            <SectionHeading eyebrow="For schools" title="Made for students and teachers" />
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              <AudienceCard icon="school" title="For students" items={FOR_STUDENTS} />
              <AudienceCard icon="users" title="For teachers" items={FOR_TEACHERS} dark />
            </div>
          </div>
        </section>

        {/* Trust */}
        <section id="trust" className={section}>
          <div className={container}>
            <SectionHeading eyebrow="Trust" title="Responsible by design" />
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {TRUST.map(([icon, text]) => (
                <li key={text} className="flex h-full items-center gap-3 rounded-2xl border border-slate-200 p-4 text-sm font-medium text-slate-800">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-accent-700"><Icon name={icon} className="h-[18px] w-[18px]" /></span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* CTA band */}
        <section className="pb-16 lg:pb-20">
          <div className={container}>
            <div className="theme-light relative overflow-hidden rounded-2xl bg-linear-to-br from-brand-600 via-brand-700 to-brand-900 px-6 py-10 text-white sm:px-10">
              <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.12)_1px,transparent_1px)] bg-[length:18px_18px]" aria-hidden="true" />
              <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                <div>
                  <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">Try the demo</h2>
                  <p className="mt-2 text-brand-100">Demo student and teacher accounts with synthetic data.</p>
                </div>
                <Link to="/login" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-2.5 font-semibold text-brand-700 shadow-sm transition hover:bg-brand-50 focus-visible:outline-white">
                  Sign in <Icon name="arrow" className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className={`${container} flex flex-col items-start justify-between gap-3 py-6 text-sm text-slate-500 sm:flex-row sm:items-center`}>
          <span className="flex items-center gap-2 font-display font-bold text-slate-800"><Logo className="h-7 w-7" />ShikshaSetu AI</span>
          <p>Supports teachers. Never diagnoses.</p>
        </div>
      </footer>
    </div>
  )
}
