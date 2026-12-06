const STATUS = {
  drafted: ['Drafted', 'chip chip-warn'],
  sent: ['Sent', 'chip chip-accent'],
  replied: ['Replied', 'chip chip-accent'],
  meeting: ['Meeting', 'chip chip-accent'],
  no_reply: ['No reply', 'chip'],
  rejected: ['Declined', 'chip chip-bad'],
}

export const STATUS_OPTIONS = Object.entries(STATUS).map(([value, [label]]) => ({ value, label }))

export default function StatusChip({ status }) {
  const [label, cls] = STATUS[status] || [status, 'chip']
  return <span className={cls}>{label}</span>
}