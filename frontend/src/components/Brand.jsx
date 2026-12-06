import { Link } from 'react-router-dom'

export default function Brand({ to = '/' }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2">
      <span className="h-2.5 w-2.5 rounded-sm bg-accent" aria-hidden="true" />
      <span className="font-serif text-xl font-medium tracking-tight text-ink">Coldstart</span>
    </Link>
  )
}