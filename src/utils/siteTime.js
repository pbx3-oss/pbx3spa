/**
 * Instance site-timezone helpers (Network /etc/timezone).
 * Holiday / schedule UX is wall-clock in site TZ — not the browser zone.
 * @see pbx3/workingdocs/TIME_BASED_ROUTING_REQUIREMENTS.md § calendar-first UX
 */

import { getApiClient } from '@/api/client'

/**
 * @param {{ get: (path: string) => Promise<unknown> }} [api]
 * @returns {Promise<string>} IANA id
 */
export async function fetchSiteTimezone(api = getApiClient()) {
  try {
    const notes = await api.get('syscommands/sysnotes')
    const tz = typeof notes?.timezone === 'string' ? notes.timezone.trim() : ''
    return tz || 'UTC'
  } catch {
    return 'UTC'
  }
}

/**
 * @param {Date} date
 * @param {string} timeZone
 */
function zonedParts(date, timeZone) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  })
  /** @type {Record<string, string>} */
  const out = {}
  for (const p of dtf.formatToParts(date)) {
    if (p.type !== 'literal') out[p.type] = p.value
  }
  return out
}

function normalizeHour(h) {
  const n = Number(h)
  if (!Number.isFinite(n)) return 0
  return n === 24 ? 0 : n
}

/**
 * @param {unknown} epoch seconds
 * @param {string} timeZone IANA
 * @returns {string}
 */
export function formatEpochInTimeZone(epoch, timeZone) {
  if (epoch == null || epoch === '') return '—'
  const n = Number(epoch)
  if (!Number.isFinite(n)) return '—'
  const tz = String(timeZone ?? '').trim() || 'UTC'
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: tz,
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(new Date(n * 1000))
  } catch {
    return new Date(n * 1000).toLocaleString()
  }
}

/**
 * Epoch → `YYYY-MM-DDTHH:mm` wall clock in site TZ (for datetime-local).
 * @param {unknown} epoch
 * @param {string} timeZone
 */
export function epochToDatetimeLocalInTz(epoch, timeZone) {
  if (epoch == null || epoch === '') return ''
  const n = Number(epoch)
  if (!Number.isFinite(n)) return ''
  const tz = String(timeZone ?? '').trim() || 'UTC'
  try {
    const p = zonedParts(new Date(n * 1000), tz)
    const hour = String(normalizeHour(p.hour)).padStart(2, '0')
    return `${p.year}-${p.month}-${p.day}T${hour}:${p.minute}`
  } catch {
    return ''
  }
}

/**
 * Interpret datetime-local wall clock as site TZ → epoch seconds.
 * @param {string|null|undefined} s
 * @param {string} timeZone
 * @returns {number|null}
 */
export function datetimeLocalInTzToEpoch(s, timeZone) {
  const raw = String(s ?? '').trim()
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(raw)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const h = Number(m[4])
  const mi = Number(m[5])
  const tz = String(timeZone ?? '').trim() || 'UTC'
  let utcMs = Date.UTC(y, mo - 1, d, h, mi, 0)
  try {
    for (let i = 0; i < 3; i++) {
      const p = zonedParts(new Date(utcMs), tz)
      const asIfUtc = Date.UTC(
        Number(p.year),
        Number(p.month) - 1,
        Number(p.day),
        normalizeHour(p.hour),
        Number(p.minute),
        Number(p.second || 0)
      )
      const wanted = Date.UTC(y, mo - 1, d, h, mi, 0)
      utcMs += wanted - asIfUtc
    }
  } catch {
    return null
  }
  return Math.floor(utcMs / 1000)
}
