<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useSchema } from '@/composables/useSchema'
import { useToastStore } from '@/stores/toast'
import { useFleetPosture } from '@/composables/useFleetPosture'
import { useFormValidation, validateAll, focusFirstError } from '@/composables/useFormValidation'
import { validateTrunkPkey } from '@/utils/validation'
import { fieldErrors, firstErrorMessage } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import CosTrunkWarning from '@/components/CosTrunkWarning.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import PanelBackLink from '@/components/PanelBackLink.vue'
import { useUnsavedForm } from '@/composables/useUnsavedForm'
import { loadServingCountry, countryLabel } from '@/utils/servingCountry'
import CountryCallWarnings from '@/components/CountryCallWarnings.vue'
import { notifyConfigSaved } from '@/utils/commitStatus'

const router = useRouter()
const toast = useToastStore()
const { loadFleetPosture, isFleetNode } = useFleetPosture()
const { getSchema, ensureFetched, applySchemaDefaults } = useSchema()
const { markDirty, beginHydrate, markClean } = useUnsavedForm()
const fleetBlocked = ref(false)
const technology = ref('SIP')
/** SIP only: matches PBX pjsipreg (SND / RCV) or trusted peer (null in API). */
const sipRegMode = ref('TRUSTED')
const pkey = ref('')
const cluster = ref('default')
const cname = ref('')
const description = ref('')
const host = ref('')
const password = ref('')
const transport = ref('udp')
const transform = ref('')
const servingCountry = ref(null)
const countryConfig = computed(() => servingCountry.value?.config ?? null)
const cosMap = ref('')
const schemaReady = ref(false)
const supportsCosMap = computed(() => {
  if (!schemaReady.value) return false
  const schema = getSchema('trunks')
  return (schema?.updateable ?? []).includes('cos_map') &&
    Object.prototype.hasOwnProperty.call(schema?.defaults ?? {}, 'cos_map')
})
const sendPai = ref('NO')
const supportsSendPai = computed(() => {
  if (!schemaReady.value || technology.value !== 'SIP') return false
  const schema = getSchema('trunks')
  return (schema?.updateable ?? []).includes('send_pai') &&
    Object.prototype.hasOwnProperty.call(schema?.defaults ?? {}, 'send_pai')
})
const savedCosWarnings = ref([])
const error = ref('')
const loading = ref(false)
const pkeyInput = ref(null)

const pkeyValidation = useFormValidation(pkey, validateTrunkPkey)

const sipRegModeOptions = [
  { value: 'SND', label: 'Send registration to provider' },
  { value: 'RCV', label: 'Accept registration from provider' },
  { value: 'TRUSTED', label: 'Trusted peer (no outbound registration)' }
]
const transformPlaceholder = computed(() => {
  if (countryConfig.value) return `e.g. ${countryConfig.value.transform}`
  if (!servingCountry.value || servingCountry.value.state === 'legacy') return 'e.g. 00:+ 0:+44 for UK'
  return 'e.g. 00:+'
})
const isSIP = computed(() => technology.value === 'SIP')
const isSipSendReg = computed(() => isSIP.value && sipRegMode.value === 'SND')
const isSipAcceptReg = computed(() => isSIP.value && sipRegMode.value === 'RCV')
const isSipTrusted = computed(() => isSIP.value && sipRegMode.value === 'TRUSTED')

function resetForm() {
  technology.value = 'SIP'
  sipRegMode.value = 'TRUSTED'
  pkey.value = ''
  cluster.value = 'default'
  cname.value = ''
  description.value = ''
  host.value = ''
  password.value = ''
  transport.value = 'udp'
  transform.value = countryConfig.value?.transform ?? ''
  cosMap.value = ''
  sendPai.value = 'NO'
  pkeyValidation.reset()
  error.value = ''
}

onMounted(async () => {
  beginHydrate()

  await loadFleetPosture()
  if (isFleetNode()) {
    fleetBlocked.value = true
    error.value =
      'Fleet mode: carriers live on the SBC. Edit Egress transform here; do not create new trunks on the node.'
    return
  }
  await ensureFetched()
  schemaReady.value = true
  applySchemaDefaults('trunks', { cluster, transport, cname, description })
  try {
    servingCountry.value = await loadServingCountry()
    if (countryConfig.value && transform.value === '') {
      transform.value = countryConfig.value.transform
    }
  } catch {
    servingCountry.value = { state: 'unavailable', config: null }
  }
  await markClean()
})

