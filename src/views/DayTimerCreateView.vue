<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useSchema } from '@/composables/useSchema'
import { useToastStore } from '@/stores/toast'
import { useFormValidation } from '@/composables/useFormValidation'
import {
  validateTenant,
  COMMON_SCHEDULE_MODES,
  validateScheduleMode,
  validateSchedulePriority,
  validateDayOfWeek,
  normalizeDayOfWeek,
  dayOfWeekLabel
} from '@/utils/validation'
import { refreshCommitStatusUi } from '@/utils/commitStatus'
import { normalizeList } from '@/utils/listResponse'
import { loadTenantOptions } from '@/utils/loadTenantOptions'
import { fieldErrors, firstErrorMessage } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import PanelBackLink from '@/components/PanelBackLink.vue'
import { useUnsavedForm } from '@/composables/useUnsavedForm'

const router = useRouter()
const toast = useToastStore()
const { ensureFetched, applySchemaDefaults } = useSchema()
const { markDirty, beginHydrate, markClean } = useUnsavedForm()
const description = ref('')
const cluster = ref('default')
const mode = ref('closed')
const priority = ref(0)
const dayofweek = ref('*')
const month = ref('*')
const datemonth = ref('*')
const allday = ref('NO')
const startTime = ref('09:00')
const endTime = ref('17:00')
const tenants = ref([])
const routeProfiles = ref([])
const daytimersForSuggest = ref([])
const tenantsLoading = ref(true)
const error = ref('')
const loading = ref(false)

const clusterValidation = useFormValidation(cluster, validateTenant)

const dayOfWeekOptions = [
  { value: '*', label: 'Every day' },
  { value: 'mon-fri', label: 'Mon–Fri' },
  { value: 'mon-thu', label: 'Mon–Thu' },
  { value: 'tue-fri', label: 'Tue–Fri' },
  { value: 'sat-sun', label: 'Sat–Sun' },
  { value: 'mon', label: 'mon' },
  { value: 'tue', label: 'tue' },
  { value: 'wed', label: 'wed' },
  { value: 'thu', label: 'thu' },
  { value: 'fri', label: 'fri' },
  { value: 'sat', label: 'sat' },
  { value: 'sun', label: 'sun' }
]

const tenantShortuidToPkey = computed(() => {
  const map = {}
  for (const t of tenants.value) {
    if (t.shortuid) map[String(t.shortuid)] = t.pkey
    if (t.pkey) map[String(t.pkey)] = t.pkey
  }
  return map
})

const tenantPkeyToShortuid = computed(() => {
  const map = {}
  for (const t of tenants.value) {
    if (t.shortuid == null) continue
    const su = String(t.shortuid)
    map[su] = su
    if (t.pkey != null) map[String(t.pkey)] = su
  }
  return map
})

const monthOptions = [
  { value: '*', label: 'Any month' },
  { value: 'jan', label: 'January' },
  { value: 'feb', label: 'February' },
  { value: 'mar', label: 'March' },
  { value: 'apr', label: 'April' },
  { value: 'may', label: 'May' },
  { value: 'jun', label: 'June' },
  { value: 'jul', label: 'July' },
  { value: 'aug', label: 'August' },
  { value: 'sep', label: 'September' },
  { value: 'oct', label: 'October' },
  { value: 'nov', label: 'November' },
  { value: 'dec', label: 'December' }
]
const dateOfMonthOptions = [
  { value: '*', label: 'Any date' },
  ...Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))
]

const dayOfWeekOptionsForSelect = computed(() => {
  const cur = normalizeDayOfWeek(dayofweek.value)
  const opts = [...dayOfWeekOptions]
  if (cur && !opts.some((o) => o.value === cur)) {
    opts.push({ value: cur, label: dayOfWeekLabel(cur) })
  }
  return opts
})

const modeSuggestions = computed(() => {
  const seen = new Set(COMMON_SCHEDULE_MODES)
  const clusterVal = cluster.value
  const clusterSu = tenantPkeyToShortuid.value[String(clusterVal)] ?? String(clusterVal)
  for (const p of routeProfiles.value) {
    const pTenant = tenantShortuidToPkey.value[String(p.cluster)] ?? p.cluster
    if (
      String(p.cluster) !== String(clusterVal) &&
      String(p.cluster) !== String(clusterSu) &&
      String(pTenant) !== String(clusterVal)
    ) {
      continue
    }
    for (const l of Array.isArray(p.lines) ? p.lines : []) {
      const m = String(l?.mode ?? '')
        .trim()
        .toLowerCase()
      if (m) seen.add(m)
    }
  }
  for (const d of daytimersForSuggest.value) {
    const dTenant = tenantShortuidToPkey.value[String(d.cluster)] ?? d.cluster
    if (
      String(d.cluster) !== String(clusterVal) &&
      String(d.cluster) !== String(clusterSu) &&
      String(dTenant) !== String(clusterVal)
    ) {
      continue
    }
    const m = String(d?.mode ?? '')
      .trim()
      .toLowerCase()
    if (m) seen.add(m)
  }
  const cur = String(mode.value || '')
    .trim()
    .toLowerCase()
  if (cur) seen.add(cur)
  return [...seen].sort((a, b) => a.localeCompare(b))
})

