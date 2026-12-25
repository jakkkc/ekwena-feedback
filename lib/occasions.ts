// Special days on the guest screens: when each one shows, what it says and its colours.
// Add ?theme=christmas (or another key) to a guest page to see a day early; ?theme=none hides it.
import { addDays, weekdayOf } from '@/lib/time'

export type OccasionKey =
  | 'newyear' | 'valentine' | 'easter' | 'mothersday' | 'madaraka'
  | 'fathersday' | 'mashujaa' | 'jamhuri' | 'christmas'

export type Occasion = {
  key: OccasionKey
  title: string
  welcome: string
  thanks: string
  // Deep, warm and light tones. All stay soft beside the brand browns.
  colors: [string, string, string]
  // First and last day of that year's celebration, both included. New Year's starts the year before.
  days: (year: number) => [string, string]
}

const KENYA: Occasion['colors'] = ['#2F5D45', '#9C3B32', '#2B2420']

const fixed = (from: string, to = from) => (year: number): [string, string] => [`${year}-${from}`, `${year}-${to}`]

// The nth Sunday of a month.
function nthSunday(year: number, month: string, n: number): string {
  const first = `${year}-${month}-01`
  return addDays(first, ((7 - weekdayOf(`${first}T12:00:00+03:00`)) % 7) + (n - 1) * 7)
}

const sundayWeekend = (month: string, n: number) => (year: number): [string, string] => {
  const sunday = nthSunday(year, month, n)
  return [addDays(sunday, -1), sunday]
}

// Western Easter Sunday.
export function easterSunday(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114
  return `${year}-${String(Math.floor(f / 31)).padStart(2, '0')}-${String((f % 31) + 1).padStart(2, '0')}`
}

export const OCCASIONS: Occasion[] = [
  {
    key: 'newyear',
    title: 'Happy New Year',
    welcome: 'Here is to a year of good meals and good company.',
    thanks: 'We look forward to hosting you again this year.',
    colors: ['#3E2723', '#C08A2E', '#E6C98A'],
    days: (year) => [`${year - 1}-12-31`, `${year}-01-02`],
  },
  {
    key: 'valentine',
    title: "Happy Valentine's Day",
    welcome: 'We are glad you chose to celebrate with us.',
    thanks: 'May the rest of your day be just as sweet.',
    colors: ['#8E3B46', '#C9737A', '#EBC3C0'],
    days: fixed('02-13', '02-14'),
  },
  {
    key: 'easter',
    title: 'Happy Easter',
    welcome: 'Wishing you a restful and joyful weekend.',
    thanks: 'Travel safely, and enjoy the rest of the holiday.',
    colors: ['#5F7F63', '#C9973F', '#C98F7A'],
    days: (year) => {
      const sunday = easterSunday(year)
      return [addDays(sunday, -2), addDays(sunday, 1)]
    },
  },
  {
    key: 'mothersday',
    title: "Happy Mother's Day",
    welcome: 'Today we celebrate every mum at our tables.',
    thanks: 'Thank you for letting us be part of her day.',
    colors: ['#9A4F63', '#CF8A8F', '#7F9A78'],
    days: sundayWeekend('05', 2),
  },
  {
    key: 'madaraka',
    title: 'Happy Madaraka Day',
    welcome: 'Celebrating self-rule, with you.',
    thanks: 'Enjoy the holiday, and karibu tena.',
    colors: KENYA,
    days: fixed('06-01'),
  },
  {
    key: 'fathersday',
    title: "Happy Father's Day",
    welcome: 'Today we raise a cup to every dad.',
    thanks: 'Thank you for spending his day with us.',
    colors: ['#33465C', '#8A6A4A', '#C9A15C'],
    days: sundayWeekend('06', 3),
  },
  {
    key: 'mashujaa',
    title: 'Happy Mashujaa Day',
    welcome: 'Honouring our heroes, past and present.',
    thanks: 'Enjoy the holiday, and karibu tena.',
    colors: KENYA,
    days: fixed('10-20'),
  },
  {
    key: 'jamhuri',
    title: 'Happy Jamhuri Day',
    welcome: 'Proud to celebrate our republic with you.',
    thanks: 'Enjoy the holiday, and karibu tena.',
    colors: KENYA,
    days: fixed('12-12'),
  },
  {
    key: 'christmas',
    title: 'Merry Christmas',
    welcome: 'Thank you for sharing this festive season with us.',
    thanks: 'May your holidays be full of warmth and good food.',
    colors: ['#2F5D45', '#9C3B32', '#C9973F'],
    days: fixed('12-18', '12-26'),
  },
]

// The occasion on a "YYYY-MM-DD" day, if any.
export function occasionOn(day: string): Occasion | null {
  const year = Number(day.slice(0, 4))
  return OCCASIONS.find((o) => [year, year + 1].some((y) => {
    const [from, to] = o.days(y)
    return day >= from && day <= to
  })) ?? null
}
