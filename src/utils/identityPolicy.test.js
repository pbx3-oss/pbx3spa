import { describe, expect, it } from 'vitest'
import { formatIdentityPolicy, parseIdentityPolicy } from './identityPolicy'

describe('identityPolicy', () => {
  it('uses the default recipe when policy is empty', () => {
    expect(parseIdentityPolicy('')).toMatchObject({
      direct_from: 'pbx',
      direct_pai: 'tenant',
      same_from: 'original',
      same_pai: 'tenant',
      diversion: 'pbx'
    })
    expect(formatIdentityPolicy(parseIdentityPolicy(''))).toBe('')
  })

  it('round-trips carrier overrides', () => {
    const raw = 'direct_pai=pbx;diversion=omit;from_format=national'
    expect(formatIdentityPolicy(parseIdentityPolicy(raw))).toBe(raw)
  })
})
