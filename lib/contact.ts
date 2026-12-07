// Turns a guest's phone or email into a key for spotting the same guest again.
// "0712 345 678", "+254 712-345-678" and "254712345678" all give the same key.
// The text the guest typed is never changed; this is only used for matching.
export function contactKey(value: string): string {
  const text = value.trim()
  if (text.includes('@')) return text.toLowerCase().replace(/\s+/g, '')

  const digits = text.replace(/\D/g, '')
  if (!digits) return text.toLowerCase().replace(/[^a-z0-9]/g, '')

  // Kenyan numbers: 0712345678, 712345678, 254712345678 (also written 00254...)
  const local = digits.replace(/^00(?=254)/, '')
  if (/^254[17]\d{8}$/.test(local)) return local
  if (/^0[17]\d{8}$/.test(local)) return '254' + local.slice(1)
  if (/^[17]\d{8}$/.test(local)) return '254' + local
  return digits
}
