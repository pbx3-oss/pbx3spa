<script setup>
import { computed, ref, watch } from 'vue'
import FormField from '@/components/forms/FormField.vue'
import {
  findCosTenant,
  hasInternational,
  internationalScope,
  withoutInternational
} from '@/utils/cosInternational'

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  tenants: { type: Array, default: () => [] },
  cluster: { type: [String, Number], default: '' },
  id: { type: String, required: true },
  rows: { type: Number, default: 3 }
})
const emit = defineEmits(['update:modelValue'])

const prefixText = ref('')
let separateInternational = false
let selfUpdate = false
let lastValue = ''

watch(
  () => props.modelValue,
  (value) => {
    if (selfUpdate && value === lastValue) {
      selfUpdate = false
      return
    }
    selfUpdate = false
    prefixText.value = withoutInternational(value)
    separateInternational = hasInternational(value)
  },
  { immediate: true, flush: 'sync' }
)

const international = computed(() => hasInternational(props.modelValue))
const scope = computed(() => internationalScope(findCosTenant(props.tenants, props.cluster)))

function publish(value) {
  if (value === String(props.modelValue ?? '')) return
  selfUpdate = true
  lastValue = value
  emit('update:modelValue', value)
}

function combine(prefixes, enabled) {
  if (!enabled) return prefixes
  const clean = withoutInternational(prefixes)
  return clean ? `${clean} INTL` : 'INTL'
}

function updatePrefixes(value) {
  prefixText.value = value
  publish(combine(value, separateInternational))
}

function toggleInternational(event) {
  separateInternational = event.target.checked
  prefixText.value = withoutInternational(prefixText.value)
  publish(combine(prefixText.value, separateInternational))
}

function onPrefixBlur() {
  if (hasInternational(prefixText.value)) {
    separateInternational = true
    prefixText.value = withoutInternational(prefixText.value)
  }
}
</script>

<template>
  <div class="cos-destinations">
    <div class="international-option">
      <label class="international-label" :for="`${id}-international`">
        <input
          :id="`${id}-international`"
          type="checkbox"
          :checked="international"
          :aria-describedby="`${id}-international-help`"
          @change="toggleInternational"
        />
        Block all international calls
      </label>
      <div :id="`${id}-international-help`" class="cos-help">
        <p>
          When selected, this rule blocks every external call to a number that does not start with
          the tenant's country dialing code.
        </p>
        <p v-if="scope.code">
          <template v-if="scope.fallback">
            This tenant has no country dialing code configured, so the default <strong>+44</strong>
            is used.
          </template>
          <template v-else>
            The country dialing code for <strong>{{ cluster }}</strong> is
            <strong>+{{ scope.code }}</strong
            ><template v-if="scope.country"> ({{ scope.country }})</template>.
          </template>
          This option blocks all numbers outside <strong>+{{ scope.code }}</strong
          >. Numbers starting with +{{ scope.code }} are treated as domestic by this option.
        </p>
        <p v-else>
          For example, a tenant in the United Kingdom (+44) blocks all numbers outside +44. A tenant
          in the United States (+1) blocks all numbers outside +1.
        </p>
        <p>
          The PBX converts the destination to international format before checking it, so the same
          restriction applies to national dialing and to international dialing using + or an access
          prefix such as 00 or 011. It also applies to external forwards and transfers.
        </p>
        <p v-if="!scope.code || scope.code === '1'">
          The United States, Canada, and other countries and territories share +1. This option
          treats every +1 number as the same dialing code. To block a particular +1 destination,
          enter a more specific prefix below, such as +1264.
        </p>
        <p>
          Other active rules can still block specific domestic numbers. Configured emergency numbers
          remain allowed.
        </p>
      </div>
    </div>

    <FormField
      :id="id"
      :model-value="prefixText"
      :label="international ? 'Additional blocked prefixes (optional)' : 'Blocked prefixes'"
      help-pkey="cosdialplan"
      multiline
      datablock
      :rows="rows"
      placeholder="Space-separated +E.164 prefixes (e.g. +4470 +1264)"
      hint="Enter each prefix with + and the country dialing code, separated by spaces. For example, +4470 blocks all numbers starting with +4470. Select international blocking, enter one or more prefixes, or do both."
      :required="!international"
      @update:model-value="updatePrefixes"
      @blur="onPrefixBlur"
    />
  </div>
</template>

<style scoped>
.cos-destinations {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.international-option {
  border: 1px solid #cbd5e1;
  border-radius: 0.375rem;
  background: #f8fafc;
  padding: 0.75rem;
}
.international-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
  color: #1e293b;
  cursor: pointer;
}
.cos-help {
  margin-top: 0.5rem;
  color: #475569;
  font-size: 0.875rem;
  line-height: 1.45;
}
.cos-help p {
  margin: 0 0 0.4rem;
}
.cos-help p:last-child {
  margin-bottom: 0;
}
</style>
