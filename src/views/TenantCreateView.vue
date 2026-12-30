<script setup>
import { ref, reactive, toRef, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { useSchema } from '@/composables/useSchema'
import { useToastStore } from '@/stores/toast'
import { useFormValidation, validateAll, focusFirstError } from '@/composables/useFormValidation'
import { validateTenantPkey, validateExtLen } from '@/utils/validation'
import {
  ADVANCED_FIELDS,
  CALL_CONTROL_FIELDS,
  CALL_RECORDING_FIELDS,
  TIMERS_FIELDS,
  CLUSTER_CREATE_DEFAULTS,
  buildAdvancedPayload,
  buildCallControlPayload,
  buildCallRecordingPayload,
  buildTimersPayload,
  buildInitialFormAdvanced,
  buildInitialFormCallControl,
  buildInitialFormCallRecording,
  buildInitialFormTimers,
  parseNum
} from '@/constants/tenantAdvanced'
import { notifyConfigSaved } from '@/utils/commitStatus'
import { fieldErrors } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import FormSegmentedPill from '@/components/forms/FormSegmentedPill.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import FormReadonly from '@/components/forms/FormReadonly.vue'
import PanelBackLink from '@/components/PanelBackLink.vue'
import { useFleetPosture } from '@/composables/useFleetPosture'
import { useUnsavedForm } from '@/composables/useUnsavedForm'
import { loadServingCountry, countryLabel } from '@/utils/servingCountry'
import CountryCallWarnings from '@/components/CountryCallWarnings.vue'
import TenantEmergencyField from '@/components/TenantEmergencyField.vue'
import { emergencyNumbersError } from '@/utils/emergencyNumbers'

const router = useRouter()
const toast = useToastStore()
const auth = useAuthStore()
const { ensureFetched, applySchemaDefaults } = useSchema()
const { markDirty, beginHydrate, markClean } = useUnsavedForm()
const { loadFleetPosture, isFleetNode, error: fleetPostureError } = useFleetPosture()
const pkey = ref('')
const description = ref('')
const clusterclid = ref('')
const localarea = ref(CLUSTER_CREATE_DEFAULTS.localarea ?? '')
const localdplan = ref(CLUSTER_CREATE_DEFAULTS.localdplan ?? '')
const extLen = ref(String(CLUSTER_CREATE_DEFAULTS.ext_len ?? '3'))
const maxin = ref(String(CLUSTER_CREATE_DEFAULTS.maxin ?? '30'))
const maxout = ref(String(CLUSTER_CREATE_DEFAULTS.maxout ?? '30'))
const active = ref('YES')
const error = ref('')
const loading = ref(false)
const pkeyInput = ref(null)
/** Instance `globals.domain`; used with server-assigned tenant shortuid for domain/fqdn on create. */
const globalsDomain = ref('')
const globalsFetchDone = ref(false)
const fleetBlocked = ref(false)
const servingCountry = ref(null)
const countryReady = ref(false)
const countryBlocked = computed(() => !countryReady.value || servingCountry.value?.state === 'pending')

function applyCountryDefaults() {
  const c = servingCountry.value?.config
  if (servingCountry.value?.state === 'selected' && c) {
    formAdvanced.countrycode = String(c.dial_code)
    formAdvanced.emergency = c.emergency
  } else if (countryBlocked.value) {
    formAdvanced.countrycode = ''
    formAdvanced.emergency = ''
  }
}

const autoDomainFqdnPattern = computed(() => {
  const d = globalsDomain.value
  if (!d) return ''
  return `<tenant UID>.${d}`
})

// Field-level validation (refs declared before composable)
const pkeyValidation = useFormValidation(pkey, validateTenantPkey)
const extLenValidation = useFormValidation(extLen, validateExtLen)

const formAdvanced = reactive(buildInitialFormAdvanced())
const formTimers = reactive(buildInitialFormTimers())
const formCallRecording = reactive(buildInitialFormCallRecording())
const formCallControl = reactive(buildInitialFormCallControl())

function resetForm() {
  pkey.value = ''
  description.value = ''
  clusterclid.value = ''
  localarea.value = CLUSTER_CREATE_DEFAULTS.localarea ?? ''
  localdplan.value = CLUSTER_CREATE_DEFAULTS.localdplan ?? ''
  extLen.value = String(CLUSTER_CREATE_DEFAULTS.ext_len ?? '3')
  maxin.value = String(CLUSTER_CREATE_DEFAULTS.maxin ?? '30')
  maxout.value = String(CLUSTER_CREATE_DEFAULTS.maxout ?? '30')
  active.value = 'YES'
  Object.assign(formAdvanced, buildInitialFormAdvanced())
  applyCountryDefaults()
  Object.assign(formTimers, buildInitialFormTimers())
  Object.assign(formCallRecording, buildInitialFormCallRecording())
  Object.assign(formCallControl, buildInitialFormCallControl())
  pkeyValidation.reset()
  extLenValidation.reset()
  error.value = ''
}

async function onSubmit(e) {
  e.preventDefault()
  error.value = ''
  if (countryBlocked.value) {
    error.value = servingCountry.value?.state === 'pending'
      ? 'Choose the instance serving country in Instance Globals before creating a tenant.'
      : 'The instance serving country could not be loaded. Reload the page and try again.'
    return
  }

  if (servingCountry.value?.state === 'selected') {
    const emergencyError = emergencyNumbersError(formAdvanced.emergency)
    if (emergencyError) {
      error.value = emergencyError
      return
    }
  }

  const validations = [
    { ...pkeyValidation, fieldId: 'pkey' },
    { ...extLenValidation, fieldId: 'ext_len' }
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
      description: description.value.trim(),
      // API: nullable|string|regex optional + then digits — do not parseNum (edit path sends string)
      ...(clusterclid.value.trim() !== '' && {
        clusterclid: clusterclid.value.trim()
      }),
      ...(localarea.value.trim() !== '' && { localarea: localarea.value.trim() }),
      ...(localdplan.value.trim() !== '' && { localdplan: localdplan.value.trim() }),
      ...(parseNum(extLen.value) !== undefined && { ext_len: parseNum(extLen.value) }),
      ...(parseNum(maxin.value) !== undefined && { maxin: parseNum(maxin.value) }),
      ...(parseNum(maxout.value) !== undefined && { maxout: parseNum(maxout.value) }),
      active: active.value === 'NO' ? 'NO' : 'YES',
      ...buildTimersPayload(formTimers),
      ...buildAdvancedPayload(formAdvanced),
      ...buildCallRecordingPayload(formCallRecording),
      ...buildCallControlPayload(formCallControl)
    }
    if (servingCountry.value?.state === 'selected') {
      body.serving_country = servingCountry.value.country
    }
    const cleaned = Object.fromEntries(
      Object.entries(body).filter(([, v]) => v !== undefined && v !== '')
    )
    const createdPkey = pkey.value.trim()
    await getApiClient().post('tenants', cleaned)
    notifyConfigSaved(toast, `Tenant ${createdPkey} created (MainOut seeded from instance default dialplan when set)`)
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
      const first = Object.values(errors).flat()[0]
      error.value = first || err.message
      await nextTick()
      focusFirstError(validations, (id) => {
        if (id === 'pkey' && pkeyInput.value) return pkeyInput.value
        return document.getElementById(id)
      })
    } else {
      error.value = err.data?.Error || err.data?.message || err.message || 'Failed to create tenant'
    }
  } finally {
    loading.value = false
  }
}

