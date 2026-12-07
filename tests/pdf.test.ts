import { test } from 'node:test'
import assert from 'node:assert/strict'
import { jsPDF } from 'jspdf'
import { pdfSafe } from '@/lib/pdfText'

// A line the font cannot draw comes out with a zero byte between every letter.
const garbled = (text: string) => {
  const doc = new jsPDF()
  doc.text(text, 10, 10)
  return doc.output().includes('\u0000' + text[0])
}

test('guest text with emoji or symbols still prints readably in the PDF', () => {
  const comment = 'Great food 😀👍🏽 5★ → will return — “asante” café'
  assert.equal(garbled(comment), true)
  assert.equal(pdfSafe(comment), 'Great food  5? ? will return — “asante” café')
  assert.equal(garbled(pdfSafe(comment)), false)
})
