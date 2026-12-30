import { ref, shallowRef } from 'vue'
import { getApiClient } from '@/api/client'
import { normalizeList } from '@/utils/listResponse'

const helpMap = shallowRef(null)
const loading = ref(false)
const error = ref(null)

/**
 * Composable for tt_help_core contextual help. Fetches helpcore once and caches by pkey.
 * @returns {{ getHelp: (pkey: string) => { displayname?: string, htext?: string } | null, ensureFetched: () => Promise<void>, loading: Ref<boolean>, error: Ref<string|null> }}
 */
export function useHelp() {
  async function ensureFetched() {
    if (helpMap.value != null) return
    loading.value = true
    error.value = null
    try {
      const res = await getApiClient().get('helpcore')
      const list = normalizeList(res, 'helpcore')
      const map = new Map()
      for (const row of list) {
        if (row?.pkey != null) {
          map.set(String(row.pkey), {
            displayname: row.displayname ?? '',
            htext: row.htext ?? ''
          })
        }
      }
      helpMap.value = map
    } catch (err) {
      error.value = err?.message ?? 'Failed to load help'
      helpMap.value = new Map()
    } finally {
      loading.value = false
    }
  }

  function getHelp(pkey) {
    if (pkey == null || pkey === '') return null
    const map = helpMap.value
    if (!map) return null
    const help = map.get(String(pkey)) ?? null
    // Existing installations may still have the previous default help text.
    if (
      String(pkey) === 'cosdialplan' &&
      help?.htext?.includes(
        'Reserved token INTL denies destinations whose country code is not this tenant’s countrycode.'
      )
    ) {
      return {
        ...help,
        htext:
          'Enter the number prefixes this rule blocks, starting with + and the country dialing code, separated by spaces (for example +4470 +1264). Every number starting with one of these prefixes is blocked. To block all international calls, select Block all international calls. This blocks every external number outside the tenant country dialing code: for example, numbers outside +44 for the United Kingdom and outside +1 for the United States. The United States, Canada, and other countries and territories share +1. The stored value for this option is INTL.'
      }
    }
    return help
  }

  return { getHelp, ensureFetched, loading, error }
}
