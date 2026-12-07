'use client'

import { useId, useState } from 'react'
import { Info, X } from 'lucide-react'
import { HELP, HELP_LINES, type HelpEntry, type HelpKey } from '@/lib/help'

// A section heading with an ⓘ button that explains how the section is worked out.
// Both the button and the panel are left out of the PDF's chart pictures.
const heading = 'text-[11px] font-semibold uppercase tracking-wide text-orange'

export function SectionTitle({
  help,
  now,
  className = '',
  titleClass = 'font-heading text-lg text-brown',
  children,
}: {
  help: HelpKey
  now?: string
  className?: string
  titleClass?: string
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const entry: HelpEntry = HELP[help]
  return (
    <div className={className}>
      <div className="flex items-center gap-1">
        <h2 className={`flex items-center gap-2 ${titleClass}`}>{children}</h2>
        <button
          type="button"
          data-html2canvas-ignore
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={id}
          aria-label={`How “${entry.title}” is worked out`}
          className="shrink-0 rounded-full p-2 opacity-70 hover:opacity-100 transition"
        >
          <Info size={16} />
        </button>
      </div>
      {open && (
        <div id={id} data-html2canvas-ignore className="mt-2 rounded-xl border border-beige bg-white p-3 text-brown font-body text-xs leading-relaxed">
          <div className="flex items-start justify-between gap-2 mb-1">
            <p className="text-sm font-semibold">How “{entry.title}” is worked out</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close explanation" className="shrink-0 p-1">
              <X size={14} />
            </button>
          </div>
          {HELP_LINES.map(([label, key]) => {
            const lines = entry[key].split('\n')
            return (
              <div key={key} className="mt-3">
                <p className={heading}>{label}</p>
                {lines.length > 1 ? (
                  <ul className="mt-1 list-disc pl-4 flex flex-col gap-1">
                    {lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1">{entry[key]}</p>
                )}
              </div>
            )
          })}
          {now && !entry.scope && (
            <div className="mt-3 rounded-lg bg-beige-light px-3 py-2">
              <p className={heading}>Right now</p>
              <p className="mt-0.5">{now}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
