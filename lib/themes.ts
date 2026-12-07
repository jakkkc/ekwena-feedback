// "Comment Themes": groups written comments by what they talk about, using keyword lists.
// Ported from Paradise Voices. The themes follow the areas guests rate, plus waiting and price.
//
// Each keyword matches at the start of a word, so "clean" also finds "cleaning" and
// "cleanliness". End a keyword with \\b to match the whole word only ("tea\\b" finds "tea"
// but not "team"). Swahili words are included where guests are likely to use them. Edit freely.
export const COMMENT_THEMES = [
  { key: 'food', label: 'Food', words: ['food', 'meal', 'tast', 'delicious', 'dish\\b', 'dishes', 'breakfast', 'lunch', 'dinner', 'buffet', 'chef', 'cook', 'meat', 'chicken', 'fish\\b', 'portion', 'nyama', 'chapati', 'ugali', 'chakula', 'tamu\\b'] },
  { key: 'service', label: 'Service', words: ['service', 'staff', 'waiter', 'waitress', 'served', 'serving', 'friendly', 'rude', 'polite', 'attitude', 'helpful', 'attentive', 'professional', 'huduma', 'mhudumu', 'wahudumu'] },
  { key: 'hostess', label: 'Hostess & welcome', words: ['hostess', 'host\\b', 'reception', 'welcom', 'greet', 'usher', 'karibu', 'mapokezi'] },
  { key: 'beverage', label: 'Beverages', words: ['drink', 'beverage', 'juice', 'coffee', 'tea\\b', 'soda', 'beer', 'wine', 'cocktail', 'bar\\b', 'barman', 'bartender', 'water\\b', 'chai\\b', 'kahawa', 'pombe', 'kinywaji', 'vinywaji'] },
  { key: 'menu', label: 'Menu variety', words: ['menu', 'variety', 'option', 'choice', 'selection', 'out of stock', 'unavailable', 'not available', 'vegetarian'] },
  { key: 'ambiance', label: 'Ambiance', words: ['ambian', 'ambien', 'atmosphere', 'environment', 'music', 'nois', 'loud', 'quiet', 'decor', 'garden', 'view', 'seat', 'chair', 'relax', 'mazingira', 'muziki', 'kelele'] },
  { key: 'cleanliness', label: 'Cleanliness', words: ['clean', 'dirt', 'dust', 'smell', 'stain', 'hygien', 'toilet', 'washroom', 'bathroom', 'flies\\b', 'fly\\b', 'mosquito', 'cockroach', 'insect', 'usafi', 'chafu', 'choo\\b'] },
  { key: 'wifi', label: 'Wifi', words: ['wifi', 'wi-fi', 'internet', 'network', 'connectivity', 'connection'] },
  { key: 'waiting', label: 'Waiting time', words: ['wait\\b', 'waited', 'waiting', 'slow', 'delay', 'took long', 'took too long', 'took forever', 'late\\b', 'quick', 'fast\\b', 'prompt', 'on time', 'chelewa', 'haraka'] },
  { key: 'price', label: 'Price & value', words: ['price', 'pricing', 'pricey', 'expensive', 'cheap', 'afford', 'overpriced', 'value for', 'money', 'cost', 'bill\\b', 'bei\\b', 'ghali', 'rahisi'] },
]

export const THEME_SHOW = 5 // comments shown when a theme is opened

function themeRegex(words: string[]) {
  const parts = words.map((w) => {
    const whole = w.endsWith('\\b')
    const text = (whole ? w.slice(0, -2) : w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[ -]/g, '[ -]?')
    return text + (whole ? '\\b' : '')
  })
  return new RegExp(`\\b(?:${parts.join('|')})`, 'i')
}

const PATTERNS = COMMENT_THEMES.map(({ key, label, words }) => ({ key, label, re: themeRegex(words) }))

export function themesOf(comment: string): string[] {
  return PATTERNS.filter((t) => t.re.test(comment)).map((t) => t.key)
}

// The comment cut into pieces, marking the words that matched the theme.
export function highlight(comment: string, key: string): { text: string; hit: boolean }[] {
  const theme = PATTERNS.find((t) => t.key === key)
  if (!theme) return [{ text: comment, hit: false }]
  const re = new RegExp(theme.re.source + '\\w*', 'gi')
  const pieces: { text: string; hit: boolean }[] = []
  let last = 0
  for (const m of comment.matchAll(re)) {
    if (m.index > last) pieces.push({ text: comment.slice(last, m.index), hit: false })
    pieces.push({ text: m[0], hit: true })
    last = m.index + m[0].length
  }
  if (last < comment.length) pieces.push({ text: comment.slice(last), hit: false })
  return pieces
}

// Counts each theme over rows given newest first. "Unhappy" is decided by the guest's own
// scores, not the words, because keywords cannot tell "not clean" from "clean".
export function countThemes<T extends { comment: string | null }>(rows: T[], isUnhappy: (row: T) => boolean) {
  const themes = PATTERNS.map(({ key, label }) => ({ key, label, mentions: 0, unhappy: 0, latest: [] as T[] }))
  let withComments = 0
  let matched = 0
  for (const row of rows) {
    const comment = row.comment?.trim()
    if (!comment) continue
    withComments++
    const keys = themesOf(comment)
    if (keys.length) matched++
    for (const theme of themes) {
      if (!keys.includes(theme.key)) continue
      theme.mentions++
      if (isUnhappy(row)) theme.unhappy++
      if (theme.latest.length < THEME_SHOW) theme.latest.push(row)
    }
  }
  return { themes, withComments, matched }
}

type Counted = { key: string; label: string; mentions: number; unhappy: number }

// The themes to list (mentioned now or in the period before), unhappiest first, with the
// summary sentence shown above them.
export function themeReport<T extends Counted>(
  result: { themes: T[]; withComments: number; matched: number },
  before?: Counted[]
) {
  const rows = result.themes
    .map((t) => ({ ...t, before: before ? before.find((b) => b.key === t.key)?.mentions ?? 0 : null }))
    .filter((t) => t.mentions > 0 || (t.before ?? 0) > 0)
    .sort((a, b) => b.unhappy - a.unhappy || b.mentions - a.mentions)
  const guests = (n: number) => `${n} ${n === 1 ? 'guest' : 'guests'}`
  const parts: string[] = []
  const worst = rows.find((t) => t.unhappy > 0)
  if (worst) {
    const earlier = worst.before == null ? '' : `, ${worst.before} ${worst.before === 1 ? 'mention' : 'mentions'} in the period before`
    parts.push(`Most complained about: ${worst.label} (unhappy: ${guests(worst.unhappy)}${earlier}).`)
  }
  const praised = [...rows].sort((a, b) => b.mentions - b.unhappy - (a.mentions - a.unhappy))[0]
  if (praised && praised.mentions > praised.unhappy) {
    parts.push(`Most praised: ${praised.label} (happy: ${guests(praised.mentions - praised.unhappy)}).`)
  }
  parts.push(`${result.matched} of ${result.withComments} comments matched a theme.`)
  return { rows, summary: parts.join(' ') }
}
