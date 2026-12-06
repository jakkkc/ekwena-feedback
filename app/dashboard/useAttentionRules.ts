'use client'

import { useEffect, useState } from 'react'
import { DEFAULT_SETTINGS } from '@/lib/settingsDefaults'
import type { AttentionRules } from '@/lib/attention'

// The manager's current "needs attention" rules (from the Rules settings), so every screen
// flags the same responses. Starts with the defaults until the real values load.
export function useAttentionRules(): AttentionRules {
  const [rules, setRules] = useState<AttentionRules>(DEFAULT_SETTINGS)
  useEffect(() => {
    let off = false
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!off && d?.settings) setRules(d.settings)
      })
      .catch(() => {})
    return () => {
      off = true
    }
  }, [])
  return rules
}
