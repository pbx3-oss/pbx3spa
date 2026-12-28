<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { getApiClient } from '@/api/client'
import { useToastStore } from '@/stores/toast'
import { firstErrorMessage } from '@/utils/formErrors'
import { notifyConfigSaved } from '@/utils/commitStatus'
import { countryLabel } from '@/utils/servingCountry'
import { useUnsavedFormStore } from '@/stores/unsavedForm'

const props = defineProps({
  tenant: { type: String, required: true },
  fleet: { type: Boolean, default: false },
  // Fleet mode supplies its own transport through the gatekeeper.
  fleetApi: { type: Object, default: null }
})
const emit = defineEmits(['saved'])
const toast = useToastStore()
const unsaved = useUnsavedFormStore()

const data = ref(null)
const editing = ref(false)
const choice = ref('')
const preview = ref(null)
const selected = ref([])
const error = ref('')
const busy = ref(false)
const advanced = ref(false)
const overrides = reactive({})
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
const presetFields = [
  { key: 'dialplan', label: 'Outbound patterns' },
  { key: 'transform', label: 'Outbound transform' },
  { key: 'inbound_transform', label: 'Inbound transform' },
  { key: 'emergency', label: 'Emergency numbers' }
]
const categories = {
  routes: 'Routes',
  transforms: 'Transforms',
  cos: 'Class of Service',
  emergency: 'Emergency numbers',
  forwarding: 'Forwarding destinations',
  instance: 'Instance defaults'
}
const actions = {
  upgrade: 'Upgrade',
  assign: 'Country assigned',
  change: 'Country changed',
  import: 'Imported'
}

const base = computed(() => `serving-country/tenants/${encodeURIComponent(props.tenant)}`)
const preset = computed(() => data.value?.presets?.find((p) => p.country === choice.value) || null)
const blocked = computed(() => preview.value?.sbc && !preview.value.sbc.ok)
let generation = 0

async function load() {
  const current = ++generation
  try {
    const result = props.fleetApi
      ? await props.fleetApi.show()
      : await getApiClient().get(base.value)
    if (current !== generation) return
    data.value = result && typeof result === 'object' && 'serving_country' in result ? result : null
  } catch (err) {
    if (current !== generation) return
    data.value = null
    if (err?.status !== 404) {
      error.value = firstErrorMessage(err, 'Failed to load tenant serving country')
    }
  }
}

function resetPreview() {
  preview.value = null
  selected.value = []
}

function selectCountry() {
  error.value = ''
  resetPreview()
  advanced.value = false
  for (const key of Object.keys(overrides)) delete overrides[key]
  if (preset.value) {
    for (const f of presetFields) overrides[f.key] = preset.value[f.key] ?? ''
  }
}

function start() {
  error.value = ''
  if (!props.fleetApi && unsaved.dirty) {
    error.value = 'Save or discard the tenant form changes before changing the country.'
    return
  }
  editing.value = true
  choice.value = ''
  resetPreview()
}

function cancel() {
  editing.value = false
  error.value = ''
  resetPreview()
}

function payload() {
  let settings = {}
  if (choice.value === 'CUSTOM') {
    settings = { ...custom }
  } else if (preset.value) {
    for (const f of presetFields) {
      if ((overrides[f.key] ?? '') !== (preset.value[f.key] ?? '')) {
        settings[f.key] = overrides[f.key] ?? ''
      }
    }
  }
  return { country: choice.value, settings }
}

async function showPreview() {
  if (!choice.value) return
  busy.value = true
  error.value = ''
  resetPreview()
  try {
    const body = payload()
    const result = props.fleetApi
      ? await props.fleetApi.preview(body)
      : await getApiClient().post(`${base.value}/preview`, body)
    preview.value = result
    selected.value = result.changes.filter((c) => c.default_apply).map((c) => c.id)
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to preview country change')
  } finally {
    busy.value = false
  }
}

async function save() {
  if (!preview.value || blocked.value) return
  if (!props.fleetApi && unsaved.dirty) {
    error.value = 'Save or discard the tenant form changes before changing the country.'
    return
  }
  busy.value = true
  error.value = ''
  try {
    const body = {
      ...payload(),
      preview_token: preview.value.preview_token,
      accept: [...selected.value]
    }
    const result = props.fleetApi
      ? await props.fleetApi.save(body)
      : await getApiClient().put(base.value, body)
    editing.value = false
    resetPreview()
    if (props.fleetApi) {
      toast.show('Tenant serving country saved')
    } else {
      notifyConfigSaved(toast, 'Tenant serving country saved')
    }
    await load()
    emit('saved', result)
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to save tenant serving country')
    if (err?.status === 409 || err?.status === 502) {
      resetPreview()
      await load()
    }
  } finally {
    busy.value = false
  }
}

