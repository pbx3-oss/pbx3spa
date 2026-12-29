export const IDENTITY_CHOICES = [
  { value: 'original', label: 'Original caller' },
  { value: 'pbx', label: 'PBX caller ID (extension → tenant → trunk)' },
  { value: 'tenant', label: 'Tenant caller ID' },
  { value: 'trunk', label: 'Carrier caller ID' },
  { value: 'explicit', label: 'Explicit number' }
]

export const DIVERSION_CHOICES = [
  { value: 'omit', label: 'Omit Diversion' },
  { value: 'pbx', label: 'PBX caller ID (extension → tenant → trunk)' },
  { value: 'tenant', label: 'Tenant caller ID' },
  { value: 'original', label: 'Original caller' },
  { value: 'trunk', label: 'Carrier caller ID' },
  { value: 'explicit', label: 'Explicit number' }
]

export const FORMAT_CHOICES = [
  { value: 'plus', label: '+E.164' },
  { value: 'e164', label: 'E.164 without plus' },
  { value: 'national', label: 'National' }
]

export const IDENTITY_KEYS = [
  'direct_from', 'direct_pai',
  'same_from', 'same_pai',
  'cross_from', 'cross_pai',
  'diversion',
  'from_number', 'pai_number', 'carrier_clid',
  'from_format', 'pai_format', 'diversion_format',
  'carrier_group'
]

export const IDENTITY_DEFAULTS = {
  direct_from: 'pbx',
  direct_pai: 'tenant',
  same_from: 'original',
  same_pai: 'tenant',
  cross_from: 'original',
  cross_pai: 'tenant',
  diversion: 'pbx',
  from_number: '',
  pai_number: '',
  carrier_clid: '',
  from_format: 'plus',
  pai_format: 'plus',
  diversion_format: 'plus',
  carrier_group: ''
}

export function parseIdentityPolicy(raw) {
  const out = { ...IDENTITY_DEFAULTS }
  String(raw || '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .forEach((part) => {
      const eq = part.indexOf('=')
      if (eq < 1) return
      const key = part.slice(0, eq).trim()
      const value = part.slice(eq + 1).trim()
      if (IDENTITY_KEYS.includes(key)) out[key] = value
    })
  return out
}

export function formatIdentityPolicy(fields) {
  const defaults = IDENTITY_DEFAULTS
  return IDENTITY_KEYS
    .map((key) => {
      const value = String(fields?.[key] ?? '').trim()
      if (!value || value === defaults[key]) return ''
      return `${key}=${value}`
    })
    .filter(Boolean)
    .join(';')
}
