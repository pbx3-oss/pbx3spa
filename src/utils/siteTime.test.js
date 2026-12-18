import { describe, expect, it } from 'vitest'
import {
  datetimeLocalInTzToEpoch,
  epochToDatetimeLocalInTz,
  formatEpochInTimeZone
} from './siteTime.js'

describe('siteTime', () => {
  it('formats epoch in Europe/London (not browser-local dependent for known UTC)', () => {
    // 2026-12-25 12:00:00 UTC
    const epoch = Date.UTC(2026, 11, 25, 12, 0, 0) / 1000
    const s = formatEpochInTimeZone(epoch, 'Europe/London')
    expect(s).not.toBe('—')
    expect(s.length).toBeGreaterThan(5)
  })

  it('round-trips datetime-local wall clock in America/New_York', () => {
    const wall = '2026-07-04T15:30'
    const epoch = datetimeLocalInTzToEpoch(wall, 'America/New_York')
    expect(epoch).not.toBeNull()
    expect(epochToDatetimeLocalInTz(epoch, 'America/New_York')).toBe(wall)
  })

  it('round-trips datetime-local wall clock in Europe/London (GMT and BST)', () => {
    const winter = '2026-01-15T10:00'
    const e1 = datetimeLocalInTzToEpoch(winter, 'Europe/London')
    expect(epochToDatetimeLocalInTz(e1, 'Europe/London')).toBe(winter)

    const summer = '2026-07-15T10:00'
    const e2 = datetimeLocalInTzToEpoch(summer, 'Europe/London')
    expect(epochToDatetimeLocalInTz(e2, 'Europe/London')).toBe(summer)
  })

  it('London winter wall is 5h ahead of New_York wall for same instant', () => {
    const londonEpoch = datetimeLocalInTzToEpoch('2026-01-15T15:00', 'Europe/London')
    expect(epochToDatetimeLocalInTz(londonEpoch, 'America/New_York')).toBe('2026-01-15T10:00')
  })
})
