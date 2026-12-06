import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import Brand from '../components/Brand'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const FEATURES = [
  {
    title: 'Reads your background',
    text: 'Upload a CV and the facts are pulled out for you to check: education, projects, skills. You decide what gets used.',
  },
  {
    title: 'Ranks by what you share',
    text: 'Every founder is scored on college, past companies, sector, city and skills, and the reasons are shown next to the score.',
  },
  {
    title: 'Drafts only true emails',
    text: 'Each draft is built from facts in your profile and theirs. Edit it freely, then send a test to your own inbox.',
  },
  {
    title: 'Tracks what happens next',
    text: 'Drafted, sent, replied, meeting. One simple list shows who you contacted and where each conversation stands.',
  },
]

const SIGNALS = [
  ['Background similarity', 30, 'How close their company is to your projects and interests'],
  ['Same college', 20, 'You studied at the same institution'],
  ['Target sector', 15, 'Their company is in a sector you chose'],
  ['Shared past company', 10, 'You have both worked at the same place'],
  ['Skills relevance', 10, 'Your skills show up in what their company builds'],
  ['Same city', 10, 'You are in the same city'],
  ['Technical founder', 5, 'A CTO or engineering lead, when you target an engineering role'],
]

function AuthCard() {
  const { isAuthed, email, login, signup, guest } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(action) {
    setBusy(true)
    setError('')
    try {
      await action()
      navigate('/profile')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  function submit(e) {
    e.preventDefault()
    const fn = mode === 'login' ? login : signup
    run(() => fn(form.email.trim(), form.password))
  }

  if (isAuthed) {
    return (
      <div className="card p-6 text-center">
        <p className="text-sm text-muted">Signed in as</p>
        <p className="mt-1 font-medium">{email}</p>
        <Link to="/profile" className="btn btn-primary mt-5 w-full">
          Open your workspace
        </Link>
      </div>
    )
  }

  return (
    <div className="card p-6 shadow-[0_1px_0_rgba(28,27,24,0.04),0_12px_32px_-16px_rgba(28,27,24,0.18)]">
      <div className="mb-5 grid grid-cols-2 rounded-md border border-line bg-paper p-1 text-sm">
        {[
          ['login', 'Sign in'],
          ['signup', 'Create account'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setMode(key)
              setError('')
            }}
            className={`cursor-pointer rounded px-3 py-1.5 transition-colors ${
              mode === key ? 'bg-surface font-medium text-ink shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            className="input"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div>
          <label className="label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            className="input"
            placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </div>

        {error && (
          <p role="alert" className="rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">
            {error}
          </p>
        )}

        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <button className="btn btn-quiet w-full" disabled={busy} onClick={() => run(guest)}>
        Try it as a guest
      </button>
      <p className="mt-3 text-center text-xs text-muted">No sign-up needed. Your data stays under a temporary guest account.</p>
    </div>
  )
}

export default function Landing() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    fetch(`${API}/health`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setStats)
      .catch(() => setStats(null))
  }, [])

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Brand />
        <a href="#matching" className="text-sm text-muted transition-colors hover:text-ink">
          How matching works
        </a>
      </header>

           <section className="mx-auto grid max-w-6xl items-start gap-12 px-6 pb-4 pt-8 lg:grid-cols-[1fr_400px] lg:gap-16 lg:pt-14">
        <div>
          <p className="label">Cold email for startups in India</p>
          <h1 className="mt-3 text-balance text-4xl font-medium leading-[1.08] sm:text-5xl lg:text-[52px]">
            Write to founders who would actually want to hear from you.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            Add your background. Get a ranked list of Indian startup founders you genuinely have
            something in common with, and a short email that says only true things.
          </p>

          <div className="mt-9 max-w-xl">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">
              Example of a match
            </p>
            <div className="card p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-serif text-xl font-medium">Example Founder</p>
                  <p className="text-sm text-muted">Co-Founder and CTO · Example Labs</p>
                  <div className="mt-3 flex gap-2">
                    <span className="chip chip-accent">AI/ML</span>
                    <span className="chip">Bengaluru</span>
                  </div>
                </div>
                <p className="font-serif text-4xl font-medium leading-none tabular-nums">
                  78<span className="ml-0.5 text-sm font-normal text-muted">/100</span>
                </p>
              </div>
              <ul className="mt-4 space-y-1.5 text-sm">
                {[
                  'You both studied at the same college',
                  'Works in AI/ML, one of your target sectors',
                  'Based in Bengaluru, like you',
                ].map((r) => (
                  <li key={r} className="flex gap-2.5">
                    <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div>
          <AuthCard />
          {stats && (
            <p className="mt-5 text-center text-sm text-muted">
              {stats.companies} startups · {stats.people} founders · every record links to its source
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-6">
        <div className="mb-8 text-center">
          <p className="label">What it does</p>
          <h2 className="text-3xl font-medium">From your CV to a reviewed email</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="card p-5">
              <span className="font-serif text-sm text-accent">0{i + 1}</span>
              <h3 className="mt-3 text-xl font-medium">{f.title}</h3>
              <p className="mt-2 text-sm text-muted">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="matching" className="mx-auto mt-24 max-w-3xl scroll-mt-8 px-6">
        <div className="mb-8 text-center">
          <p className="label">Transparent by design</p>
          <h2 className="text-3xl font-medium">How the ranking works</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted">
            No black box. The score is a weighted sum of seven signals, and the reasons you see
            are the overlaps that were actually found.
          </p>
        </div>
        <div className="card divide-y divide-line">
          {SIGNALS.map(([name, weight, hint]) => (
            <div key={name} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[220px_1fr_auto]">
              <p className="text-sm font-medium">{name}</p>
              <p className="order-3 col-span-2 text-sm text-muted sm:order-none sm:col-span-1">{hint}</p>
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-20 rounded-full bg-paper">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${(weight / 30) * 100}%` }} />
                </div>
                <span className="w-9 text-right text-sm tabular-nums text-muted">{weight}%</span>
              </div>
            </div>
          ))}
        </div>
      </section>

            <footer className="mx-auto mt-24 max-w-6xl border-t border-line px-6 py-8">
        <div className="flex flex-col gap-2 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <Brand />
          <p>Founder details come from public sources. Where something is unknown, we say so instead of guessing.</p>
        </div>
      </footer>
    </div>
  )
}