<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useSchema } from '@/composables/useSchema'
import { useToastStore } from '@/stores/toast'
import { useFormValidation, validateAll, focusFirstError } from '@/composables/useFormValidation'
import { validateRoutePkey, validateTenant, validateDialplan } from '@/utils/validation'
import { normalizeList } from '@/utils/listResponse'
import RouteEmergencyInfo from '@/components/RouteEmergencyInfo.vue'
import { splitEmergencyNumbers } from '@/utils/emergencyNumbers'
import { loadTenantOptions } from '@/utils/loadTenantOptions'
import { fieldErrors, firstErrorMessage } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import FormSegmentedPill from '@/components/forms/FormSegmentedPill.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import PanelBackLink from '@/components/PanelBackLink.vue'
import { useFleetPosture } from '@/composables/useFleetPosture'
import { useUnsavedForm } from '@/composables/useUnsavedForm'
import { notifyConfigSaved } from '@/utils/commitStatus'

const router = useRouter()
const toast = useToastStore()
const { ensureFetched, applySchemaDefaults } = useSchema()
const { markDirty, beginHydrate, markClean } = useUnsavedForm()
const { loadFleetPosture, hideRoutePaths, posture } = useFleetPosture()

const egressQualifyState = computed(() => String(posture.value?.egress_qualify?.state || 'Unknown'))
const egressQualifyLabel = computed(() => {
  const state = egressQualifyState.value
  const rtt = posture.value?.egress_qualify?.rtt_ms
  if (state === 'Avail' && rtt != null) return `Egress Avail · ${rtt} ms`
  if (state === 'Avail') return 'Egress Avail'
  if (state === 'Unavail') return 'Egress Unavail'
  return 'Egress Unknown'
})
const egressQualifyChipClass = computed(() => {
  const state = egressQualifyState.value
  if (state === 'Avail') return 'list-chip--on'
  if (state === 'Unavail') return 'list-chip--latency-bad'
  return 'list-chip--unknown'
})
const egressQualifyTitle = computed(() => {
  const q = posture.value?.egress_qualify
  return q?.latency || egressQualifyLabel.value
})

const pkey = ref('')
const cluster = ref('default')
const description = ref('')
const cname = ref('')
const active = ref('YES')
const dialplan = ref('')
const path1 = ref('None')
const path2 = ref('None')
const path3 = ref('None')
const path4 = ref('None')
const strategy = ref('hunt')
const error = ref('')
const loading = ref(false)
const tenants = ref([])
const trunks = ref([])
const tenantsLoading = ref(true)
const trunksLoading = ref(true)
const pkeyInput = ref(null)

const pkeyValidation = useFormValidation(pkey, validateRoutePkey)
const clusterValidation = useFormValidation(cluster, validateTenant)
const selectedTenant = computed(
  () =>
    tenants.value.find(
      (row) => row.pkey === cluster.value || row.shortuid === cluster.value || row.id === cluster.value
    ) || null
)
const dialplanValidation = useFormValidation(dialplan, (v) => {
  const t = selectedTenant.value
  const extLen = t?.ext_len != null ? Number(t.ext_len) : 3
  return validateDialplan(v, extLen, t?.serving_country ? splitEmergencyNumbers(t.emergency) : [])
})

const tenantOptions = computed(() => {
  const list = tenants.value.map((t) => t.pkey).filter(Boolean)
  return [...new Set(list)].sort((a, b) => String(a).localeCompare(String(b)))
})

const tenantOptionsForSelect = computed(() => {
  const list = tenantOptions.value
  const cur = cluster.value
  if (cur && !list.includes(cur))
    return [cur, ...list].sort((a, b) => String(a).localeCompare(String(b)))
  return list
})

const trunkPkeys = computed(() => {
  const list = trunks.value.map((t) => t.pkey).filter(Boolean)
  return [...new Set(list)].sort((a, b) => String(a).localeCompare(String(b)))
})

