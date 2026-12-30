<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { getApiClient } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { firstErrorMessage } from '@/utils/formErrors'
import { notifyConfigSaved } from '@/utils/commitStatus'
import { loadServingCountry, countryLabel } from '@/utils/servingCountry'

const emit = defineEmits(['saved'])
const auth = useAuthStore()
const toast = useToastStore()
const data = ref(null)
const choice = ref('')
const draft = ref(null)
const error = ref('')
const saving = ref(false)
const previewing = ref(false)
const custom = reactive({
  name: '',
  dial_code: '',
  national_prefix: '',
  international_prefix: '',
  dialplan: '',
  emergency: ''
})

const customFields = [
  { key: 'name', label: 'Country name', placeholder: 'e.g. Spain' },
  { key: 'dial_code', label: 'Dial code', placeholder: 'e.g. 34' },
  { key: 'national_prefix', label: 'National prefix', placeholder: 'Leave empty if none' },
  { key: 'international_prefix', label: 'International prefix', placeholder: 'e.g. 00' },
  { key: 'dialplan', label: 'Custom outbound patterns', placeholder: 'e.g. _NXXXXXXXX _00XXX.' },
  { key: 'emergency', label: 'Custom emergency numbers', placeholder: 'e.g. 112' }
]
const editable = [
  { key: 'dialplan', label: 'Outbound patterns' },
  { key: 'transform', label: 'Outbound transform' },
  { key: 'inbound_transform', label: 'Suggested inbound transform' },
  { key: 'emergency', label: 'Emergency numbers' }
]
const canEdit = computed(() => auth.isAdmin && data.value?.state === 'pending')

async function load() {
  try {
    data.value = await loadServingCountry()
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to load serving country')
  }
}

function selectCountry() {
  error.value = ''
  const preset = data.value?.presets?.find((p) => p.country === choice.value)
  draft.value = preset ? { ...preset } : null
}

function customChanged() {
  draft.value = null
}

async function previewCustom() {
  error.value = ''
  previewing.value = true
  try {
    const result = await getApiClient().post('serving-country/preview', {
      country: 'CUSTOM',
      settings: { ...custom }
    })
    draft.value = { ...result.config }
  } catch (err) {
    error.value = firstErrorMessage(err, 'Check the custom country settings')
  } finally {
    previewing.value = false
  }
}

