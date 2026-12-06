import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import TagInput from '../components/TagInput'

const SECTORS = ['AI/ML', 'SaaS', 'FinTech', 'HealthTech', 'EdTech']
const SOURCE_LABEL = {
  groq: 'Read from your CV by AI',
  keywords: 'Basic CV read (limited)',
  manual: 'Edited by you',
}
const MAX_FILE = 5 * 1024 * 1024
const ALLOWED = ['.pdf', '.docx', '.txt']

const arr = (v) => (Array.isArray(v) ? v : [])

function normalize(p = {}) {
  return {
    name: p.name || '',
    city: p.city || '',
    about: p.about || '',
    education: arr(p.education).map((e) => ({
      institution: e.institution || '',
      degree: e.degree || '',
      field: e.field || '',
      year: e.year || '',
    })),
    experience: arr(p.experience).map((e) => ({ company: e.company || '', role: e.role || '' })),
    projects: arr(p.projects).map((x) => ({
      name: x.name || '',
      description: x.description || '',
      tech: arr(x.tech),
    })),
    skills: arr(p.skills),
    interests: arr(p.interests),
    target_sectors: arr(p.target_sectors),
    target_roles: arr(p.target_roles),
  }
}

const EMPTY = normalize()

function toPayload(f) {
  const t = (s) => (s || '').trim()
  return {
    name: t(f.name),
    city: t(f.city),
    about: t(f.about),
    education: f.education
      .filter((e) => t(e.institution))
      .map((e) => ({ institution: t(e.institution), degree: t(e.degree), field: t(e.field), year: t(e.year) })),
    experience: f.experience
      .filter((e) => t(e.company))
      .map((e) => ({ company: t(e.company), role: t(e.role) })),
    projects: f.projects
      .filter((p) => t(p.name))
      .map((p) => ({ name: t(p.name), description: t(p.description), tech: p.tech })),
    skills: f.skills,
    interests: f.interests,
    target_sectors: f.target_sectors,
    target_roles: f.target_roles,
  }
}

