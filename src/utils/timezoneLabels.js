/**
 * Timezone display helpers for Network (and similar) panels.
 * API still saves IANA identifiers (e.g. America/New_York).
 */

/** Common operator picks — shown first when the list is unfiltered. */
export const COMMON_TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (US) — America/New_York' },
  { value: 'America/Chicago', label: 'Central Time (US) — America/Chicago' },
  { value: 'America/Denver', label: 'Mountain Time (US) — America/Denver' },
  { value: 'America/Phoenix', label: 'Arizona (no DST) — America/Phoenix' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (US) — America/Los_Angeles' },
  { value: 'America/Anchorage', label: 'Alaska — America/Anchorage' },
  { value: 'Pacific/Honolulu', label: 'Hawaii — Pacific/Honolulu' },
  { value: 'UTC', label: 'UTC — UTC' },
  { value: 'Europe/London', label: 'UK — Europe/London' }
]

const COMMON_BY_VALUE = new Map(COMMON_TIMEZONES.map((o) => [o.value, o]))

/**
 * @param {string} id IANA timezone id
 * @returns {string}
 */
export function timezoneLabel(id) {
  const s = String(id ?? '').trim()
  if (!s) return ''
  const known = COMMON_BY_VALUE.get(s)
  if (known) return known.label
  return s.replace(/_/g, ' ')
}

/**
 * @param {string[]} ids
 * @returns {{ value: string, label: string }[]}
 */
export function buildTimezoneOptions(ids) {
  const list = Array.isArray(ids) ? ids : []
  const seen = new Set()
  const out = []
  for (const c of COMMON_TIMEZONES) {
    if (list.includes(c.value) || c.value === 'UTC') {
      out.push(c)
      seen.add(c.value)
    }
  }
  const rest = list
    .filter((id) => id && !seen.has(id))
    .slice()
    .sort((a, b) => a.localeCompare(b))
    .map((id) => ({ value: id, label: timezoneLabel(id) }))
  return [...out, ...rest]
}

/**
 * @param {{ value: string, label: string }[]} options
 * @param {string} query Empty → full list (commons already first from buildTimezoneOptions).
 * @param {number} [limit] Optional cap; omit/∞ for full list (Linux-style complete zone set).
 */
export function filterTimezoneOptions(options, query, limit = Infinity) {
  const q = String(query ?? '')
    .trim()
    .toLowerCase()
  const list = Array.isArray(options) ? options : []
  if (!q) {
    return Number.isFinite(limit) ? list.slice(0, limit) : list
  }
  const matches = list.filter((o) => {
    const hay = `${o.label} ${o.value}`.toLowerCase()
    return hay.includes(q) || q.split(/\s+/).every((part) => hay.includes(part))
  })
  return Number.isFinite(limit) ? matches.slice(0, limit) : matches
}
