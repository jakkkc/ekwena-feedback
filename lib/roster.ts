export const ROLE_GROUPS = ['Manager', 'Supervisor', 'Hostess', 'Bartender', 'Waiters', 'Waitress'] as const

// Cleans a roster name. Commas are not allowed because several names are stored together as
// "Anna, Brian" on a response.
export function cleanRosterName(value: unknown): { name: string } | { error: string } {
  if (typeof value !== 'string') return { error: 'Name is required' }
  const name = value.trim().replace(/\s+/g, ' ')
  if (!name) return { error: 'Name is required' }
  if (name.length > 100) return { error: 'Name is too long (100 characters at most)' }
  if (name.includes(',')) return { error: 'Names cannot contain a comma' }
  return { name }
}
