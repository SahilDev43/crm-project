// Initials avatar. The colour is picked from the name, so the same person
// always gets the same colour across tables and popups.

const palettes = [
  'bg-rose-100 text-rose-700',
  'bg-amber-100 text-amber-800',
  'bg-emerald-100 text-emerald-700',
  'bg-sky-100 text-sky-700',
  'bg-violet-100 text-violet-700',
  'bg-teal-100 text-teal-700',
  'bg-fuchsia-100 text-fuchsia-700',
  'bg-indigo-100 text-indigo-700',
]

const sizes = {
  sm: 'h-8 w-8 text-xs rounded-lg',
  md: 'h-10 w-10 text-sm rounded-xl',
  lg: 'h-14 w-14 text-lg rounded-2xl',
}

interface AvatarProps {
  name: string
  size?: keyof typeof sizes
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)

  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()

  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function Avatar({ name, size = 'md' }: AvatarProps) {
  let hash = 0

  for (const character of name) {
    hash = (hash * 31 + character.charCodeAt(0)) % 997
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center font-semibold ${sizes[size]} ${palettes[hash % palettes.length]}`}
    >
      {initialsOf(name)}
    </span>
  )
}

export default Avatar