const tenantOptionsForSelect = computed(() => {
  const list = tenants.value.map((t) => t.pkey).filter(Boolean)
  const unique = [...new Set(list)].sort((a, b) => String(a).localeCompare(String(b)))
  const cur = cluster.value
  if (cur && !unique.includes(cur))
    return [cur, ...unique].sort((a, b) => String(a).localeCompare(String(b)))
  return unique
})

const HHMM_REGEX = /^(2[0-3]|[01][0-9]):([0-5][0-9])$/

function normalizeMode() {
  mode.value = String(mode.value || '')
    .trim()
    .toLowerCase()
}

function buildTimespan() {
  if (allday.value === 'YES') return '*'
  const s = (startTime.value || '').trim()
  const e = (endTime.value || '').trim()
  if (!s && !e) return '*'
  return `${s || '*'}-${e || '*'}`
}

function validateTimespan() {
  if (allday.value === 'YES') return null
  const s = (startTime.value || '').trim()
  const e = (endTime.value || '').trim()
  if (!s) return 'Start time is required when not all day'
  if (!e) return 'End time is required when not all day'
  if (!HHMM_REGEX.test(s)) return 'Start time must be HH:MM (e.g. 09:00)'
  if (!HHMM_REGEX.test(e)) return 'End time must be HH:MM (e.g. 17:00)'
  return null
}

async function loadTenants() {
  tenantsLoading.value = true
  try {
    tenants.value = await loadTenantOptions()
    if (tenants.value.length && !cluster.value) {
      const first = tenants.value.find((t) => t.pkey === 'default')?.pkey ?? tenants.value[0]?.pkey
      if (first) cluster.value = first
    }
  } catch {
    tenants.value = []
  } finally {
    tenantsLoading.value = false
  }
}

async function fetchModeSuggestionSources() {
  try {
    const [profileResponse, daytimerResponse] = await Promise.all([
      getApiClient().get('routeprofiles'),
      getApiClient().get('daytimers')
    ])
    routeProfiles.value =
      normalizeList(profileResponse, 'routeprofiles') || normalizeList(profileResponse) || []
    daytimersForSuggest.value =
      normalizeList(daytimerResponse, 'daytimers') || normalizeList(daytimerResponse) || []
  } catch {
    routeProfiles.value = []
    daytimersForSuggest.value = []
  }
}

onMounted(async () => {
  beginHydrate()
  await ensureFetched()
  applySchemaDefaults('daytimers', {
    cluster,
    description
  })
  await loadTenants()
  await fetchModeSuggestionSources()
  await markClean()
})

function goBack() {
  router.push({ name: 'daytimers' })
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    goBack()
  }
}

