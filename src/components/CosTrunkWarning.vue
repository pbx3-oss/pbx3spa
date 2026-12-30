<script setup>
import { computed } from 'vue'

const props = defineProps({
  transform: { type: String, default: '' },
  fleet: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  message: { type: String, default: '' }
})

const show = computed(() => {
  if (!props.active) return false
  return !String(props.transform || '')
    .trim()
    .split(/\s+/)
    .some((pair) => {
      const i = pair.indexOf(':')
      return i >= 0 && pair.slice(i + 1).startsWith('+')
    })
})
</script>

<template>
  <p v-if="show" class="cos-trunk-warning" role="status">
    <strong>Class of Service:</strong>
    <span v-if="message" class="cos-saved-message">{{ message }}</span>
    <template v-else-if="fleet">
      This trunk does not convert outbound numbers to +E.164. When Class of Service is enabled,
      fleet calls that do not produce +E.164 are denied, except emergency calls and registered service codes.
    </template>
    <template v-else>
      This trunk does not convert outbound numbers to +E.164. When Class of Service is enabled,
      the PBX derives a separate +E.164 number using the tenant's country. Calls that cannot be
      converted are denied unless you add a CoS mapping or a non-emergency service code.
    </template>
  </p>
</template>

<style scoped>
.cos-trunk-warning {
  margin: 0.5rem 0;
  padding: 0.65rem 0.75rem;
  border: 1px solid #fcd34d;
  border-radius: 0.375rem;
  background: #fffbeb;
  color: #78350f;
  font-size: 0.875rem;
  line-height: 1.45;
}
.cos-saved-message {
  margin-left: 0.25em;
}
</style>