function Section({ title, hint, action, children }) {
  return (
    <section className="card p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium">{title}</h2>
          {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Field({ label, htmlFor, className = '', children }) {
  return (
    <div className={className}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  )
}

function RowCard({ onRemove, children }) {
  return (
    <div className="relative rounded-md border border-line bg-paper/60 p-4">
      <button
        type="button"
        onClick={onRemove}
        className="absolute right-3 top-3 cursor-pointer text-xs text-muted transition-colors hover:text-bad"
      >
        Remove
      </button>
      {children}
    </div>
  )
}

export default function Profile() {
  const [form, setForm] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [hasSaved, setHasSaved] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [source, setSource] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState(null)
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef(null)

  useEffect(() => {
    let live = true
    api
      .getProfile()
      .then((res) => {
        if (!live || !res.profile) return
        setForm(normalize(res.profile))
        setSource(res.source)
        setHasSaved(true)
      })
      .catch((e) => live && setNotice({ type: 'err', text: e.message }))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [])

  const update = (patch) => {
    setForm((f) => ({ ...f, ...patch }))
    setDirty(true)
    setNotice(null)
  }
  const setRow = (key, i, patch) =>
    update({ [key]: form[key].map((r, idx) => (idx === i ? { ...r, ...patch } : r)) })
  const addRow = (key, row) => update({ [key]: [...form[key], row] })
  const removeRow = (key, i) => update({ [key]: form[key].filter((_, idx) => idx !== i) })

  const checks = useMemo(
    () => [
      ['Name and city', Boolean(form.name.trim() && form.city.trim())],
      ['Education', form.education.some((e) => e.institution.trim())],
      [
        'Projects or experience',
        form.projects.some((p) => p.name.trim()) || form.experience.some((e) => e.company.trim()),
      ],
      ['At least 3 skills', form.skills.length >= 3],
      ['Target sectors', form.target_sectors.length > 0],
    ],
    [form],
  )
  const done = checks.filter(([, ok]) => ok).length
  const hasContent = form.skills.length + form.projects.length + form.experience.length > 0
  const canMatch = hasSaved && !dirty && hasContent

   async function handleFile(file) {
    if (!file) return
    const name = file.name.toLowerCase()
    if (!ALLOWED.some((ext) => name.endsWith(ext))) {
      setNotice({ type: 'err', text: 'Please upload a PDF, Word (.docx) or text (.txt) file.' })
      return
    }
    if (file.size > MAX_FILE) {
      setNotice({ type: 'err', text: 'The file must be under 5 MB.' })
      return
    }
    setUploading(true)
    setNotice(null)
    try {
      const res = await api.uploadCv(file)
      const fresh = normalize(res.profile)
      const keep = form.target_sectors.length || form.target_roles.length || form.interests.length
      setForm({
        ...fresh,
        target_sectors: form.target_sectors.length ? form.target_sectors : fresh.target_sectors,
        target_roles: form.target_roles.length ? form.target_roles : fresh.target_roles,
        interests: form.interests.length ? form.interests : fresh.interests,
      })
      setSource(res.source)
      setHasSaved(true)
      setDirty(Boolean(keep))
      setNotice({
        type: 'ok',
        text:
          res.source === 'groq'
            ? 'CV read. Check each section below, edit anything that is off, then save.'
            : 'The AI reader was unavailable, so only the basics were picked up. Please fill in the rest.',
      })
    } catch (e) {
      setNotice({ type: 'err', text: e.message })
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function save() {
    setSaving(true)
    setNotice(null)
    try {
      const res = await api.saveProfile(toPayload(form))
      setForm(normalize(res.profile))
      setSource('manual')
      setHasSaved(true)
      setDirty(false)
      setNotice({ type: 'ok', text: 'Profile saved.' })
    } catch (e) {
      setNotice({ type: 'err', text: e.message })
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="text-muted">Loading your profile…</p>

  const sectorOptions = [...new Set([...SECTORS, ...form.target_sectors])]

  return (
    <div>
      <div className="mb-8">
        <p className="label">Step 1</p>
        <h1 className="text-4xl font-medium">Your profile</h1>
        <p className="mt-2 max-w-2xl text-muted">
          This is everything the matching and the emails are built from. Add only what is true, and
          check what the reader extracted from your CV.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        {/* left column */}
        <aside className="space-y-4 self-start lg:sticky lg:top-24">
                    <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              handleFile(e.dataTransfer.files?.[0])
            }}
            className={`card border-dashed p-6 text-center transition-colors ${
              dragging ? 'border-accent bg-accent-soft' : ''
            }`}
          >
            <h2 className="text-lg font-medium">
              {hasSaved ? 'Replace your CV / resume' : 'Start with your CV / resume'}
            </h2>
            <p className="mt-1 text-sm text-muted">
              PDF, Word (.docx) or text, up to 5 MB. We read it and fill in the form for you.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              className="sr-only"
              id="cv-file"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <button
              type="button"
              className="btn btn-primary mt-4 w-full"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? 'Reading your CV…' : 'Choose file'}
            </button>
            <p className="mt-3 text-xs text-muted">or drop a file here. No CV? Fill the form by hand.</p>
          </div>

          <div className="card p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-medium">Profile strength</h2>
              <span className="text-sm tabular-nums text-muted">
                {done}/{checks.length}
              </span>
            </div>
            <div className="mt-3 h-1.5 rounded-full bg-paper">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${(done / checks.length) * 100}%` }}
              />
            </div>
            <ul className="mt-4 space-y-2.5 text-sm">
              {checks.map(([label, ok]) => (
                <li key={label} className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 items-center justify-center rounded-full border text-[10px] ${
                      ok ? 'border-accent bg-accent text-surface' : 'border-line text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <span className={ok ? 'text-ink' : 'text-muted'}>{label}</span>
                </li>
              ))}
            </ul>
            {source && <p className="mt-4 border-t border-line pt-3 text-xs text-muted">{SOURCE_LABEL[source]}</p>}
          </div>
        </aside>

        {/* right column */}
        <div className="space-y-5">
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

          <Section title="Basics">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="name">
                <input
                  id="name"
                  className="input"
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </Field>
              <Field label="City" htmlFor="city">
                <input
                  id="city"
                  className="input"
                  maxLength={100}
                  placeholder="Hyderabad"
                  value={form.city}
                  onChange={(e) => update({ city: e.target.value })}
                />
              </Field>
              <Field label="About you (one or two sentences)" htmlFor="about" className="sm:col-span-2">
                <textarea
                  id="about"
                  rows={3}
                  maxLength={1000}
                  className="input resize-y"
                  value={form.about}
                  onChange={(e) => update({ about: e.target.value })}
                />
              </Field>
            </div>
          </Section>

          <Section
            title="Education"
            action={
              form.education.length < 10 && (
                <button
                  type="button"
                  className="btn btn-quiet !py-1.5"
                  onClick={() => addRow('education', { institution: '', degree: '', field: '', year: '' })}
                >
                  Add education
                </button>
              )
            }
          >
            {form.education.length === 0 && <p className="text-sm text-muted">Nothing added yet.</p>}
            <div className="space-y-3">
              {form.education.map((e, i) => (
                <RowCard key={i} onRemove={() => removeRow('education', i)}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Institution" htmlFor={`edu-inst-${i}`} className="sm:col-span-2 sm:pr-16">
                      <input
                        id={`edu-inst-${i}`}
                        className="input"
                        maxLength={200}
                        value={e.institution}
                        onChange={(ev) => setRow('education', i, { institution: ev.target.value })}
                      />
                    </Field>
                    <Field label="Degree" htmlFor={`edu-deg-${i}`}>
                      <input
                        id={`edu-deg-${i}`}
                        className="input"
                        maxLength={200}
                        value={e.degree}
                        onChange={(ev) => setRow('education', i, { degree: ev.target.value })}
                      />
                    </Field>
                    <Field label="Field" htmlFor={`edu-field-${i}`}>
                      <input
                        id={`edu-field-${i}`}
                        className="input"
                        maxLength={200}
                        value={e.field}
                        onChange={(ev) => setRow('education', i, { field: ev.target.value })}
                      />
                    </Field>
                    <Field label="Years" htmlFor={`edu-year-${i}`}>
                      <input
                        id={`edu-year-${i}`}
                        className="input"
                        maxLength={20}
                        placeholder="2023 – 2027"
                        value={e.year}
                        onChange={(ev) => setRow('education', i, { year: ev.target.value })}
                      />
                    </Field>
                  </div>
                </RowCard>
              ))}
            </div>
          </Section>

          <Section
            title="Work experience"
            hint="Jobs and internships only. Put personal and college projects below."
            action={
              form.experience.length < 15 && (
                <button
                  type="button"
                  className="btn btn-quiet !py-1.5"
                  onClick={() => addRow('experience', { company: '', role: '' })}
                >
                  Add experience
                </button>
              )
            }
          >
            {form.experience.length === 0 && <p className="text-sm text-muted">None yet. That is fine.</p>}
            <div className="space-y-3">
              {form.experience.map((e, i) => (
                <RowCard key={i} onRemove={() => removeRow('experience', i)}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Company" htmlFor={`exp-co-${i}`}>
                      <input
                        id={`exp-co-${i}`}
                        className="input"
                        maxLength={200}
                        value={e.company}
                        onChange={(ev) => setRow('experience', i, { company: ev.target.value })}
                      />
                    </Field>
                    <Field label="Role" htmlFor={`exp-role-${i}`} className="sm:pr-16">
                      <input
                        id={`exp-role-${i}`}
                        className="input"
                        maxLength={200}
                        value={e.role}
                        onChange={(ev) => setRow('experience', i, { role: ev.target.value })}
                      />
                    </Field>
                  </div>
                </RowCard>
              ))}
            </div>
          </Section>

          <Section
            title="Projects"
            action={
              form.projects.length < 10 && (
                <button
                  type="button"
                  className="btn btn-quiet !py-1.5"
                  onClick={() => addRow('projects', { name: '', description: '', tech: [] })}
                >
                  Add project
                </button>
              )
            }
          >
            {form.projects.length === 0 && <p className="text-sm text-muted">Nothing added yet.</p>}
            <div className="space-y-3">
              {form.projects.map((p, i) => (
                <RowCard key={i} onRemove={() => removeRow('projects', i)}>
                  <div className="space-y-4">
                    <Field label="Project name" htmlFor={`proj-name-${i}`} className="sm:pr-16">
                      <input
                        id={`proj-name-${i}`}
                        className="input"
                        maxLength={200}
                        value={p.name}
                        onChange={(ev) => setRow('projects', i, { name: ev.target.value })}
                      />
                    </Field>
                    <Field label="What it does" htmlFor={`proj-desc-${i}`}>
                      <textarea
                        id={`proj-desc-${i}`}
                        rows={2}
                        maxLength={400}
                        className="input resize-y"
                        value={p.description}
                        onChange={(ev) => setRow('projects', i, { description: ev.target.value })}
                      />
                    </Field>
                    <Field label="Tech used" htmlFor={`proj-tech-${i}`}>
                      <TagInput
                        id={`proj-tech-${i}`}
                        max={15}
                        placeholder="Type and press Enter"
                        value={p.tech}
                        onChange={(tech) => setRow('projects', i, { tech })}
                      />
                    </Field>
                  </div>
                </RowCard>
              ))}
            </div>
          </Section>

          <Section title="Skills and interests">
            <div className="space-y-4">
              <Field label="Skills" htmlFor="skills">
                <TagInput
                  id="skills"
                  max={40}
                  placeholder="Python, React, FastAPI…"
                  value={form.skills}
                  onChange={(skills) => update({ skills })}
                />
              </Field>
              <Field label="Interests" htmlFor="interests">
                <TagInput
                  id="interests"
                  max={20}
                  placeholder="Legal tech, computer vision…"
                  value={form.interests}
                  onChange={(interests) => update({ interests })}
                />
              </Field>
            </div>
          </Section>

          <Section
            title="What you are looking for"
            hint="This steers the ranking. Pick the sectors you would want to work in."
          >
            <div className="space-y-5">
              <div>
                <span className="label">Target sectors</span>
                <div className="flex flex-wrap gap-2">
                  {sectorOptions.map((s) => {
                    const on = form.target_sectors.includes(s)
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          update({
                            target_sectors: on
                              ? form.target_sectors.filter((x) => x !== s)
                              : [...form.target_sectors, s],
                          })
                        }
                        className={`chip cursor-pointer px-3.5 py-1.5 text-sm transition-colors ${
                          on ? 'chip-accent !border-accent' : 'hover:bg-paper'
                        }`}
                      >
                        {s}
                      </button>
                    )
                  })}
                </div>
              </div>
              <Field label="Roles you want" htmlFor="roles">
                <TagInput
                  id="roles"
                  max={10}
                  placeholder="Full-stack developer, ML engineer…"
                  value={form.target_roles}
                  onChange={(target_roles) => update({ target_roles })}
                />
              </Field>
            </div>
          </Section>

          <div className="card sticky bottom-4 z-[5] flex flex-wrap items-center justify-between gap-3 p-4 shadow-[0_12px_32px_-12px_rgba(28,27,24,0.25)]">
            <p className="text-sm text-muted">
              {dirty ? 'You have unsaved changes.' : hasSaved ? 'All changes saved.' : 'Nothing saved yet.'}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                className={`btn ${dirty ? 'btn-primary' : 'btn-quiet'}`}
                disabled={!dirty || saving}
                onClick={save}
              >
                {saving ? 'Saving…' : 'Save profile'}
              </button>
              <Link
                to="/matches"
                aria-disabled={!canMatch}
                tabIndex={canMatch ? 0 : -1}
                className={`btn ${canMatch ? 'btn-primary' : 'btn-quiet pointer-events-none opacity-50'}`}
              >
                See matches
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}