function goBack() {
  window.location.replace(router.resolve({ name: 'tenants' }).href)
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    goBack()
  }
}

onMounted(async () => {
  beginHydrate()

  await loadFleetPosture()
  if (isFleetNode() || Boolean(fleetPostureError.value)) {
    fleetBlocked.value = true
    error.value = 'Fleet mode: create tenants via Fleet → Tenants (not on-node Create).'
    return
  }

  await ensureFetched()
  try {
    servingCountry.value = await loadServingCountry()
    countryReady.value = true
  } catch {
    error.value = 'The instance serving country could not be loaded. Reload the page and try again.'
  }
  applyCountryDefaults()
  try {
    const g = await getApiClient().get('sysglobals')
    auth.setGlobalsFqdnFromSysglobal(g)
    const raw = g?.domain
    globalsDomain.value =
      raw != null && String(raw).trim() !== '' ? String(raw).trim() : ''
  } catch {
    globalsDomain.value = ''
  } finally {
    globalsFetchDone.value = true
  }

  applySchemaDefaults('tenants', {
    description,
    clusterclid,
    localarea,
    localdplan,
    maxin,
    maxout,
    abstimeout: toRef(formTimers, 'abstimeout'),
    masteroclo: toRef(formTimers, 'masteroclo')
  })

  nextTick().then(() => pkeyInput.value?.focus())
  await markClean()
})
</script>

