// Reads a request body as a plain object. Broken JSON, null, a number, a string or an array
// all come back as an empty object, so route code can read fields without crashing.
export async function readJson(req: Request): Promise<Record<string, any>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    const data = await req.json()
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
  } catch {
    return {}
  }
}
