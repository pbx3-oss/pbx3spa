import { ref, onMounted, onUnmounted } from 'vue'
import { getApiClient } from '@/api/client'
import { buildIncludeQuery, mergeHomePulseLive } from '@/utils/homePulse'

/**
 * Fetch + poll GET /home/pulse.
 * Full pulse (system/live/cdr) uses intervalMs. Current calls uses a shorter
 * liveIntervalMs so Home tracks in-progress calls without a panel refresh.
 * Polling pauses while the document tab is hidden (fewer AMI hits on Home).
 * @param {{ include?: string[], intervalMs?: number, liveIntervalMs?: number, immediate?: boolean }} [options]
 */
export function useHomePulse(options = {}) {
  const include = options.include
  const intervalMs = options.intervalMs ?? 35000
  const liveIntervalMs = options.liveIntervalMs ?? 5000
  const immediate = options.immediate !== false
  const wantsLive = !include || include.includes('live')

  const pulse = ref(null)
  const loading = ref(false)
  const error = ref('')
  let timer = null
  let liveTimer = null

  async function load() {
    loading.value = pulse.value == null
    error.value = ''
    try {
      const params = {}
      const q = buildIncludeQuery(include)
      if (q) params.include = q
      pulse.value = await getApiClient().get('home/pulse', { params })
    } catch (err) {
      error.value = err.data?.message || err.message || 'Failed to load home pulse'
    } finally {
      loading.value = false
    }
  }

  async function loadLive() {
    if (!wantsLive || pulse.value == null) return
    try {
      const data = await getApiClient().get('home/pulse', { params: { include: 'live' } })
      pulse.value = mergeHomePulseLive(pulse.value, data)
    } catch {
      // Keep the last live block if a short poll fails.
    }
  }

  function startPolling() {
    stopPolling()
    if (typeof document !== 'undefined' && document.hidden) {
      return
    }
    timer = setInterval(() => {
      void load()
    }, intervalMs)
    if (wantsLive && liveIntervalMs > 0 && liveIntervalMs < intervalMs) {
      liveTimer = setInterval(() => {
        void loadLive()
      }, liveIntervalMs)
    }
  }

  function stopPolling() {
    if (timer != null) {
      clearInterval(timer)
      timer = null
    }
    if (liveTimer != null) {
      clearInterval(liveTimer)
      liveTimer = null
    }
  }

  function onVisibilityChange() {
    if (document.hidden) {
      stopPolling()
      return
    }
    void load().then(() => startPolling())
  }

  onMounted(() => {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange)
    }
    if (immediate) {
      void load().then(() => startPolling())
    }
  })

  onUnmounted(() => {
    stopPolling()
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  })

  return {
    pulse,
    loading,
    error,
    load,
    startPolling,
    stopPolling
  }
}
