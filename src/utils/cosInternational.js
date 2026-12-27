export function cosTokens(value) {
  return String(value ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
}

export function hasInternational(value) {
  return cosTokens(value).includes('INTL')
}

export function withoutInternational(value) {
  return String(value ?? '')
    .replace(/(^|\s)INTL(?=\s|$)/g, '$1')
    .trim()
}

export function findCosTenant(tenants, cluster) {
  if (cluster == null || cluster === '') return null
  const id = String(cluster)
  return (
    (tenants || []).find(
      (t) =>
        (t.shortuid != null && String(t.shortuid) === id) ||
        (t.pkey != null && String(t.pkey) === id)
    ) || null
  )
}

export function internationalScope(tenant) {
  if (!tenant || !Object.prototype.hasOwnProperty.call(tenant, 'countrycode')) {
    return { code: '', country: '', fallback: false }
  }
  const raw = String(tenant.countrycode ?? '')
    .trim()
    .replace(/^\+/, '')
  const fallback = raw === ''
  const code = fallback ? '44' : raw
  let country = ''
  if (!fallback) {
    let config = tenant.serving_country_config
    if (typeof config === 'string') {
      try {
        config = JSON.parse(config)
      } catch {
        config = null
      }
    }
    if (config && String(config.dial_code ?? '') === code) country = String(config.name ?? '')
    if (!country) {
      country =
        {
          44: 'United Kingdom',
          1: 'United States and Canada',
          353: 'Ireland',
          33: 'France',
          49: 'Germany',
          31: 'Netherlands'
        }[code] || ''
    }
  }
  return { code, country, fallback }
}

export function internationalSummary(tenant) {
  const { code, country } = internationalScope(tenant)
  if (!code)
    return 'Block international calls: all numbers outside the tenant’s country dialing code'
  return `Block international calls: all numbers outside +${code}${country ? ` (${country})` : ''}`
}

export function describeCosDestinations(value, tenant) {
  const tokens = cosTokens(value)
  if (!tokens.length) return '—'
  const prefixes = tokens.filter((t) => t !== 'INTL')
  const parts = []
  if (tokens.includes('INTL')) parts.push(internationalSummary(tenant))
  if (prefixes.length) parts.push(prefixes.join(' '))
  return parts.join('; ')
}