const pathOptions = computed(() => ['None', ...trunkPkeys.value])

async function loadTenants() {
  tenantsLoading.value = true
  try {
    tenants.value = await loadTenantOptions()
  } catch {
    tenants.value = []
  } finally {
    tenantsLoading.value = false
  }
}

async function loadTrunks() {
  trunksLoading.value = true
  try {
    const response = await getApiClient().get('trunks')
    const list = normalizeList(response, 'trunks') || normalizeList(response) || []
    // First cut: only show trunks in the default tenant (TRUNK_ROUTE_MULTITENANCY)
    trunks.value = list.filter((t) => String(t?.cluster ?? '') === 'default')
  } catch {
    trunks.value = []
  } finally {
    trunksLoading.value = false
  }
}

function resetForm() {
  pkey.value = ''
  cluster.value = 'default'
  description.value = ''
  cname.value = ''
  active.value = 'YES'
  dialplan.value = ''
  path1.value = 'None'
  path2.value = 'None'
  path3.value = 'None'
  path4.value = 'None'
  strategy.value = 'hunt'
  pkeyValidation.reset()
  clusterValidation.reset()
  dialplanValidation.reset()
  error.value = ''
}

async function onSubmit(e) {
  e.preventDefault()
  error.value = ''
  const validations = [
    { ...pkeyValidation, fieldId: 'pkey' },
    { ...clusterValidation, fieldId: 'cluster' },
    { ...dialplanValidation, fieldId: 'dialplan' }
  ]
  if (!validateAll(validations)) {
    await nextTick()
    focusFirstError(validations, (id) => {
      if (id === 'pkey' && pkeyInput.value) return pkeyInput.value
      return document.getElementById(id)
    })
    return
  }
  loading.value = true
  try {
    const body = {
      pkey: pkey.value.trim(),
      cluster: cluster.value.trim(),
      active: active.value,
      dialplan: dialplan.value.trim(),
      strategy: strategy.value
    }
    if (description.value.trim()) body.description = description.value.trim()
    if (cname.value.trim()) body.cname = cname.value.trim()
    body.path1 = path1.value && path1.value !== 'None' ? path1.value.trim() : null
    body.path2 = path2.value && path2.value !== 'None' ? path2.value.trim() : null
    body.path3 = path3.value && path3.value !== 'None' ? path3.value.trim() : null
    body.path4 = path4.value && path4.value !== 'None' ? path4.value.trim() : null
    if (hideRoutePaths()) {
      body.path1 = posture.value?.egress_trunk || 'Egress'
      body.path2 = null
      body.path3 = null
      body.path4 = null
    }
    await getApiClient().post('routes', body)
    notifyConfigSaved(toast, `Route ${pkey.value.trim()} created`)
    beginHydrate()
    resetForm()
    await markClean()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (err) {
    const errors = fieldErrors(err)
    if (errors) {
      if (errors.pkey) {
        pkeyValidation.touched.value = true
        pkeyValidation.error.value = Array.isArray(errors.pkey) ? errors.pkey[0] : errors.pkey
      }
      if (errors.cluster) {
        clusterValidation.touched.value = true
        clusterValidation.error.value = Array.isArray(errors.cluster)
          ? errors.cluster[0]
          : errors.cluster
      }
      if (errors.dialplan) {
        dialplanValidation.touched.value = true
        dialplanValidation.error.value = Array.isArray(errors.dialplan)
          ? errors.dialplan[0]
          : errors.dialplan
      }
      await nextTick()
      focusFirstError(
        [
          { ...pkeyValidation, fieldId: 'pkey' },
          { ...clusterValidation, fieldId: 'cluster' },
          { ...dialplanValidation, fieldId: 'dialplan' }
        ],
        (id) => (id === 'pkey' && pkeyInput.value ? pkeyInput.value : document.getElementById(id))
      )
    }
    error.value = firstErrorMessage(err, 'Failed to create route')
  } finally {
    loading.value = false
  }
}

function goBack() {
  window.location.replace(router.resolve({ name: 'routes' }).href)
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    goBack()
  }
}