<template>
  <div class="create-view" @input="markDirty" @change="markDirty">
    <PanelBackLink :to="{ name: 'tenants' }" label="Tenants">
      <h1>Create tenant</h1>
    </PanelBackLink>

    <p v-if="fleetBlocked" class="error" role="alert">{{ error }}</p>
    <form v-else class="form create-form" autocomplete="off" @submit="onSubmit" @keydown="onKeydown">
      <p v-if="error" id="tenant-create-error" class="error" role="alert">{{ error }}</p>
      <p v-if="servingCountry?.state === 'pending'" class="error" role="alert">
        Choose the serving country in
        <router-link :to="{ name: 'sysglobals' }">Instance Globals</router-link>
        before creating a tenant.
      </p>
      <p v-else-if="servingCountry?.state === 'selected'">
        Serving country: <strong>{{ countryLabel(servingCountry.config) }}</strong>
      </p>

      <div class="actions actions-top">
        <button type="submit" :disabled="loading || countryBlocked">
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
          label="Name"
          help-pkey="tenantname"
          type="text"
          placeholder="e.g. mycluster"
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
          placeholder="Short description"
          :required="true"
        />
        <FormToggle
          id="active"
          v-model="active"
          label="Active"
          help-pkey="active"
          yes-value="YES"
          no-value="NO"
        />
        <FormField
          id="clusterclid"
          v-model="clusterclid"
          label="CLID"
          type="text"
          inputmode="tel"
          pattern="\+?[0-9]*"
          placeholder="+E.164 or national digits"
        />
        <FormField
          id="localarea"
          v-model="localarea"
          label="Local area"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          placeholder="area code (leading zeros OK)"
        />
        <FormField
          id="localdplan"
          v-model="localdplan"
          label="Local dialplan"
          type="text"
          placeholder="e.g. _X."
        />
        <TenantEmergencyField
          v-if="servingCountry?.state === 'selected'"
          id="create-identity-emergency"
          v-model="formAdvanced.emergency"
          :country="servingCountry.config"
        />
        <CountryCallWarnings
          kind="tenant"
          :enabled="servingCountry?.state === 'selected'"
          :params="{ clusterclid, localarea, localdplan, emergency: formAdvanced.emergency }"
        />
        <FormSelect
          id="ext_len"
          v-model="extLen"
          label="Extension length"
          :options="['3', '4', '5']"
          help-pkey="ext_len"
          :error="extLenValidation.error.value"
          :touched="extLenValidation.touched.value"
          @blur="extLenValidation.onBlur"
        />
        <FormReadonly
          v-if="globalsFetchDone && globalsDomain"
          id="create-auto-domain-fqdn"
          label="Domain / FQDN (auto)"
          :value="autoDomainFqdnPattern"
          hide-help
        />
        <p v-if="globalsFetchDone && globalsDomain" class="auto-host-note">
          <code>&lt;tenant UID&gt;</code> is the short UID assigned when you click Create; both
          fields use that hostname.
        </p>
        <p
          v-else-if="globalsFetchDone && !globalsDomain"
          class="auto-host-note auto-host-note-warn"
        >
          Set <strong>Domain</strong> on
          <router-link :to="{ name: 'sysglobals' }">Instance Globals</router-link>
          to auto-assign each new tenant’s domain and FQDN.
        </p>
      </div>

      <h2 class="detail-heading">Settings</h2>
      <div class="form-fields">
        <FormField
          id="maxin"
          v-model="maxin"
          label="Max in"
          type="number"
          placeholder="integer"
          help-pkey="tenant_maxin"
        />
        <FormField
          id="maxout"
          v-model="maxout"
          label="Max out"
          type="number"
          placeholder="integer"
          help-pkey="tenant_maxout"
        />
      </div>

      <h2 class="detail-heading">Timers</h2>
      <div class="form-fields">
        <template v-for="f in TIMERS_FIELDS" :key="f.key">
          <FormToggle
            v-if="f.type === 'boolean'"
            :id="`timers-${f.key}`"
            v-model="formTimers[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            yes-value="YES"
            no-value="NO"
          />
          <FormSegmentedPill
            v-else-if="f.type === 'segmented'"
            :id="`timers-${f.key}`"
            v-model="formTimers[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            :options="f.options"
          />
          <FormToggle
            v-else-if="f.type === 'pill' && f.options && f.options.length === 2"
            :id="`timers-${f.key}`"
            v-model="formTimers[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            :yes-value="f.options[0]"
            :no-value="f.options[1]"
          />
          <FormSelect
            v-else-if="f.type === 'pill'"
            :id="`timers-${f.key}`"
            v-model="formTimers[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            :options="f.options"
            :required="false"
          />
          <FormField
            v-else-if="f.type === 'number'"
            :id="`timers-${f.key}`"
            v-model="formTimers[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            type="number"
            :placeholder="f.placeholder || 'number'"
          />
          <FormField
            v-else
            :id="`timers-${f.key}`"
            v-model="formTimers[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            type="text"
            :placeholder="f.placeholder || ''"
          />
        </template>
      </div>

      <h2 class="detail-heading">Advanced</h2>
      <div class="form-fields">
        <template
          v-for="f in ADVANCED_FIELDS.filter(
            (f) => !(servingCountry?.state === 'selected' && f.key === 'emergency')
          )"
          :key="f.key"
        >
          <FormToggle
            v-if="f.type === 'boolean'"
            :id="`adv-${f.key}`"
            v-model="formAdvanced[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            yes-value="YES"
            no-value="NO"
          />
          <FormToggle
            v-else-if="f.type === 'pill' && f.options && f.options.length === 2"
            :id="`adv-${f.key}`"
            v-model="formAdvanced[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            :yes-value="f.options[0]"
            :no-value="f.options[1]"
          />
          <FormSelect
            v-else-if="f.type === 'pill'"
            :id="`adv-${f.key}`"
            v-model="formAdvanced[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            :options="f.options"
            :required="false"
          />
          <FormField
            v-else-if="f.type === 'number'"
            :id="`adv-${f.key}`"
            v-model="formAdvanced[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            type="number"
            :placeholder="f.placeholder || 'number'"
          />
          <FormField
            v-else
            :id="`adv-${f.key}`"
            v-model="formAdvanced[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            type="text"
            :obscure="f.type === 'password'"
            autocomplete="off"
            :placeholder="f.placeholder || ''"
          />
        </template>
      </div>

      <h2 class="detail-heading">Call recording</h2>
      <div class="form-fields">
        <template v-for="f in CALL_RECORDING_FIELDS" :key="f.key">
          <FormToggle
            v-if="f.type === 'boolean'"
            :id="`rec-${f.key}`"
            v-model="formCallRecording[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            yes-value="YES"
            no-value="NO"
          />
          <FormReadonly
            v-else-if="f.type === 'readonly'"
            :id="`rec-${f.key}`"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            :value="
              formCallRecording[f.key] !== '' && formCallRecording[f.key] != null
                ? String(formCallRecording[f.key])
                : '—'
            "
          />
          <FormToggle
            v-else-if="f.type === 'pill' && f.options && f.options.length === 2"
            :id="`rec-${f.key}`"
            v-model="formCallRecording[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            :yes-value="f.options[0]"
            :no-value="f.options[1]"
          />
          <FormSelect
            v-else-if="f.type === 'pill'"
            :id="`rec-${f.key}`"
            v-model="formCallRecording[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            :options="f.options"
            :required="false"
          />
          <FormField
            v-else-if="f.type === 'number'"
            :id="`rec-${f.key}`"
            v-model="formCallRecording[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            type="number"
            :placeholder="f.placeholder || 'number'"
          />
          <FormField
            v-else
            :id="`rec-${f.key}`"
            v-model="formCallRecording[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            type="text"
            :placeholder="f.placeholder || ''"
          />
        </template>
      </div>

      <h2 class="detail-heading">Call control</h2>
      <div class="form-fields">
        <template v-for="f in CALL_CONTROL_FIELDS" :key="f.key">
          <FormToggle
            v-if="f.type === 'boolean'"
            :id="`cc-${f.key}`"
            v-model="formCallControl[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            yes-value="YES"
            no-value="NO"
          />
          <FormToggle
            v-else-if="f.type === 'pill' && f.options && f.options.length === 2"
            :id="`cc-${f.key}`"
            v-model="formCallControl[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            :yes-value="f.options[0]"
            :no-value="f.options[1]"
          />
          <FormSelect
            v-else-if="f.type === 'pill'"
            :id="`cc-${f.key}`"
            v-model="formCallControl[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            :options="f.options"
            :required="false"
          />
          <FormField
            v-else-if="f.type === 'number'"
            :id="`cc-${f.key}`"
            v-model="formCallControl[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            type="number"
            :placeholder="f.placeholder || 'number'"
          />
          <FormField
            v-else
            :id="`cc-${f.key}`"
            v-model="formCallControl[f.key]"
            :label="f.label"
            :help-pkey="f.helpPkey ?? f.key"
            type="text"
            :placeholder="f.placeholder || ''"
          />
        </template>
      </div>

      <div class="actions">
        <button type="submit" :disabled="loading || countryBlocked">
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
.create-form .detail-heading {
  font-size: 1rem;
  font-weight: 600;
  color: #334155;
  margin: 1.5rem 0 0.5rem 0;
}
.create-form .detail-heading:first-of-type {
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

.auto-host-note {
  margin: 0.25rem 0 0 0;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: #64748b;
}

.auto-host-note code {
  font-size: 0.8125rem;
  background: #f1f5f9;
  padding: 0.1rem 0.35rem;
  border-radius: 0.25rem;
}

.auto-host-note-warn {
  color: #b45309;
}

.auto-host-note-warn a {
  color: #2563eb;
  font-weight: 500;
}
</style>
