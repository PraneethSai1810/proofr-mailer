import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import StatusChip from '../components/StatusChip'

const SOURCE = {
  groq: 'Written by AI from the facts below',
  template: 'Template draft (the AI writer was unavailable)',
  edited: 'Edited by you',
}

const wordCount = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0)

function sharedFacts(shared = {}) {
  const out = []
  if (shared.college) out.push(['College', shared.college])
  if (shared.company) out.push(['Past company', shared.company])
  if (shared.sector) out.push(['Sector', shared.sector])
  if (shared.city) out.push(['City', shared.city])
  if (shared.skills?.length) out.push(['Skills', shared.skills.join(', ')])
  return out
}

export default function Email() {
  const { id } = useParams()
  const { email: authEmail } = useAuth()

  const [info, setInfo] = useState(null)
  const [doc, setDoc] = useState(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [phase, setPhase] = useState('loading')
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState('')
  const [confirmRegen, setConfirmRegen] = useState(false)
  const [notice, setNotice] = useState(null)
  const [copied, setCopied] = useState(false)
  const [testTo, setTestTo] = useState(authEmail && authEmail.includes('@') ? authEmail : '')

  const apply = useCallback((d) => {
    setDoc(d)
    setSubject(d.subject)
    setBody(d.body)
  }, [])

  useEffect(() => {
    let live = true
    setPhase('loading')
    setError(null)
    setDoc(null)
    setNotice(null)
    setConfirmRegen(false)

    api
      .person(id)
      .then(async (p) => {
        if (!live) return
        setInfo(p)
        setPhase('drafting')
        let d
        try {
          d = await api.getEmail(id)
        } catch (e) {
          if (e.status !== 404) throw e
          d = await api.draftEmail(id)
        }
        if (!live) return
        apply(d)
        setPhase('ready')
      })
      .catch((e) => {
        if (!live) return
        setError(e)
        setPhase('error')
      })

    return () => {
      live = false
    }
  }, [id, attempt, apply])

  const dirty = Boolean(doc) && (subject.trim() !== doc.subject || body.trim() !== doc.body)
  const words = wordCount(body)

  async function save() {
    setBusy('save')
    setNotice(null)
    try {
      apply(await api.saveEmail(id, subject.trim(), body.trim()))
      setNotice({ type: 'ok', text: 'Saved.' })
    } catch (e) {
      setNotice({ type: 'err', text: e.message })
    } finally {
      setBusy('')
    }
  }

  async function regenerate() {
    setBusy('regen')
    setNotice(null)
    setConfirmRegen(false)
    try {
      apply(await api.draftEmail(id, true))
      setNotice({ type: 'ok', text: 'New draft written.' })
    } catch (e) {
      setNotice({ type: 'err', text: e.message })
    } finally {
      setBusy('')
    }
  }

  async function sendTest(e) {
    e.preventDefault()
    setBusy('send')
    setNotice(null)
    try {
      if (dirty) apply(await api.saveEmail(id, subject.trim(), body.trim()))
      const d = await api.sendTest(id, testTo.trim())
      apply(d)
      setNotice({
        type: 'ok',
        text:
          d.delivery === 'smtp'
            ? `Test email sent to ${d.test_to}. Check your inbox, and spam too.`
            : 'Simulated send: no mail server is set up, so nothing was delivered. It is still marked as sent in your tracker.',
      })
    } catch (err) {
      setNotice({ type: 'err', text: err.message })
    } finally {
      setBusy('')
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setNotice({ type: 'err', text: 'Could not copy. Select the text and copy it by hand.' })
    }
  }

  if (phase === 'error') {
    const needsProfile = error?.status === 400
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <h1 className="text-2xl font-medium">
          {needsProfile ? 'Add your background first' : 'We could not prepare this email'}
        </h1>
        <p className="mt-2 text-muted">{error?.message}</p>
        <div className="mt-5 flex justify-center gap-3">
          {needsProfile ? (
            <Link to="/profile" className="btn btn-primary">
              Go to your profile
            </Link>
          ) : (
            <button className="btn btn-primary" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          )}
          <Link to="/matches" className="btn btn-quiet">
            Back to matches
          </Link>
        </div>
      </div>
    )
  }

  const person = info?.person
  const company = info?.company
  const first = person?.founder_name?.split(' ')[0] || 'them'
  const facts = sharedFacts(info?.match?.shared)

  return (
    <div>
      <Link to={person ? `/people/${person.person_id}` : '/matches'} className="text-sm text-muted transition-colors hover:text-ink">
        ← Back to {person ? person.founder_name : 'matches'}
      </Link>

      <header className="mb-8 mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label">Step 3</p>
          <h1 className="text-4xl font-medium">{person ? `Email to ${person.founder_name}` : 'Email'}</h1>
          {person && (
            <p className="mt-1 text-muted">{[person.role, company?.company].filter(Boolean).join(' · ')}</p>
          )}
        </div>
        {doc && <StatusChip status={doc.status} />}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* composer */}
        <section className="card p-6">
          {phase !== 'ready' ? (
            <div className="animate-pulse space-y-4" aria-live="polite">
              <p className="text-sm text-muted">
                {phase === 'drafting'
                  ? `Writing a draft from the facts you and ${first} share…`
                  : 'Loading…'}
              </p>
              <div className="h-10 rounded bg-paper" />
              <div className="h-64 rounded bg-paper" />
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted">
                  {SOURCE[doc.source] || 'Draft'}
                  {dirty ? ' · unsaved changes' : ''}
                </p>
                <div className="flex gap-2">
                  <button type="button" className="btn btn-quiet !py-1.5" onClick={copy}>
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  {confirmRegen ? (
                    <>
                      <button type="button" className="btn btn-danger !py-1.5" onClick={regenerate}>
                        Replace my edits
                      </button>
                      <button type="button" className="btn btn-quiet !py-1.5" onClick={() => setConfirmRegen(false)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-quiet !py-1.5"
                      disabled={busy !== ''}
                      onClick={() => (dirty || doc.source === 'edited' ? setConfirmRegen(true) : regenerate())}
                    >
                      {busy === 'regen' ? 'Writing…' : 'Write a new draft'}
                    </button>
                  )}
                </div>
              </div>

              <label className="label" htmlFor="subject">
                Subject
              </label>
              <input
                id="subject"
                className="input"
                maxLength={200}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />

              <label className="label mt-5" htmlFor="body">
                Message
              </label>
              <textarea
                id="body"
                rows={15}
                maxLength={5000}
                className="input resize-y leading-relaxed"
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className={`chip ${words > 180 ? 'chip-warn' : ''}`}>
                  {words} words{words > 180 ? ' · shorter gets more replies' : ' · 90 to 130 reads best'}
                </span>
                <button
                  type="button"
                  className={`btn ${dirty ? 'btn-primary' : 'btn-quiet'}`}
                  disabled={!dirty || busy !== '' || !subject.trim() || !body.trim()}
                  onClick={save}
                >
                  {busy === 'save' ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </>
          )}
        </section>

        {/* side column */}
        <aside className="space-y-6 self-start">
          {notice && (
            <p
              role={notice.type === 'err' ? 'alert' : 'status'}
              className={`rounded-md px-4 py-3 text-sm ${
                notice.type === 'err' ? 'bg-bad-soft text-bad' : 'bg-accent-soft text-accent'
              }`}
            >
              {notice.text}
            </p>
          )}

          <section className="card p-6">
            <h2 className="text-xl font-medium">What this email is built from</h2>
            {facts.length ? (
              <>
                <p className="mt-1 text-sm text-muted">Real overlaps between you and {first}.</p>
                <dl className="mt-4 space-y-3 text-sm">
                  {facts.map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{k}</dt>
                      <dd className="mt-0.5">{v}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">
                No direct overlaps were found, so the email stays general and does not claim a
                connection that is not there.
              </p>
            )}
            <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
              Read it once before sending. Only keep what is true about you.
            </p>
          </section>

          <section className="card p-6">
            <h2 className="text-xl font-medium">Send a test</h2>
            <p className="mt-1 text-sm text-muted">
              Test sends go only to the address you enter, never to {first}.
            </p>
            <form onSubmit={sendTest} className="mt-4 space-y-3">
              <div>
                <label className="label" htmlFor="test-to">
                  Your email
                </label>
                <input
                  id="test-to"
                  type="email"
                  required
                  className="input"
                  placeholder="you@example.com"
                  value={testTo}
                  onChange={(e) => setTestTo(e.target.value)}
                />
              </div>
              <button className="btn btn-primary w-full" disabled={phase !== 'ready' || busy !== ''}>
                {busy === 'send' ? 'Sending…' : doc?.status === 'drafted' ? 'Send test' : 'Send test again'}
              </button>
            </form>
            {doc && doc.status !== 'drafted' && (
              <p className="mt-4 border-t border-line pt-3 text-sm">
                <Link to="/outreach" className="text-accent underline underline-offset-2">
                  Update what happened next in Outreach
                </Link>
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}