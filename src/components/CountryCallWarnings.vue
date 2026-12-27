<script setup>
import { ref, watch, onUnmounted } from 'vue'
import { getApiClient } from '@/api/client'

const props = defineProps({
  kind: { type: String, required: true },
  params: { type: Object, required: true },
  enabled: { type: Boolean, default: true }
})

const warnings = ref([])
let timer = null
let sequence = 0

watch(
  () => [props.enabled, props.kind, JSON.stringify(props.params)],
  () => {
    clearTimeout(timer)
    const current = ++sequence
    if (!props.enabled) {
      warnings.value = []
      return
    }
    timer = setTimeout(async () => {
      const query = new URLSearchParams()
      for (const [key, value] of Object.entries(props.params)) {
        query.set(key, value == null ? '' : String(value))
      }
      try {
        const data = await getApiClient().get(`serving-country/${props.kind}-warnings?${query}`)
        if (current === sequence) warnings.value = Array.isArray(data?.warnings) ? data.warnings : []
      } catch {
        if (current === sequence) warnings.value = []
      }
    }, 200)
  },
  { immediate: true }
)

onUnmounted(() => {
  clearTimeout(timer)
  sequence++
})
</script>

<template>
  <div v-if="warnings.length" class="country-call-warnings" role="status">
    <p v-for="warning in warnings" :key="warning.type">{{ warning.message }}</p>
  </div>
</template>

<style scoped>
.country-call-warnings {
  grid-column: 1 / -1;
  padding: 0.75rem 1rem;
  border: 1px solid #f59e0b;
  background: #fffbeb;
  color: #78350f;
  border-radius: 0.375rem;
  overflow-wrap: anywhere;
}
.country-call-warnings p {
  margin: 0;
}
.country-call-warnings p + p {
  margin-top: 0.5rem;
}
</style>