async function onSubmit(e) {
  e.preventDefault()
  error.value = ''

  if (!clusterValidation.validate()) {
    await nextTick()
    const el = document.getElementById('cluster')
    if (el) el.focus()
    return
  }

  const tsErr = validateTimespan()
  if (tsErr) {
    error.value = tsErr
    return
  }

  normalizeMode()
  dayofweek.value = normalizeDayOfWeek(dayofweek.value)
  const dowErr = validateDayOfWeek(dayofweek.value)
  if (dowErr) {
    error.value = dowErr
    return
  }
  const modeErr = validateScheduleMode(mode.value)
  if (modeErr) {
    error.value = modeErr
    return
  }
  const priErr = validateSchedulePriority(priority.value, { allowEmpty: false })
  if (priErr) {
    error.value = priErr
    return
  }

  loading.value = true
  try {
    const body = {
      description: description.value.trim() || null,
      cluster: cluster.value.trim(),
      dayofweek: normalizeDayOfWeek(dayofweek.value),
      month: month.value || '*',
      datemonth: datemonth.value || '*',
      timespan: buildTimespan(),
      mode: mode.value,
      priority: Number(priority.value)
    }
    const created = await getApiClient().post('daytimers', body)
    toast.show('Day timer created')
    refreshCommitStatusUi()
    if (created?.shortuid) {
      router.push({ name: 'daytimer-detail', params: { shortuid: created.shortuid } })
    } else {
      goBack()
    }
  } catch (err) {
    const errors = fieldErrors(err)
    if (errors) {
      if (errors.cluster) {
        clusterValidation.touched.value = true
        clusterValidation.error.value = Array.isArray(errors.cluster)
          ? errors.cluster[0]
          : errors.cluster
      }
      await nextTick()
      const el = document.getElementById('cluster')
      if (el) el.focus()
    }
    if (!errors) error.value = firstErrorMessage(err, 'Failed to create Day timer')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="create-view" @keydown="onKeydown" @input="markDirty" @change="markDirty">
    <PanelBackLink :to="{ name: 'daytimers' }" label="Day Timers">
      <h1>Create Day timer</h1>
    </PanelBackLink>

    <form class="form" @submit="onSubmit">
      <p v-if="error" id="daytimer-create-error" class="error" role="alert">{{ error }}</p>

      <div class="actions actions-top">
        <button type="submit" :disabled="loading || tenantsLoading">
          {{ loading ? 'Creating…' : 'Create' }}
        </button>
        <button type="button" class="secondary" @click="goBack">Cancel</button>
      </div>

      <h2 class="detail-heading">Rule</h2>
      <div class="form-fields">
        <FormSelect
          id="cluster"
          v-model="cluster"
          label="Tenant"
          :options="tenantOptionsForSelect"
          :error="clusterValidation.error.value"
          :touched="clusterValidation.touched.value"
          :required="true"
          :loading="tenantsLoading"
          @blur="clusterValidation.onBlur"
        />
        <FormField
          id="description"
          v-model="description"
          label="Description"
          type="text"
          placeholder="e.g. Office hours"
        />
        <FormField
          id="mode"
          v-model="mode"
          label="Mode when matched"
          help-pkey="mode"
          type="text"
          placeholder="e.g. lunch or evening"
          list="daytimer-mode-suggestions"
          hint="Presets and modes already used on this tenant. Type a new mode anytime (same string on the route profile)."
          @blur="normalizeMode"
        />
        <datalist id="daytimer-mode-suggestions">
          <option v-for="m in modeSuggestions" :key="m" :value="m" />
        </datalist>
        <FormField
          id="priority"
          v-model="priority"
          label="Priority (higher wins)"
          help-pkey="priority"
          type="number"
          min="0"
          max="9999"
        />
        <FormSelect
          id="dayofweek"
          v-model="dayofweek"
          label="Day of week"
          help-pkey="dayofweek"
          :options="dayOfWeekOptionsForSelect"
        />
        <FormSelect
          id="month"
          v-model="month"
          label="Month"
          help-pkey="month"
          :options="monthOptions"
        />
        <FormSelect
          id="datemonth"
          v-model="datemonth"
          label="Date"
          help-pkey="datemonth"
          :options="dateOfMonthOptions"
        />
        <FormToggle
          id="allday"
          v-model="allday"
          label="All day"
          help-pkey="allday"
          yes-value="YES"
          no-value="NO"
        />
        <template v-if="allday === 'NO'">
          <FormField
            id="start"
            v-model="startTime"
            label="Start time"
            help-pkey="start"
            type="text"
            placeholder="HH:MM e.g. 09:00"
          />
          <FormField
            id="end"
            v-model="endTime"
            label="End time"
            help-pkey="end"
            type="text"
            placeholder="HH:MM e.g. 17:00"
          />
        </template>
      </div>

      <div class="actions">
        <button type="submit" :disabled="loading || tenantsLoading">
          {{ loading ? 'Creating…' : 'Create' }}
        </button>
        <button type="button" class="secondary" @click="goBack">Cancel</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.create-view {
  max-width: 52rem;
}
.form {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.detail-heading {
  font-size: 1rem;
  font-weight: 600;
  color: #334155;
  margin: 1.5rem 0 0.5rem 0;
}
.detail-heading:first-of-type {
  margin-top: 0;
}
.form-fields {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin-top: 0.5rem;
}
.error {
  color: #dc2626;
  font-size: 0.875rem;
  margin: 0;
}
.actions {
  display: flex;
  gap: 0.75rem;
  margin-top: 0.25rem;
}
.actions-top {
  margin-top: 0;
}
.actions button {
  padding: 0.5rem 1rem;
  font-size: 0.9375rem;
  font-weight: 500;
  border-radius: 0.375rem;
  cursor: pointer;
}
.actions button[type='submit'] {
  color: #fff;
  background: #2563eb;
  border: none;
}
.actions button[type='submit']:hover:not(:disabled) {
  background: #1d4ed8;
}
.actions button[type='submit']:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}
.actions button.secondary {
  color: #64748b;
  background: transparent;
  border: 1px solid #e2e8f0;
}
.actions button.secondary:hover {
  background: #f1f5f9;
}
</style>