function display(value, change) {
  if (value === null || value === undefined || value === '') {
    return change?.id === 'tenant:transform' ? 'Use trunk transform' : '(empty)'
  }
  return value
}

watch(
  () => props.tenant,
  () => {
    editing.value = false
    error.value = ''
    data.value = null
    resetPreview()
    load()
  },
  { immediate: true }
)
</script>

<template>
  <section
    v-if="data || error"
    id="tenant-serving-country"
    class="tenant-country"
    aria-labelledby="tenant-serving-country-heading"
    @input.stop
    @change.stop
  >
    <h2 id="tenant-serving-country-heading" class="detail-heading">Tenant serving country</h2>
    <p v-if="error" class="tc-error" role="alert">{{ error }}</p>

    <template v-if="data">
      <p v-if="data.config">
        <strong>{{ countryLabel(data.config) }}</strong>
      </p>
      <div v-else class="tc-notice" role="status">
        This tenant has no serving country.
        <template v-if="data.countrycode">Current dial code: +{{ data.countrycode }}.</template>
        <template v-if="data.can_edit">
          Choose the country this tenant serves. Its existing settings remain in use until then.
        </template>
      </div>
      <p v-if="data.can_edit && data.outbound_transform" class="tc-note">
        Tenant outbound transform: <code>{{ data.outbound_transform }}</code>
      </p>

      <template v-if="data.can_edit">
        <p v-if="!data.available" class="tc-note">
          Upgrade the instance database to change this tenant's country.
        </p>
        <button v-else-if="!editing" type="button" class="tc-btn" @click="start">
          {{ data.serving_country ? 'Change country' : 'Choose country' }}
        </button>
      </template>

      <div v-if="editing" class="tc-editor">
        <div class="tc-fields">
          <label for="tenant-country-choice">New country</label>
          <select
            id="tenant-country-choice"
            v-model="choice"
            :disabled="busy"
            @change="selectCountry"
          >
            <option value="">Select a country</option>
            <option
              v-for="p in data.presets"
              :key="p.country"
              :value="p.country"
              :disabled="p.country === data.serving_country"
            >
              {{ p.name }} ({{ p.country }}, +{{ p.dial_code }})
            </option>
            <option value="CUSTOM">Custom</option>
          </select>

          <template v-if="choice === 'CUSTOM'">
            <template v-for="f in customFields" :key="f.key">
              <label :for="`tenant-custom-${f.key}`">{{ f.label }}</label>
              <input
                :id="`tenant-custom-${f.key}`"
                v-model="custom[f.key]"
                type="text"
                :placeholder="f.placeholder"
                :disabled="busy"
                @input="resetPreview"
              />
            </template>
          </template>
        </div>

        <div v-if="preset" class="tc-advanced">
          <button
            type="button"
            class="tc-link"
            :aria-expanded="advanced"
            @click="advanced = !advanced"
          >
            {{ advanced ? 'Hide preset settings' : 'Adjust preset settings' }}
          </button>
          <div v-if="advanced" class="tc-fields">
            <template v-for="f in presetFields" :key="f.key">
              <label :for="`tenant-preset-${f.key}`">{{ f.label }}</label>
              <input
                :id="`tenant-preset-${f.key}`"
                v-model="overrides[f.key]"
                type="text"
                :disabled="busy"
                @input="resetPreview"
              />
            </template>
          </div>
        </div>

        <div v-if="preview" class="tc-preview">
          <h3>Proposed changes to {{ countryLabel(preview.config) }}</h3>
          <p v-if="preview.initial_assignment" class="tc-note">
            Existing settings are preserved by default. Select any changes you want to apply.
          </p>
          <p v-else class="tc-note">
            Selected changes will be applied. Clear a checkbox to keep the current value. Customized
            settings are preserved unless you select them.
          </p>
          <div v-if="preview.changes.length" class="tc-table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Apply</th>
                  <th scope="col">Setting</th>
                  <th scope="col">Current</th>
                  <th scope="col">Proposed</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in preview.changes" :key="c.id">
                  <td>
                    <input
                      :id="`tenant-country-change-${c.id}`"
                      v-model="selected"
                      type="checkbox"
                      :value="c.id"
                      :aria-label="`Apply ${c.label}`"
                      :disabled="busy"
                    />
                  </td>
                  <td>
                    <label :for="`tenant-country-change-${c.id}`"
                      ><strong>{{ c.label }}</strong></label
                    >
                    <div class="tc-note">
                      {{ categories[c.category] || c.category }}
                      <span v-if="c.customized && c.category !== 'instance'"> · Customized</span>
                    </div>
                    <div v-if="c.note" class="tc-note">{{ c.note }}</div>
                  </td>
                  <td>
                    <code>{{ display(c.before, c) }}</code>
                  </td>
                  <td>
                    <code>{{ display(c.after, c) }}</code>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else>No existing settings need to change.</p>
          <div v-if="blocked" class="tc-error" role="alert">
            <p v-for="e in preview.sbc.errors" :key="e">{{ e }}</p>
          </div>
          <ul v-if="preview.warnings?.length" class="tc-warnings">
            <li v-for="w in preview.warnings" :key="w">{{ w }}</li>
          </ul>
        </div>

        <div class="tc-actions">
          <button type="button" class="tc-btn" :disabled="busy || !choice" @click="showPreview">
            {{ preview ? 'Refresh preview' : 'Preview changes' }}
          </button>
          <button
            v-if="preview"
            type="button"
            class="tc-btn tc-primary"
            :disabled="busy || blocked"
            @click="save"
          >
            Save country change
          </button>
          <button type="button" class="tc-btn" :disabled="busy" @click="cancel">Cancel</button>
        </div>
      </div>

      <details v-if="data.can_edit && data.history?.length" class="tc-history">
        <summary>Country history ({{ data.history.length }})</summary>
        <ul>
          <li v-for="h in data.history" :key="h.id">
            <time :datetime="h.created_at">{{ h.created_at }}</time>
            — {{ actions[h.action] || h.action }}:
            <template v-if="h.from_country">{{ h.from_country }} → </template>
            {{ h.to_country }} by {{ h.actor }}
            <div v-if="h.details?.applied?.length" class="tc-note">
              Applied: {{ h.details.applied.map((c) => c.label).join(', ') }}
            </div>
            <div
              v-if="Array.isArray(h.details?.preserved) && h.details.preserved.length"
              class="tc-note"
            >
              Preserved: {{ h.details.preserved.map((c) => c.label).join(', ') }}
            </div>
          </li>
        </ul>
      </details>
    </template>
  </section>
