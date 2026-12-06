import { useState } from 'react'

export default function TagInput({ value, onChange, placeholder, max = 40, id }) {
  const [text, setText] = useState('')

  function add(raw) {
    const items = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!items.length) return
    const next = [...value]
    for (const item of items) {
      if (next.length >= max) break
      if (!next.some((v) => v.toLowerCase() === item.toLowerCase())) next.push(item.slice(0, 60))
    }
    onChange(next)
    setText('')
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add(text)
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className="input flex flex-wrap items-center gap-1.5 !py-1.5 focus-within:border-accent">
      {value.map((tag) => (
        <span key={tag} className="chip chip-accent gap-1.5">
          {tag}
          <button
            type="button"
            aria-label={`Remove ${tag}`}
            className="cursor-pointer leading-none opacity-70 hover:opacity-100"
            onClick={() => onChange(value.filter((v) => v !== tag))}
          >
            ×
          </button>
        </span>
      ))}
      <input
        id={id}
        className="min-w-[8rem] flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-muted/70"
        value={text}
        placeholder={value.length ? '' : placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => add(text)}
      />
    </div>
  )
}