async function onSubmit(e) {
  e.preventDefault()
  error.value = ''
  if (fleetBlocked.value || isFleetNode()) {
    error.value =
      'Fleet mode: carriers live on the SBC. Edit Egress transform here; do not create new trunks on the node.'
    return
  }
  if (!isSIP.value) {
    error.value = 'Only SIP trunks are supported.'
    return
  }
  const validations = [{ ...pkeyValidation, fieldId: 'pkey' }]
  if (!validateAll(validations)) {
    await nextTick()
    focusFirstError(validations, (id) => {
      if (id === 'pkey' && pkeyInput.value) return pkeyInput.value
      return document.getElementById(id)
    })
    return
  }
  if (isSIP.value) {
    if (isSipSendReg.value || isSipTrusted.value) {
      if (!host.value.trim()) {
        error.value = 'Host is required (IP, hostname, or FQDN — not “dynamic” for this mode).'
        return
      }
      if (isSipSendReg.value && host.value.trim().toLowerCase() === 'dynamic') {
        error.value =
          'Send-registration cannot use host “dynamic”. Choose “Accept registration” or “Trusted peer”.'
        return
      }
      if (isSipTrusted.value && host.value.trim().toLowerCase() === 'dynamic') {
        error.value = 'For host “dynamic”, choose “Accept registration from provider”.'
        return
      }
    }
    if ((isSipSendReg.value || isSipAcceptReg.value) && !password.value) {
      error.value = 'Password is required for SIP registration (send or accept).'
      return
    }
  }
  loading.value = true
  try {
    const body = {
      pkey: pkey.value.trim(),
      technology: technology.value,
      cluster: cluster.value.trim(),
      username: pkey.value.trim(),
      host: isSipAcceptReg.value ? 'dynamic' : host.value.trim()
    }
    if (transform.value.trim()) body.transform = transform.value.trim()
    if (supportsCosMap.value && cosMap.value.trim()) body.cos_map = cosMap.value.trim()
    if (supportsSendPai.value && sendPai.value === 'YES') body.send_pai = 'YES'
    if (cname.value.trim()) body.cname = cname.value.trim()
    if (description.value.trim()) body.description = description.value.trim()
    if (isSIP.value) {
      body.password = password.value || ''
      body.transport = transport.value
      if (sipRegMode.value === 'SND') body.pjsipreg = 'SND'
      else if (sipRegMode.value === 'RCV') body.pjsipreg = 'RCV'
    }
    const saved = await getApiClient().post('trunks', body)
    savedCosWarnings.value = Array.isArray(saved?.cos_warnings) ? saved.cos_warnings : []
    notifyConfigSaved(toast, `Trunk ${pkey.value.trim()} created`)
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
      await nextTick()
      focusFirstError([{ ...pkeyValidation, fieldId: 'pkey' }], (id) =>
        id === 'pkey' && pkeyInput.value ? pkeyInput.value : document.getElementById(id)
      )
    }
    error.value = firstErrorMessage(err, 'Failed to create trunk')
  } finally {
    loading.value = false
  }
}

function goBack() {
  window.location.replace(router.resolve({ name: 'trunks' }).href)
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    goBack()
  }
}
</script>

