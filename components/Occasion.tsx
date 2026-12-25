'use client'

// Guest-screen decorations for special days: a beadwork strip along the top of the page and a
// greeting with a small round picture. Nothing moves once it is on screen.
import { useId, useSyncExternalStore } from 'react'
import { OCCASIONS, occasionOn, type Occasion, type OccasionKey } from '@/lib/occasions'
import { todayNairobi } from '@/lib/time'

// A tablet can stay open past midnight, so the day is checked again every minute.
function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000)
  return () => clearInterval(timer)
}

function currentKey(): string {
  const preview = new URLSearchParams(window.location.search).get('theme')
  return preview ?? occasionOn(todayNairobi())?.key ?? ''
}

// Today's occasion. Always null while the page is rendered on the server.
export function useOccasion(): Occasion | null {
  const key = useSyncExternalStore(subscribe, currentKey, () => '')
  return OCCASIONS.find((o) => o.key === key) ?? null
}

export function OccasionStrip({ occasion }: { occasion: Occasion | null }) {
  const id = useId()
  if (!occasion) return null
  const [deep, warm, light] = occasion.colors
  return (
    <svg aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-40 h-3 w-full">
      <defs>
        <pattern id={id} width="24" height="12" patternUnits="userSpaceOnUse">
          <rect width="24" height="12" fill={deep} />
          <path d="M0 12L6 2l6 10zM12 12l6-10 6 10z" fill={warm} />
          <path d="M12 3l3 3-3 3-3-3z" fill={light} />
          <circle cx="0" cy="4" r="1.6" fill={light} />
          <circle cx="24" cy="4" r="1.6" fill={light} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

type Tones = { deep: string; warm: string; light: string }

const flag = (
  <>
    <path d="M17 12v42" stroke="#8A6A4A" strokeWidth="3" strokeLinecap="round" />
    <path d="M19 14h30v8H19z" fill="#2B2420" />
    <path d="M19 22h30v2H19zM19 33h30v2H19z" fill="#FFFDF9" />
    <path d="M19 24h30v9H19z" fill="#9C3B32" />
    <path d="M19 35h30v8H19z" fill="#2F5D45" />
  </>
)

// One picture per day, drawn on a 64 x 64 square.
const PICTURES: Record<OccasionKey, (t: Tones) => React.ReactNode> = {
  // Two glasses meeting.
  newyear: ({ deep, warm, light }) => (
    <>
      <path d="M16 22l13 4-4 12c-1.500 4-11 1-10-3z" fill={light} stroke={deep} strokeWidth="2" strokeLinejoin="round" />
      <path d="M48 22l-13 4 4 12c1.500 4 11 1 10-3z" fill={light} stroke={deep} strokeWidth="2" strokeLinejoin="round" />
      <path d="M20 40l-4 12M11 51l10 3M44 40l4 12M53 51l-10 3" stroke={deep} strokeWidth="2" strokeLinecap="round" />
      <path d="M32 8v8M22 11l4 6M42 11l-4 6" stroke={warm} strokeWidth="2.500" strokeLinecap="round" />
    </>
  ),
  // A cup with a heart rising from it.
  valentine: ({ deep, warm, light }) => (
    <>
      <path d="M32 27c-14-9-7-19 0-11 7-8 14 2 0 11z" fill={warm} />
      <path d="M15 33h30v6c0 8-6 13-15 13s-15-5-15-13z" fill={deep} />
      <path d="M45 36h3c7 0 6 10-4 10" fill="none" stroke={deep} strokeWidth="3" />
      <path d="M11 55h38" stroke={light} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  // A painted egg in an egg cup.
  easter: ({ deep, warm, light }) => (
    <>
      <path d="M32 8c10 0 15 16 15 24a15 14 0 0 1-30 0c0-8 5-24 15-24z" fill={warm} />
      <path d="M18 27l5 5 5-5 4 5 4-5 5 5 5-5" fill="none" stroke="#FFFDF9" strokeWidth="2.500" strokeLinejoin="round" />
      <circle cx="32" cy="19" r="3" fill={light} />
      <path d="M17 40h30c-1 8-7 11-15 11s-14-3-15-11z" fill={deep} />
      <path d="M32 50v5M23 56h18" stroke={deep} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  // Flowers in a jug.
  mothersday: ({ deep, warm, light }) => (
    <>
      <path d="M32 34V18M27 35l-8-12M37 35l8-12" stroke={light} strokeWidth="2.500" strokeLinecap="round" />
      {[[32, 15], [18, 22], [46, 22]].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="7" fill={warm} />
          <circle cx={x} cy={y} r="2.500" fill="#F3E5D3" />
        </g>
      ))}
      <path d="M22 34h20l-3 20H25z" fill={deep} />
      <path d="M41 38c8 0 8 10-1 11" fill="none" stroke={deep} strokeWidth="3" />
    </>
  ),
  // The sun coming up behind an acacia.
  madaraka: ({ deep, warm }) => (
    <>
      <circle cx="40" cy="34" r="13" fill="#D99A3A" />
      <path d="M6 46q14-8 28 0t24-1v11H6z" fill={deep} />
      <path d="M21 46V30M21 36l-7-7M21 34l7-6" stroke={warm} strokeWidth="2.500" strokeLinecap="round" />
      <path d="M7 29c3-10 25-10 28 0-6 3-22 3-28 0z" fill={warm} />
    </>
  ),
  // A bow tie.
  fathersday: ({ deep, warm, light }) => (
    <>
      <path d="M10 20l18 9v6l-18 9z" fill={deep} />
      <path d="M54 20l-18 9v6l18 9z" fill={deep} />
      <rect x="26" y="26" width="12" height="12" rx="3" fill={warm} />
      <path d="M15 28v8M49 28v8" stroke={light} strokeWidth="2.500" strokeLinecap="round" />
      <circle cx="32" cy="50" r="3" fill={light} />
    </>
  ),
  // A shield with two spears.
  mashujaa: ({ deep, warm, light }) => (
    <>
      <path d="M12 52L52 12M52 52L12 12" stroke="#8A6A4A" strokeWidth="3" strokeLinecap="round" />
      <path d="M8 8l9 3-6 6zM56 8l-9 3 6 6z" fill={light} />
      <ellipse cx="32" cy="32" rx="13" ry="21" fill={warm} />
      <path d="M19.500 26h25v12h-25z" fill={light} />
      <ellipse cx="32" cy="32" rx="5" ry="15" fill={deep} />
      <path d="M32 19v26" stroke="#FFFDF9" strokeWidth="2" />
    </>
  ),
  jamhuri: () => flag,
  // A tree with a star.
  christmas: ({ deep, warm, light }) => (
    <>
      <path d="M32 14l12 15h-6l11 13h-7l10 12H12l10-12h-7l11-13h-6z" fill={deep} />
      <path d="M28 54h8v5h-8z" fill="#8A6A4A" />
      <path d="M32 4l2.500 5.500 6 .500-4.500 4 1.500 6-5.500-3.500-5.500 3.500 1.500-6-4.500-4 6-.500z" fill={light} />
      <circle cx="27" cy="33" r="3" fill={warm} />
      <circle cx="38" cy="41" r="3" fill={light} />
      <circle cx="24" cy="49" r="3" fill={light} />
      <circle cx="40" cy="50" r="3" fill={warm} />
    </>
  ),
}

function Medallion({ occasion, size }: { occasion: Occasion; size: number }) {
  const [deep, warm, light] = occasion.colors
  return (
    <svg aria-hidden width={size} height={size} viewBox="-8 -8 80 80" className="shrink-0">
      <circle cx="32" cy="32" r="38" fill="#FFFDF9" stroke={light} strokeWidth="2" />
      <circle cx="32" cy="32" r="34" fill="none" stroke={warm} strokeWidth="1.500" strokeDasharray="0 7" strokeLinecap="round" />
      {PICTURES[occasion.key]({ deep, warm, light })}
    </svg>
  )
}

// "welcome" sits above the first question; "thanks" is the larger one on the last screen.
export function OccasionGreeting({ occasion, variant }: { occasion: Occasion | null; variant: 'welcome' | 'thanks' }) {
  if (!occasion) return null
  const [deep] = occasion.colors
  const thanks = variant === 'thanks'
  return (
    <div className={thanks ? 'flex flex-col items-center gap-3' : 'w-full max-w-md flex items-center gap-4 text-left'}>
      <Medallion occasion={occasion} size={thanks ? 112 : 68} />
      <div>
        <p className={`font-heading ${thanks ? 'text-2xl' : 'text-lg'}`} style={{ color: deep }}>{occasion.title}</p>
        <p className="font-body text-sm text-brown-light max-w-xs">{thanks ? occasion.thanks : occasion.welcome}</p>
      </div>
    </div>
  )
}
