// Supabase returns at most 1000 rows per request, no matter what .limit() says.
// This reads a query page by page until every row is loaded.
const PAGE = 1000
const MAX_ROWS = 100000

type PageResult<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>

export async function fetchAll<T>(
  page: (from: number, to: number) => PageResult<T>
): Promise<{ data: T[]; error: { message: string } | null }> {
  const out: T[] = []
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) return { data: [], error }
    const rows = data || []
    out.push(...rows)
    if (rows.length < PAGE) break
  }
  return { data: out, error: null }
}
