import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import StatusChip from '../components/StatusChip'

function ScoreBlock({ score }) {
  return (
    <div className="w-28">
      <p className="text-right font-serif text-4xl font-medium leading-none tabular-nums">
        {score}
        <span className="ml-0.5 text-sm font-normal text-muted">/100</span>
      </p>
      <div className="mt-2 h-1.5 rounded-full bg-paper">
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(score, 100)}%` }} />
      </div>
    </div>
  )
}

function MatchCard({ m, rank, status }) {
  return (
    <article className="card grid gap-x-6 gap-y-4 p-5 sm:grid-cols-[44px_1fr_auto]">
      <p className="hidden font-serif text-3xl leading-none text-muted/50 tabular-nums sm:block">
        {String(rank).padStart(2, '0')}
      </p>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-xl font-medium">
            <Link to={`/people/${m.person_id}`} className="hover:underline">
              {m.name}
            </Link>
          </h2>
          {status && <StatusChip status={status} />}
        </div>
        <p className="mt-0.5 text-sm text-muted">
          {[m.role, m.company].filter(Boolean).join(' · ')}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {m.sector && <span className="chip chip-accent">{m.sector}</span>}
          {m.city && m.city !== 'unknown' && <span className="chip">{m.city}</span>}
        </div>

        <ul className="mt-4 space-y-1.5 text-sm">
          {m.reasons.map((r) => (
            <li key={r} className="flex gap-2.5">
              <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-end justify-between gap-4 sm:flex-col sm:items-end">
        <ScoreBlock score={m.score} />
        <div className="flex gap-2">
          <Link to={`/people/${m.person_id}`} className="btn btn-quiet !py-1.5">
            View
          </Link>
          <Link to={`/people/${m.person_id}/email`} className="btn btn-primary !py-1.5">
            {status ? 'Open email' : 'Write email'}
          </Link>
        </div>
      </div>
    </article>
  )
}

function Skeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card animate-pulse p-5">
          <div className="h-5 w-48 rounded bg-paper" />
          <div className="mt-3 h-3.5 w-72 rounded bg-paper" />
          <div className="mt-5 h-3.5 w-full max-w-md rounded bg-paper" />
          <div className="mt-2 h-3.5 w-full max-w-sm rounded bg-paper" />
        </div>
      ))}
    </div>
  )
}

export default function Matches() {
  const [matches, setMatches] = useState(null)
  const [statuses, setStatuses] = useState({})
  const [error, setError] = useState(null)
  const [sector, setSector] = useState('All')
  const [query, setQuery] = useState('')

  useEffect(() => {
    let live = true
    Promise.all([api.matches(30), api.outreach().catch(() => null)])
      .then(([m, o]) => {
        if (!live) return
        setMatches(m.matches)
        if (o) setStatuses(Object.fromEntries(o.items.map((i) => [i.person_id, i.status])))
      })
      .catch((e) => live && setError(e))
    return () => {
      live = false
    }
  }, [])

  const sectors = useMemo(() => {
    const counts = {}
    for (const m of matches || []) if (m.sector) counts[m.sector] = (counts[m.sector] || 0) + 1
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
  }, [matches])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (matches || []).filter(
      (m) =>
        (sector === 'All' || m.sector === sector) &&
        (!q || `${m.name} ${m.company} ${m.role || ''}`.toLowerCase().includes(q)),
    )
  }, [matches, sector, query])

  const needsProfile = error && error.status === 400

  return (
    <div>
      <div className="mb-8">
        <p className="label">Step 2</p>
        <h1 className="text-4xl font-medium">Your matches</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Founders ranked by what you have in common. Each reason below is an overlap we actually
          found, and scores are relative to the startups in this database.
        </p>
      </div>

      {!matches && !error && (
        <>
          <p className="mb-4 text-sm text-muted">Ranking founders for you. The first run can take a minute.</p>
          <Skeleton />
        </>
      )}

      {needsProfile && (
        <div className="card mx-auto max-w-lg p-8 text-center">
          <h2 className="text-2xl font-medium">Add your background first</h2>
          <p className="mt-2 text-muted">
            Matching needs your skills, projects and the sectors you want. It takes about two minutes.
          </p>
          <Link to="/profile" className="btn btn-primary mt-5">
            Go to your profile
          </Link>
        </div>
      )}

      {error && !needsProfile && (
        <p role="alert" className="rounded-md bg-bad-soft px-4 py-3 text-sm text-bad">
          {error.message}
        </p>
      )}

      {matches && (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {[['All', matches.length], ...sectors].map(([name, count]) => {
                const on = sector === name
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSector(name)}
                    className={`chip cursor-pointer px-3.5 py-1.5 text-sm transition-colors ${
                      on ? 'chip-accent !border-accent' : 'hover:bg-surface'
                    }`}
                  >
                    {name} <span className="ml-1.5 tabular-nums opacity-60">{count}</span>
                  </button>
                )
              })}
            </div>
            <input
              className="input !w-full sm:!w-64"
              type="search"
              placeholder="Search name or company"
              aria-label="Search matches"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {visible.length === 0 ? (
            <p className="py-12 text-center text-muted">No founders match this filter.</p>
          ) : (
            <div className="space-y-4">
              {visible.map((m) => (
                <MatchCard
                  key={m.person_id}
                  m={m}
                  rank={matches.indexOf(m) + 1}
                  status={statuses[m.person_id]}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}