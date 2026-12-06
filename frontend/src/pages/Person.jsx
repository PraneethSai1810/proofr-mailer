import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import StatusChip from '../components/StatusChip'

const UNKNOWN = ['unknown', 'not found', 'n/a', 'nan', 'none', '']

const known = (v) => v != null && !UNKNOWN.includes(String(v).trim().toLowerCase())

function safeUrl(u) {
  if (!known(u)) return null
  const s = /^https?:\/\//i.test(u) ? u : `https://${u}`
  try {
    const x = new URL(s)
    return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : null
  } catch {
    return null
  }
}

const hostOf = (u) => new URL(u).hostname.replace(/^www\./, '')

const initials = (name) =>
  (name || '')
    .replace(/^(dr|mr|ms|mrs)\.?\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

const splitList = (s) =>
  known(s)
    ? String(s)
        .split(/[;|]/)
        .map((x) => x.trim())
        .filter(Boolean)
    : []

function Fact({ label, children }) {
  return (
    <div className="grid gap-1 py-3.5 sm:grid-cols-[150px_1fr] sm:gap-6">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  )
}

const Missing = () => <span className="text-muted">Not found in public sources</span>

function SourceLink({ href, label }) {
  const url = safeUrl(href)
  if (!url) return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2 text-sm transition-colors hover:bg-paper"
    >
      <span>{label}</span>
      <span className="truncate text-xs text-muted">{hostOf(url)} ↗</span>
    </a>
  )
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-5" aria-hidden="true">
      <div className="h-8 w-64 rounded bg-surface" />
      <div className="h-4 w-80 rounded bg-surface" />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card h-72" />
        <div className="card h-72" />
      </div>
    </div>
  )
}

export default function Person() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let live = true
    setData(null)
    setDraft(null)
    setError(null)
    Promise.all([api.person(id), api.getEmail(id).catch(() => null)])
      .then(([d, e]) => {
        if (!live) return
        setData(d)
        setDraft(e)
      })
      .catch((e) => live && setError(e))
    return () => {
      live = false
    }
  }, [id])

  if (error) {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <h1 className="text-2xl font-medium">
          {error.status === 404 ? 'We could not find this founder' : 'Something went wrong'}
        </h1>
        <p className="mt-2 text-muted">{error.message}</p>
        <Link to="/matches" className="btn btn-primary mt-5">
          Back to matches
        </Link>
      </div>
    )
  }
  if (!data) return <Skeleton />

  const { person, company, cofounders, match } = data
  const college = splitList(person.founders_college)
  const previous = person.previous_companies || []
  const site = safeUrl(company?.website)
  const hasLocation = known(person.location)

  return (
    <div>
      <Link to="/matches" className="text-sm text-muted transition-colors hover:text-ink">
        ← Back to matches
      </Link>

      <header className="mt-5 flex flex-wrap items-start justify-between gap-6">
        <div className="flex items-center gap-5">
          <div
            aria-hidden="true"
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-accent-soft font-serif text-2xl text-accent"
          >
            {initials(person.founder_name)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-4xl font-medium">{person.founder_name}</h1>
              {draft && <StatusChip status={draft.status} />}
            </div>
            <p className="mt-1 text-muted">
              {[person.role, company?.company].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <Link to={`/people/${person.person_id}/email`} className="btn btn-primary">
          {draft ? 'Open email' : 'Write email'}
        </Link>
      </header>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-medium">Why you match</h2>
                <p className="mt-1 text-sm text-muted">Only overlaps we actually found.</p>
              </div>
              {match && (
                <p className="font-serif text-4xl font-medium leading-none tabular-nums">
                  {match.score}
                  <span className="ml-0.5 text-sm font-normal text-muted">/100</span>
                </p>
              )}
            </div>
            {match ? (
              <ul className="mt-5 space-y-2 text-sm">
                {match.reasons.map((r) => (
                  <li key={r} className="flex gap-2.5">
                    <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-5 text-sm text-muted">
                Add your background to see how you match with {person.founder_name.split(' ')[0]}.{' '}
                <Link to="/profile" className="text-accent underline underline-offset-2">
                  Go to your profile
                </Link>
              </p>
            )}
          </section>

          <section className="card p-6">
            <h2 className="text-xl font-medium">Background</h2>
            <dl className="mt-3 divide-y divide-line">
              <Fact label="Studied at">
                {college.length ? (
                  <ul className="space-y-1">
                    {college.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                ) : (
                  <Missing />
                )}
              </Fact>
              <Fact label="Previously at">
                {previous.length ? (
                  <div className="flex flex-wrap gap-2">
                    {previous.map((p) => (
                      <span key={p} className="chip">
                        {p}
                      </span>
                    ))}
                  </div>
                ) : (
                  <Missing />
                )}
              </Fact>
              <Fact label="Based in">{hasLocation ? person.location : <Missing />}</Fact>
              <Fact label="Role">{known(person.role) ? person.role : <Missing />}</Fact>
            </dl>
          </section>
        </div>

        <aside className="space-y-6 self-start">
          <section className="card p-6">
            <h2 className="text-xl font-medium">{company?.company}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {known(company?.sector) && <span className="chip chip-accent">{company.sector}</span>}
              {known(company?.hq_city) && <span className="chip">{company.hq_city}</span>}
            </div>
            <p className="mt-4 text-sm text-muted">
              {known(company?.one_line_description)
                ? company.one_line_description
                : 'No description available.'}
            </p>
            {site && (
              <a
                href={site}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-block text-sm text-accent underline underline-offset-2"
              >
                {hostOf(site)} ↗
              </a>
            )}
          </section>

          {cofounders.length > 0 && (
            <section className="card p-6">
              <h2 className="text-xl font-medium">Also at {company?.company}</h2>
              <ul className="mt-3 divide-y divide-line">
                {cofounders.map((c) => (
                  <li key={c.person_id}>
                    <Link
                      to={`/people/${c.person_id}`}
                      className="flex items-center justify-between gap-3 py-3 text-sm transition-colors hover:text-accent"
                    >
                      <span className="font-medium">{c.founder_name}</span>
                      <span className="truncate text-xs text-muted">{c.role}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card p-6">
            <h2 className="text-xl font-medium">Sources</h2>
            <p className="mt-1 text-sm text-muted">Where these details come from.</p>
            <div className="mt-4 space-y-2">
              <SourceLink href={person.source_url} label="Founder details" />
              <SourceLink href={company?.company_source_url} label="Company details" />
              {!safeUrl(person.source_url) && !safeUrl(company?.company_source_url) && (
                <p className="text-sm text-muted">No source links recorded.</p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}