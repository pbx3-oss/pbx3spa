import { getApiClient } from '@/api/client'

export async function loadServingCountry() {
  try {
    const data = await getApiClient().get('serving-country')
    if (data && ['legacy', 'pending', 'selected'].includes(data.state)) return data
    return { state: 'legacy', country: null, config: null, presets: [] }
  } catch (err) {
    if (err?.status === 404) {
      return { state: 'legacy', country: null, config: null, presets: [] }
    }
    throw err
  }
}

export function countryLabel(config) {
  if (!config) return ''
  const code = config.country === 'CUSTOM' ? 'Custom' : config.country
  return `${config.name} (${code}, +${config.dial_code})`
}