async function save() {
  if (!draft.value) return
  error.value = ''
  saving.value = true
  try {
    const settings = choice.value === 'CUSTOM' ? { ...custom } : {}
    for (const f of editable) settings[f.key] = draft.value[f.key] ?? ''
    await getApiClient().post('serving-country', { country: choice.value, settings })
    notifyConfigSaved(toast, 'Serving country saved')
    await load()
    emit('saved')
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to save serving country')
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <section
    v-if="error || (data && data.state !== 'legacy')"
    class="country-panel"
    aria-labelledby="serving-country-heading"
  >
    <h2 id="serving-country-heading" class="detail-heading">Serving country</h2>
    <p v-if="error" class="country-error" role="alert">{{ error }}</p>

    <template v-if="data?.state === 'selected'">
      <p class="country-current">
        <strong>{{ countryLabel(data.config) }}</strong>
      </p>
      <dl class="country-summary">
        <dt>National prefix</dt>
        <dd>{{ data.config.national_prefix || 'None' }}</dd>
        <dt>International prefix</dt>
        <dd>{{ data.config.international_prefix }}</dd>
        <dt>Initial outbound patterns</dt>
        <dd>
          <code>{{ data.config.dialplan }}</code>
        </dd>
        <dt>Initial outbound transform</dt>
        <dd>
          <code>{{ data.config.transform }}</code>
        </dd>
        <dt>Initial emergency numbers</dt>
        <dd>{{ data.config.emergency }}</dd>
      </dl>
      <p class="country-note">
        These are the initial country settings. New tenants use this country. Edit current values in
        the instance, tenant, route, and trunk settings.
      </p>
    </template>

    <template v-else-if="data?.state === 'pending'">
      <p>Choose the country this PBX serves before creating tenants.</p>
      <div v-if="canEdit" class="country-fields">
        <label for="serving-country-choice">Country</label>
        <select
          id="serving-country-choice"
          v-model="choice"
          :disabled="saving || previewing"
          @change="selectCountry"
        >
          <option value="">Select a country</option>
          <option v-for="p in data.presets" :key="p.country" :value="p.country">
            {{ p.name }} ({{ p.country }}, +{{ p.dial_code }})
          </option>
          <option value="CUSTOM">Custom</option>
        </select>

        <template v-if="choice === 'CUSTOM'">
          <template v-for="f in customFields" :key="f.key">
            <label :for="`custom-country-${f.key}`">{{ f.label }}</label>
            <input
              :id="`custom-country-${f.key}`"
              v-model="custom[f.key]"
              type="text"
              :placeholder="f.placeholder"
              :disabled="saving || previewing"
              @input="customChanged"
            />
          </template>
          <div class="country-actions">
            <button
              type="button"
              class="btn btn-secondary"
              :disabled="saving || previewing"
              @click="previewCustom"
            >
              {{ previewing ? 'Checking…' : 'Preview custom country' }}
            </button>
          </div>
        </template>

        <template v-if="draft">
          <p class="country-note country-wide">
            Review these starting values. Language and timezone remain unchanged.
          </p>
          <template v-for="f in editable" :key="f.key">
            <label :for="`country-${f.key}`">{{ f.label }}</label>
            <input :id="`country-${f.key}`" v-model="draft[f.key]" type="text" :disabled="saving" />
          </template>
          <div class="country-actions">
            <button
              type="button"
              class="btn btn-primary"
              :disabled="saving || previewing"
              @click="save"
            >
              {{ saving ? 'Saving…' : 'Save serving country' }}
            </button>
          </div>
        </template>
      </div>
    </template>
  </section>
</template>

<style scoped>
.country-panel {
  margin: 1.25rem 0;
  padding: 1rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.5rem;
}
.country-fields,
.country-summary {
  display: grid;
  grid-template-columns: minmax(9rem, 13rem) minmax(0, 1fr);
  gap: 0.65rem 1rem;
  align-items: center;
}
.country-fields input,
.country-fields select {
  width: 100%;
  box-sizing: border-box;
  padding: 0.5rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.375rem;
  font: inherit;
}
.country-summary dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.country-actions,
.country-wide {
  grid-column: 1 / -1;
}
.country-note {
  color: #475569;
  font-size: 0.875rem;
}
.country-error {
  color: #dc2626;
}
.country-panel h2 {
  margin: 0 0 0.75rem;
}
.country-panel p {
  margin: 0 0 0.75rem;
}
.country-panel .country-wide {
  margin: 0.5rem 0 0;
}
.country-panel .country-summary {
  margin: 0 0 0.75rem;
}
.country-panel > .country-note:last-child {
  margin-bottom: 0;
}
.btn {
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  font-weight: 500;
  cursor: pointer;
}
.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn-primary {
  background-color: #2563eb;
  color: white;
  border: none;
}
.btn-primary:hover:not(:disabled) {
  background-color: #1d4ed8;
}
.btn-secondary {
  background-color: white;
  color: #475569;
  border: 1px solid #cbd5e1;
}
.btn-secondary:hover:not(:disabled) {
  background-color: #f8fafc;
}
.country-panel {
  container-type: inline-size;
}
@container (max-width: 480px) {
  .country-fields,
  .country-summary {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.35rem;
  }
  .country-fields input,
  .country-fields select {
    margin-bottom: 0.4rem;
  }
}
@media (max-width: 600px) {
  .country-fields,
  .country-summary {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.35rem;
  }
  .country-fields input,
  .country-fields select {
    margin-bottom: 0.4rem;
  }
}
</style>
