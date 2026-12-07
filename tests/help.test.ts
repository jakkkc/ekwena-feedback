import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { HELP, HELP_LINES, type HelpEntry, type HelpKey } from '@/lib/help'

const entries = Object.entries(HELP) as [HelpKey, HelpEntry][]

test('every explanation is complete and uses characters the PDF can print', () => {
  for (const [key, entry] of entries) {
    for (const text of [entry.title, ...HELP_LINES.map(([, field]) => entry[field])]) {
      assert.ok(text.trim(), key)
      assert.doesNotMatch(text, /[^\n\x20-\x7e“”’]|undefined|NaN/, `${key}: ${text}`)
    }
  }
})

test('every explanation has an info button on the dashboard', () => {
  const screens = ['app/dashboard/ManagerDashboard.tsx', 'app/dashboard/CompareTab.tsx']
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n')
  for (const [key] of entries) assert.ok(screens.includes(`help="${key}"`), key)
})
