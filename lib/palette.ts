// Chart colours, all taken from the app's own browns and oranges.

// Lines and bars, in the order areas are switched on. Only four, because more shades of one
// family cannot be told apart.
export const SERIES = ['#3E2723', '#BF6B34', '#E0A670', '#A1887F']
export const MAX_AREAS = SERIES.length

export const LOW = '#9C4A22' // 1-2 stars, detractors, "fix first"
export const MID = '#E6D5C3' // 3 stars, passives
export const GOOD = '#6D4C41' // 4-5 stars, promoters, strengths
export const PREVIOUS = '#B8AFA8' // dashed previous-period lines
export const OFF = '#D9CDC2' // the dot on a switched-off chip

// 1 star to 5 stars, with a readable text colour on each.
export const STAR_COLORS = [
  { bar: LOW, text: '#FFFDF9' },
  { bar: '#E0A670', text: '#3E2723' },
  { bar: MID, text: '#3E2723' },
  { bar: '#A1887F', text: '#3E2723' },
  { bar: GOOD, text: '#FFFDF9' },
]

// The colour of a switched-on area: its position in the list of what is switched on.
export function seriesColor<T>(selected: T[], key: T) {
  const i = selected.indexOf(key)
  return i === -1 ? OFF : SERIES[i % SERIES.length]
}

// Switches an area on or off: at least one stays on, and no more than MAX_AREAS.
export function toggleArea<T>(selected: T[], key: T): T[] {
  if (selected.includes(key)) return selected.length > 1 ? selected.filter((k) => k !== key) : selected
  return selected.length < MAX_AREAS ? [...selected, key] : selected
}