<template>
  <div class="create-view" @keydown="onKeydown" @input="markDirty" @change="markDirty">
    <PanelBackLink :to="{ name: 'trunks' }" label="Trunks">
      <h1>Create trunk</h1>
    </PanelBackLink>

    <form class="form" autocomplete="off" @submit="onSubmit">
      <p v-if="error" id="trunk-create-error" class="error" role="alert">{{ error }}</p>
      <CosTrunkWarning v-for="warning in savedCosWarnings" :key="warning" :message="`Saved: ${warning}`" />

      <div v-if="fleetBlocked" class="actions actions-top">
        <button type="button" class="secondary" @click="goBack">Back to Trunks</button>
      </div>

      <template v-if="!fleetBlocked">
      <div class="actions actions-top">
        <button type="submit" :disabled="loading">
          {{ loading ? 'Creating…' : 'Create' }}
        </button>
        <button type="button" class="secondary" @click="goBack">Cancel</button>
      </div>

      <h2 class="detail-heading">SIP registration</h2>
      <div class="form-fields">
        <FormSelect
          id="trunk-sip-reg-mode"
          v-model="sipRegMode"
          label="How this trunk registers"
          help-pkey="pjsipreg"
          :options="sipRegModeOptions"
          required
          aria-label="SIP registration mode"
        />
      </div>

      <h2 class="detail-heading">Identity</h2>
      <div class="form-fields">
        <FormField
          id="pkey"
          ref="pkeyInput"
          v-model="pkey"
          label="Trunk name"
          help-pkey="trunkname"
          type="text"
          placeholder="e.g. mytrunk"
          :error="pkeyValidation.error.value"
          :touched="pkeyValidation.touched.value"
          :required="true"
          @blur="pkeyValidation.onBlur"
        />
        <FormField
          id="cname"
          v-model="cname"
          label="Common name"
          type="text"
          placeholder="Display name"
        />
        <FormField
          id="description"
          v-model="description"
          label="Description"
          type="text"
          placeholder="Optional description"
        />
      </div>

      <h2 class="detail-heading">Connection</h2>
      <div class="form-fields">
        <FormField
          v-if="!isSipAcceptReg"
          id="host"
          v-model="host"
          label="Host"
          type="text"
          placeholder="e.g. sip.example.com, IP, or FQDN"
          :required="true"
        />
        <FormSelect
          id="transport"
          v-model="transport"
          label="Transport"
          :options="['udp', 'tcp', 'tls', 'wss']"
        />
        <FormField
          id="password-sip"
          v-model="password"
          label="Password"
          type="text"
          obscure
          :placeholder="
            isSipTrusted ? 'Optional for trusted peer' : 'Required for send/accept registration'
          "
          autocomplete="off"
        />
      </div>

      <h2 class="detail-heading">Outbound dialing</h2>
      <div class="form-fields">
        <FormField
          id="transform"
          v-model="transform"
          label="Outbound transform"
          help-pkey="transform"
          type="text"
          :placeholder="transformPlaceholder"
        />
        <p v-if="countryConfig" class="country-hint">
          Suggested for {{ countryLabel(countryConfig) }}:
          <code>{{ countryConfig.transform }}</code>.
          <button type="button" class="country-use" @click="transform = countryConfig.transform; markDirty()">
            Use country transform
          </button>
        </p>
        <CosTrunkWarning :transform="transform" :fleet="isFleetNode()" />
        <CountryCallWarnings
          kind="trunk"
          :enabled="!!countryConfig"
          :params="{ cluster, inbound_transform: '' }"
        />
        <FormToggle
          v-if="supportsSendPai"
          id="send_pai"
          v-model="sendPai"
          label="Send P-Asserted-Identity (PAID)"
          yes-value="YES"
          no-value="NO"
          hide-help
          hint="Enable this for trusted carriers that require P-Asserted-Identity, such as Gamma. The header carries the caller identity, including on forwarded and transferred calls. Tenants with a serving country send this identity in +E.164 format. Withheld callers remain withheld using a Privacy header."
        />
        <FormField
          v-if="supportsCosMap"
          id="cos_map"
          v-model="cosMap"
          label="CoS mappings and service codes"
          help-pkey="cos_map"
          type="text"
          :multiline="true"
          datablock
          :rows="3"
          :placeholder="countryConfig ? `e.g. 101 5551234=+${countryConfig.dial_code}5551234` : 'e.g. 101 5551234=+4419245551234'"
        />
      </div>

      <div class="actions">
        <button type="submit" :disabled="loading">
          {{ loading ? 'Creating…' : 'Create' }}
        </button>
        <button type="button" class="secondary" @click="goBack">Cancel</button>
      </div>
      </template>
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
.country-hint {
  color: #475569;
  font-size: 0.875rem;
  overflow-wrap: anywhere;
}
.country-use {
  border: 0;
  background: none;
  color: #2563eb;
  cursor: pointer;
  text-decoration: underline;
  padding: 0;
  font: inherit;
}
</style>
