<script setup>
import { computed } from 'vue'
import FormField from '@/components/forms/FormField.vue'

const props = defineProps({
  id: { type: String, required: true },
  modelValue: { type: String, default: '' },
  country: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue'])

const numbers = computed(() => [
  ...new Set(
    String(props.modelValue || '')
      .split(/[\s,]+/)
      .filter(Boolean)
  )
])
const error = computed(() => {
  if (!numbers.value.length) return 'Enter at least one emergency number.'
  if (numbers.value.join(' ').length > 120) return 'Emergency numbers can use up to 120 characters.'
  if (numbers.value.some((n) => !/^[0-9]{2,6}$/.test(n)))
    return 'Enter numbers of 2 to 6 digits, separated by spaces.'
  return ''
})
const countryName = computed(() => props.country?.name || props.country?.country || 'this tenant')
</script>

<template>
  <div class="tenant-emergency">
    <FormField
      :id="id"
      :model-value="modelValue"
      label="Emergency numbers"
      type="text"
      placeholder="e.g. 999 112"
      hide-help
      :error="error || null"
      :touched="true"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <p>
      Emergency numbers for {{ countryName }}, separated by spaces.
      <template v-if="numbers.length && !error">
        Commit creates an exact emergency route for each of:
        <strong>{{ numbers.join(', ') }}</strong
        >.
      </template>
      Emergency calls send the original digits and are exempt from Class of Service, call barring,
      route PINs, and concurrency limits. Add other short numbers, such as directory services, as
      non-emergency service codes on the trunk.
    </p>
    <p>
      Emergency calls go to the services for the tenant's country. Users who are abroad should use a
      local phone to call emergency services.
    </p>
  </div>
</template>

<style scoped>
.tenant-emergency {
  grid-column: 1 / -1;
}
.tenant-emergency p {
  margin: 0.35rem 0 0;
  color: #475569;
  font-size: 0.875rem;
}
</style>
