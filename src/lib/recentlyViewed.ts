const KEY = 'abg-recently-viewed'
const MAX = 8

/** Reads the recently viewed product ids (most recent first). Safe on the server / when storage is unavailable. */
export function getRecentlyViewedIds(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** Records a product view: moves the id to the front, de-duplicates, caps the list. */
export function addRecentlyViewed(id: string): void {
  try {
    const next = [id, ...getRecentlyViewedIds().filter((x) => x !== id)].slice(0, MAX)
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // storage unavailable — viewing still works, the list just isn't kept
  }
}