onMounted(async () => {
  beginHydrate()
  await ensureFetched()
  applySchemaDefaults('routes', { cluster, description, cname, active, strategy })
  await loadFleetPosture({ force: true })
  await loadTenants()
  await loadTrunks()
  if (hideRoutePaths()) {
    path1.value = posture.value?.egress_trunk || 'Egress'
  }
  await markClean()
})
</script>

<template>
  <div class="create-view" @keydown="onKeydown" @input="markDirty" @change="markDirty">
    <PanelBackLink :to="{ name: 'routes' }" label="Routes">
      <h1>Create route</h1>
    </PanelBackLink>

    <form class="form" @submit="onSubmit">
      <p v-if="error" id="route-create-error" class="error" role="alert">{{ error }}</p>

      <div class="actions actions-top">
        <button type="submit" :disabled="loading || tenantsLoading || trunksLoading">
          {{ loading ? 'Creating…' : 'Create' }}
        </button>
        <button type="button" class="secondary" @click="goBack">Cancel</button>
      </div>

      <h2 class="detail-heading">Identity</h2>
      <div class="form-fields">
        <FormField
          id="pkey"
          ref="pkeyInput"
          v-model="pkey"
          label="Route name"
          help-pkey="route"
          type="text"
          placeholder="e.g. sales-ring"
          :error="pkeyValidation.error.value"
          :touched="pkeyValidation.touched.value"
          :required="true"
          @blur="pkeyValidation.onBlur"
        />
        <FormField
          id="description"
          v-model="description"
          label="Description"
          type="text"
          placeholder="Freeform description"
        />
        <FormField
          id="cname"
          v-model="cname"
          label="Common name"
          type="text"
          placeholder="Display name"
        />
      </div>

      <h2 class="detail-heading">Settings</h2>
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
        <FormToggle
          id="active"
          v-model="active"
          label="Active"
          yes-value="YES"
          no-value="NO"
        />
        <FormSegmentedPill
          id="strategy"
          v-model="strategy"
          label="Strategy"
          :options="['hunt', 'balance']"
        />
      </div>

      <h2 class="detail-heading">Dialplan</h2>
      <div class="form-fields">
        <FormField
          id="dialplan"
          v-model="dialplan"
          label="Dialplan"
          type="text"
          placeholder="_XXXXXX"
          :error="dialplanValidation.error.value"
          :touched="dialplanValidation.touched.value"
          :required="true"
          @blur="dialplanValidation.onBlur"
        />
        <RouteEmergencyInfo :tenant="selectedTenant" />
      </div>

      <h2 v-if="!hideRoutePaths()" class="detail-heading">Paths (trunks)</h2>
      <div v-if="!hideRoutePaths()" class="form-fields">
        <FormSelect id="path1" v-model="path1" label="Path 1" :options="pathOptions" />
        <FormSelect id="path2" v-model="path2" label="Path 2" :options="pathOptions" />
        <FormSelect id="path3" v-model="path3" label="Path 3" :options="pathOptions" />
        <FormSelect id="path4" v-model="path4" label="Path 4" :options="pathOptions" />
      </div>
      <p v-else class="fleet-route-note">
        Fleet node: outbound uses fixed <strong>{{ posture?.egress_trunk || 'Egress' }}</strong> trunk to
        {{ posture?.sbc_egress_host || 'SBC' }} — dialplan defines policy only.
        <span
          class="list-chip fleet-egress-chip"
          :class="egressQualifyChipClass"
          :title="egressQualifyTitle"
        >{{ egressQualifyLabel }}</span>
      </p>

      <div class="actions">
        <button type="submit" :disabled="loading || tenantsLoading || trunksLoading">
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