</template>

<style scoped>
.tenant-country {
  margin: 1.25rem 0;
  padding: 1rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.5rem;
}
.tenant-country h2 {
  margin: 0 0 0.75rem;
}
.tenant-country h3 {
  margin: 0 0 0.5rem;
  font-size: 1rem;
}
.tenant-country p {
  margin: 0 0 0.75rem;
}
.tc-fields {
  display: grid;
  grid-template-columns: minmax(9rem, 13rem) minmax(0, 1fr);
  gap: 0.65rem 1rem;
  align-items: center;
  margin-top: 0.75rem;
}
.tc-fields input,
.tc-fields select {
  width: 100%;
  box-sizing: border-box;
  padding: 0.5rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.375rem;
  font: inherit;
}
.tc-advanced,
.tc-preview,
.tc-history {
  margin-top: 1rem;
}
.tc-table-wrap {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}
th,
td {
  padding: 0.5rem;
  border-bottom: 1px solid #e2e8f0;
  text-align: left;
  vertical-align: top;
}
code {
  overflow-wrap: anywhere;
}
.tenant-country .tc-note,
.tc-note {
  color: #475569;
  font-size: 0.875rem;
}
td .tc-note {
  margin-top: 0.2rem;
}
.tc-error {
  color: #dc2626;
}
.tc-notice {
  margin-bottom: 0.75rem;
  padding: 0.75rem;
  border: 1px solid #f59e0b;
  background: #fffbeb;
  color: #78350f;
  border-radius: 0.375rem;
}
.tc-warnings {
  margin: 0.75rem 0 0;
  padding-left: 1.25rem;
  color: #78350f;
  font-size: 0.875rem;
}
.tc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1rem;
}
.tc-btn {
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  font-weight: 500;
  cursor: pointer;
  background: white;
  color: #475569;
  border: 1px solid #cbd5e1;
}
.tc-primary {
  background: #2563eb;
  color: white;
  border-color: #2563eb;
}
.tc-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.tc-link {
  background: none;
  border: none;
  padding: 0;
  color: #2563eb;
  cursor: pointer;
  font: inherit;
}
.tc-history summary {
  cursor: pointer;
}
.tc-history li {
  margin-top: 0.5rem;
}
@media (max-width: 600px) {
  .tc-fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
