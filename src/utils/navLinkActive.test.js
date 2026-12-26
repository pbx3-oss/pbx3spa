import { describe, it, expect } from 'vitest'
import { isNavLinkActive, normalizeNavPath } from './navLinkActive.js'

describe('normalizeNavPath', () => {
  it('strips query, hash, and trailing slash', () => {
    expect(normalizeNavPath('/extensions/?cluster=a#top')).toBe('/extensions')
    expect(normalizeNavPath('/')).toBe('/')
  })
})

describe('isNavLinkActive', () => {
  it('keeps Home exact', () => {
    expect(isNavLinkActive('/', '/')).toBe(true)
    expect(isNavLinkActive('/', '/extensions')).toBe(false)
  })

  it('holds the list item on create and detail routes', () => {
    expect(isNavLinkActive('/extensions', '/extensions')).toBe(true)
    expect(isNavLinkActive('/extensions', '/extensions/new')).toBe(true)
    expect(isNavLinkActive('/extensions', '/extensions/3cg94b')).toBe(true)
    expect(isNavLinkActive('/provision-streams', '/provision-streams/site.ReceptionBLF')).toBe(
      true
    )
  })

  it('does not treat a longer sibling path as a prefix', () => {
    expect(isNavLinkActive('/routes', '/routeprofiles')).toBe(false)
    expect(isNavLinkActive('/cosrules', '/cosprofiles')).toBe(false)
    expect(isNavLinkActive('/extensions', '/provision-streams')).toBe(false)
  })

  it('holds Fleet list items on nested job and detail routes', () => {
    expect(isNavLinkActive('/fleet/site-groups', '/fleet/site-groups/abc')).toBe(true)
    expect(isNavLinkActive('/fleet/tenants', '/fleet/tenants/move')).toBe(true)
    expect(isNavLinkActive('/fleet/tenants', '/fleet/instances')).toBe(false)
  })
})
