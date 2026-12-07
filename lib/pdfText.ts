// The PDF's built-in font only has Western European characters. A single star, arrow or emoji
// turns the whole line into odd symbols, so anything it cannot draw is taken out before printing.
export function pdfSafe(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}‍️]/gu, '')
    .replace(/[^\n\x20-\x7e\xa0-\xff–—‘’“”…•€™]/gu, '?')
}
