import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import StatusChip, { STATUS_OPTIONS } from '../components/StatusChip'

const label = (s) => STATUS_OPTIONS.find((o) => o.value === s)?.label || s

function toDate(s) {
  if (!s) return null
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

function ago(s) {
  const d = toDate(s)
  if (!d) return ''
  const sec = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000))
  if (sec < 60) return 'just now'
  const min = Math.round(sec / 60)
  if (min < 60) return `${min} min ago`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr} hr ago`
  const day = Math.round(hr / 24)
  return `${day} day${day === 1 ? '' : 's'} ago`
}

const when = (s) =>
  toDate(s)?.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) || ''

function dedupe(history = []) {
  const out = []
  for (const h of history) {
    if (!out.length || out[out.length - 1].status !== h.status) out.push(h)
  }
  return out
}

function Row({ item, onChange }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState(item.note || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const noteChanged = note.trim() !== (item.note || '')
  const history = dedupe(item.history)

  async function patch(status, text) {
    setBusy(true)
    setErr('')
    try {
      const d = await api.setStatus(item.person_id, status, text.trim())
      onChange(item.person_id, d)
      setNote(d.note || '')
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-medium">
            <Link to={`/people/${item.person_id}`} className="hover:underline">
              {item.name || 'Unknown founder'}
            </Link>
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {[item.role, item.company].filter(Boolean).join(' · ')}
          </p>
          <p className="mt-3 truncate text-sm" title={item.subject}>
            “{item.subject}”
          </p>
          <p className="mt-1 text-xs text-muted">
            Updated {ago(item.updated_at)}
            {item.delivery === 'simulated' && ' · test send (simulated)'}
            {item.delivery === 'smtp' && ' · test sent to your inbox'}
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <label className="sr-only" htmlFor={`status-${item.person_id}`}>
            Status for {item.name}
          </label>
          <select
            id={`status-${item.person_id}`}
            className="input !w-auto cursor-pointer !py-1.5"
            value={item.status}
            disabled={busy}
            onChange={(e) => patch(e.target.value, note)}
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <Link to={`/people/${item.person_id}/email`} className="btn btn-quiet !py-1.5">
              Open email
            </Link>
            <button
              type="button"
              className="btn btn-quiet !py-1.5"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? 'Hide details' : 'Notes and history'}
            </button>
          </div>
        </div>
      </div>

      {err && (
        <p role="alert" className="mt-4 rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">
          {err}
        </p>
      )}

      {open && (
        <div className="mt-5 grid gap-6 border-t border-line pt-5 md:grid-cols-2">
          <div>
            <label className="label" htmlFor={`note-${item.person_id}`}>
              Your notes
            </label>
            <textarea
              id={`note-${item.person_id}`}
              rows={4}
              maxLength={1000}
              className="input resize-y"
              placeholder="What was said, when to follow up…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary mt-3 !py-1.5"
              disabled={!noteChanged || busy}
              onClick={() => patch(item.status, note)}
            >
              {busy ? 'Saving…' : 'Save note'}
            </button>
          </div>

          <div>
            <span className="label">History</span>
            <ol className="space-y-3 border-l border-line pl-4">
              {history.map((h, i) => (
                <li key={`${h.status}-${i}`} className="relative text-sm">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-accent"
                  />
                  <span className="font-medium">{label(h.status)}</span>
                  <span className="ml-2 text-xs text-muted">{when(h.at)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </article>
  )
}

export default function Outreach() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    let live = true
    api
      .outreach()
      .then((r) => live && setItems(r.items))
      .catch((e) => live && setError(e))
    return () => {
      live = false
    }
  }, [])

  const counts = useMemo(() => {
    const c = {}
    for (const i of items || []) c[i.status] = (c[i.status] || 0) + 1
    return c
  }, [items])

  const visible = useMemo(
    () => (items || []).filter((i) => filter === 'all' || i.status === filter),
    [items, filter],
  )

  function merge(personId, d) {
    setItems((list) =>
      list.map((i) =>
        i.person_id === personId
          ? { ...i, status: d.status, note: d.note, updated_at: d.updated_at, history: d.history }
          : i,
      ),
    )
  }

  const total = items?.length || 0
  const contacted = total - (counts.drafted || 0)
  const responded = (counts.replied || 0) + (counts.meeting || 0)

  return (
    <div>
      <div className="mb-8">
        <p className="label">Step 4</p>
        <h1 className="text-4xl font-medium">Outreach</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Everyone you have written to and where each conversation stands. Update the status as
          things move on.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-bad-soft px-4 py-3 text-sm text-bad">
          {error.message}
        </p>
      )}

      {!items && !error && <p className="text-muted">Loading…</p>}

      {items && total === 0 && (
        <div className="card mx-auto max-w-lg p-8 text-center">
          <h2 className="text-2xl font-medium">No outreach yet</h2>
          <p className="mt-2 text-muted">
            Pick a founder from your matches and write your first email. It will show up here.
          </p>
          <Link to="/matches" className="btn btn-primary mt-5">
            See your matches
          </Link>
        </div>
      )}

      {items && total > 0 && (
        <>
          <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {STATUS_OPTIONS.map((o) => {
              const on = filter === o.value
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(on ? 'all' : o.value)}
                  className={`card cursor-pointer p-4 text-left transition-colors hover:bg-paper ${
                    on ? '!border-accent !bg-accent-soft' : ''
                  }`}
                >
                  <p className="font-serif text-3xl font-medium leading-none tabular-nums">
                    {counts[o.value] || 0}
                  </p>
                  <p className="mt-2 text-xs font-medium uppercase tracking-wide text-muted">{o.label}</p>
                </button>
              )
            })}
          </div>

          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
            <p>
              {contacted > 0
                ? `${responded} of ${contacted} contacted ${contacted === 1 ? 'has' : 'have'} responded.`
                : 'Nothing sent yet.'}
            </p>
            {filter !== 'all' && (
              <button
                type="button"
                className="cursor-pointer underline underline-offset-2 hover:text-ink"
                onClick={() => setFilter('all')}
              >
                Show all {total}
              </button>
            )}
          </div>

          {visible.length === 0 ? (
            <p className="py-12 text-center text-muted">
              Nothing with the status “{label(filter)}” yet.
            </p>
          ) : (
            <div className="space-y-4">
              {visible.map((i) => (
                <Row key={i.person_id} item={i} onChange={merge} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}