// Helpers for the "who served you" field. A guest can name several staff on one
// response; each named person is credited individually (full rating, once each).

type StaffFields = { served_by?: string | null; served_by_list?: string[] | null }

const MAX_NAMES = 20
const MAX_NAME_LENGTH = 100

export function staffKey(name: string) {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

function tidy(name: string) {
  return name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH)
}

// Cleans a list: trims, collapses spaces, drops blanks and case-insensitive duplicates.
export function cleanNames(names: unknown[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const n of names) {
    if (typeof n !== 'string') continue
    const t = tidy(n)
    if (!t) continue
    const k = staffKey(t)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(t)
    if (out.length >= MAX_NAMES) break
  }
  return out
}

// Old rows only have the joined text ("Anna, Brian").
export function splitStaff(value: string | null | undefined): string[] {
  if (!value) return []
  return cleanNames(value.split(','))
}

// The individual staff named on one response.
export function staffOf(row: StaffFields): string[] {
  if (Array.isArray(row.served_by_list) && row.served_by_list.length > 0) {
    return cleanNames(row.served_by_list)
  }
  return splitStaff(row.served_by)
}

// Uses the roster's exact spelling when a name matches (ignoring case and extra spaces),
// so "anna" and "Anna " are the same person.
export function canonicalise(names: string[], roster: string[]): string[] {
  const byKey = new Map(roster.map((r) => [staffKey(r), r]))
  return cleanNames(names.map((n) => byKey.get(staffKey(n)) ?? n))
}
