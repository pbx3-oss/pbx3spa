<script setup>
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useSchema } from '@/composables/useSchema'
import { useToastStore } from '@/stores/toast'
import { useFormValidation, validateAll, focusFirstError } from '@/composables/useFormValidation'
import { validateExtensionPkey, validateTenant } from '@/utils/validation'
import { normalizeList } from '@/utils/listResponse'
import { loadTenantOptions } from '@/utils/loadTenantOptions'
import { fieldErrors, firstErrorMessage } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import CountryCallWarnings from '@/components/CountryCallWarnings.vue'
import { useAuthStore } from '@/stores/auth'
import FormSelect from '@/components/forms/FormSelect.vue'
import FormSegmentedPill from '@/components/forms/FormSegmentedPill.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import FormReadonly from '@/components/forms/FormReadonly.vue'
import PanelBackLink from '@/components/PanelBackLink.vue'
import { useFleetPosture } from '@/composables/useFleetPosture'
import { useUnsavedForm } from '@/composables/useUnsavedForm'
import { notifyConfigSaved } from '@/utils/commitStatus'

const router = useRouter()
const emergencyAuth = useAuthStore()
const toast = useToastStore()
const { ensureFetched, applySchemaDefaults, getSchema } = useSchema()
const { loadFleetPosture, isFleetNode } = useFleetPosture()
const { markDirty, beginHydrate, markClean } = useUnsavedForm()
const extensionType = ref('SIP')
const pkey = ref('')
const cluster = ref('default')
const desc = ref('')
const description = ref('')
const macaddr = ref('')
const blksize = ref('1')
const macblock = ref('')
const active = ref('YES')
const dvrvmail = ref('')
const transport = ref('udp')
const callbackto = ref('desk')
const callerid = ref('')
const cellphone = ref('')
const celltwin = ref('OFF')
const devicerec = ref('None')
const abstimeout = ref('')
const protocol = ref('IPV4')
const provisionwith = ref('IP')
const vmailfwd = ref('')
const namedCallGroup = ref('ALL')
const namedPickupGroup = ref('ALL')
const cosProfile = ref('')
const cosProfiles = ref([])
const cosProfilesLoading = ref(false)
const cosError = ref('')
const hasCellphone = computed(() => String(cellphone.value ?? '').trim() !== '')
const fleetReady = ref(false)
const showProvisionwith = computed(
  () => fleetReady.value && extensionType.value === 'SIP' && !isFleetNode()
)
const tenants = ref([])
const tenantsLoading = ref(true)
const error = ref('')
const loading = ref(false)
const pkeyInput = ref(null)

const pkeyValidation = useFormValidation(pkey, (v) => {
  const t = tenants.value.find(
    (row) => row.pkey === cluster.value || row.shortuid === cluster.value || row.id === cluster.value
  )
  const extLen = t?.ext_len != null ? Number(t.ext_len) : 3
  return validateExtensionPkey(v, extLen)
})
const clusterValidation = useFormValidation(cluster, validateTenant)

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

async function fetchCosProfiles() {
  cosError.value = ''
  cosProfilesLoading.value = true
  try {
    const res = await getApiClient().get('cosprofiles')
    const all = normalizeList(res, 'cosprofiles') || normalizeList(res)
    const aliases = new Set()
    const keys = [cluster.value].filter((v) => v != null && String(v).trim() !== '').map((v) => String(v).trim())
    for (const t of tenants.value) {
      const ids = [t.pkey, t.shortuid, t.id]
        .filter((v) => v != null && String(v).trim() !== '')
        .map((v) => String(v).trim())
      if (keys.some((k) => ids.includes(k))) {
        for (const id of ids) aliases.add(id)
      }
    }
    for (const k of keys) aliases.add(k)
    cosProfiles.value = all.filter((p) => aliases.has(String(p.cluster ?? '')))
    // Prefer empty (= tenant default) when current selection is not in this tenant
    if (cosProfile.value && !cosProfiles.value.some((p) => String(p.pkey) === cosProfile.value)) {
      cosProfile.value = ''
    }
  } catch (err) {
    cosError.value = firstErrorMessage(err, 'Failed to load CoS profiles')
    cosProfiles.value = []
  } finally {
    cosProfilesLoading.value = false
  }
}

const cosProfileOptions = computed(() => {
  const opts = [{ value: '', label: '— Tenant default —' }]
  for (const p of cosProfiles.value) {
    const pkeyVal = p?.pkey != null ? String(p.pkey) : ''
    if (!pkeyVal) continue
    const name =
      p?.cname != null && String(p.cname).trim() !== '' ? String(p.cname).trim() : pkeyVal
    const isDef = String(p?.is_default || '').toUpperCase() === 'YES'
    opts.push({
      value: pkeyVal,
      label: isDef ? `${name} (default)` : name
    })
  }
  return opts
})

watch(cluster, () => {
  fetchCosProfiles()
})

const deviceDisplay = computed(() => {
  const t = extensionType.value
  if (t === 'SIP') return 'General SIP'
  if (t === 'WebRTC') return 'WebRTC'
  return t || '—'
})

watch(extensionType, (val) => {
  if (val === 'WebRTC') transport.value = 'wss'
  else if (val === 'SIP') transport.value = 'udp'
})

watch(cellphone, (val) => {
  if (!String(val ?? '').trim()) celltwin.value = 'OFF'
})

function resetForm() {
  extensionType.value = 'SIP'
  pkey.value = ''
  cluster.value = 'default'
  desc.value = ''
  description.value = ''
  macaddr.value = ''
  blksize.value = '1'
  macblock.value = ''
  active.value = 'YES'
  dvrvmail.value = ''
  transport.value = 'udp'
  callbackto.value = 'desk'
  callerid.value = ''
  cellphone.value = ''
  celltwin.value = 'OFF'
  devicerec.value = 'None'
  abstimeout.value = ''
  protocol.value = 'IPV4'
  provisionwith.value = 'IP'
  vmailfwd.value = ''
  namedCallGroup.value = 'ALL'
  namedPickupGroup.value = 'ALL'
  cosProfile.value = ''
  pkeyValidation.reset()
  clusterValidation.reset()
  error.value = ''
  cosError.value = ''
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

async function seedProvisionwithDefault() {
  try {
    const g = await getApiClient().get('sysglobals')
    const fqdnprov = g?.fqdnprov != null ? String(g.fqdnprov).trim().toUpperCase() : ''
    provisionwith.value = fqdnprov === 'YES' ? 'FQDN' : 'IP'
  } catch {
    provisionwith.value = 'IP'
  }
}

onMounted(async () => {
  beginHydrate()
  await ensureFetched()
  await loadFleetPosture()
  fleetReady.value = true
  await seedProvisionwithDefault()
  applySchemaDefaults('extensions', {
    cluster,
    active,
    transport,
    celltwin,
    devicerec,
    desc,
    description,
    protocol
  })
  const deviceDefault = getSchema('extensions')?.defaults?.device
  if (deviceDefault !== undefined && deviceDefault !== null && deviceDefault !== '') {
    const d = String(deviceDefault).trim()
    if (d === 'General SIP' || d === 'SIP') extensionType.value = 'SIP'
    else if (d === 'WebRTC') extensionType.value = 'WebRTC'
    else extensionType.value = 'SIP'
  } else {
    extensionType.value = 'SIP'
  }
  await loadTenants()
  await fetchCosProfiles()
  nextTick().then(() => pkeyInput.value?.focus())
  await markClean()
})

async function onSubmit(e) {
  e.preventDefault()
  error.value = ''
  const validations = [
    { ...pkeyValidation, fieldId: 'pkey' },
    { ...clusterValidation, fieldId: 'cluster' }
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
      extensionType: extensionType.value,
      active: active.value,
      transport: transport.value,
      callbackto: callbackto.value,
      celltwin: hasCellphone.value ? celltwin.value : 'OFF',
      devicerec: devicerec.value,
      protocol: protocol.value
    }
    if (desc.value.trim()) body.desc = desc.value.trim()
    if (description.value.trim()) body.description = description.value.trim()
    if (dvrvmail.value.trim()) body.dvrvmail = dvrvmail.value.trim()
    const macList = macblock.value.trim()
    const qty = parseInt(String(blksize.value || '1'), 10)
    const bulk = (Number.isFinite(qty) && qty > 1) || macList !== ''
    if (extensionType.value === 'SIP' && !bulk && macaddr.value.trim()) {
      body.macaddr = macaddr.value.trim().replace(/[^0-9a-fA-F]/g, '')
    }
    if (bulk) {
      if (extensionType.value === 'SIP' && macList) {
        body.macblock = macList
      } else {
        body.blksize = Number.isFinite(qty) && qty > 0 ? qty : 1
      }
    }
    if (showProvisionwith.value) {
      body.provisionwith = provisionwith.value === 'FQDN' ? 'FQDN' : 'IP'
    }
    if (callerid.value.trim()) body.callerid = callerid.value.trim()
    if (cellphone.value.trim()) body.cellphone = cellphone.value.trim()
    if (vmailfwd.value.trim()) body.vmailfwd = vmailfwd.value.trim()
    const rawAbstimeout = String(abstimeout.value ?? '').trim()
    if (rawAbstimeout !== '') {
      body.abstimeout = /^\d+$/.test(rawAbstimeout) ? parseInt(rawAbstimeout, 10) : rawAbstimeout
    }
    body.named_call_group = namedCallGroup.value.trim() || 'ALL'
    body.named_pickup_group = namedPickupGroup.value.trim() || 'ALL'
    if (cosProfile.value.trim()) body.cos_profile = cosProfile.value.trim()
    if (bulk) {
      const res = await getApiClient().post('extensions/bulk', body)
      const n = res?.count ?? res?.created?.length ?? body.blksize
      notifyConfigSaved(toast, `${n} extensions created`)
    } else {
      await getApiClient().post('extensions', body)
      notifyConfigSaved(toast, `Extension ${pkey.value.trim()} created`)
    }
    beginHydrate()
    resetForm()
    await seedProvisionwithDefault()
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
      await nextTick()
      focusFirstError(
        [
          { ...pkeyValidation, fieldId: 'pkey' },
          { ...clusterValidation, fieldId: 'cluster' }
        ],
        (id) => (id === 'pkey' && pkeyInput.value ? pkeyInput.value : document.getElementById(id))
      )
    }
    error.value = firstErrorMessage(err, 'Failed to create extension')
  } finally {
    loading.value = false
  }
}

function goBack() {
  window.location.replace(router.resolve({ name: 'extensions' }).href)
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    goBack()
  }
}
</script>

<template>
  <div class="create-view" @input="markDirty" @change="markDirty">
    <PanelBackLink :to="{ name: 'extensions' }" label="Extensions">
      <h1>Create extension</h1>
    </PanelBackLink>

    <form class="form create-form" @submit="onSubmit" @keydown="onKeydown">
      <p v-if="error" id="extension-create-error" class="error" role="alert">{{ error }}</p>

      <div class="actions actions-top">
        <button type="submit" :disabled="loading || tenantsLoading">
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
          label="Extension number"
          help-pkey="blkstart"
          type="text"
          placeholder="e.g. 1001"
          :error="pkeyValidation.error.value"
          :touched="pkeyValidation.touched.value"
          :required="true"
          @blur="pkeyValidation.onBlur"
        />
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
        <CountryCallWarnings
          kind="extension"
          :enabled="emergencyAuth.isAdmin && /^[0-9]{2,6}$/.test(String(pkey).trim())"
          :params="{ tenant: cluster, number: String(pkey).trim() }"
        />
        <FormField
          id="desc"
          v-model="desc"
          label="Name (optional)"
          type="text"
          placeholder="Short description or display name"
        />
        <FormField
          id="description"
          v-model="description"
          label="Description"
          type="text"
          placeholder="Freeform description"
        />
        <FormSegmentedPill
          id="extensionType"
          v-model="extensionType"
          label="Extension type"
          :options="['SIP', 'WebRTC']"
        />
        <FormField
          id="blksize"
          v-model="blksize"
          label="Quantity"
          help-pkey="blksize"
          type="number"
          min="1"
          max="64"
        />
        <FormField
          v-if="extensionType === 'SIP' && Number(blksize) <= 1 && !macblock.trim()"
          id="macaddr"
          v-model="macaddr"
          label="MAC address (optional)"
          type="text"
          placeholder="e.g. 001122334455 (12 hex digits)"
        />
        <FormField
          v-if="extensionType === 'SIP'"
          id="macblock"
          v-model="macblock"
          label="MAC list for bulk create (optional)"
          help-pkey="macblock"
          type="text"
          placeholder="Whitespace-separated 12-digit MACs"
        />
        <FormSegmentedPill
          v-if="showProvisionwith"
          id="provisionwith"
          v-model="provisionwith"
          label="Provision with"
          help-pkey="provisionwith"
          :options="['IP', 'FQDN']"
        />
      </div>

      <h2 class="detail-heading">Settings</h2>
      <div class="form-fields">
        <FormReadonly id="device" label="Device" :value="deviceDisplay" />
        <FormToggle id="active" v-model="active" label="Active?" yes-value="YES" no-value="NO" />
        <FormSelect
          id="transport"
          v-model="transport"
          label="Transport"
          :options="['udp', 'tcp', 'tls', 'wss']"
        />
      </div>

      <h2 class="detail-heading">Voicemail</h2>
      <div class="form-fields">
        <FormField
          id="dvrvmail"
          v-model="dvrvmail"
          label="Voicemail box"
          type="text"
          placeholder="Extension pkey for voicemail"
        />
        <FormField
          id="vmailfwd"
          v-model="vmailfwd"
          label="Voicemail forward (email)"
          type="email"
        />
      </div>

      <h2 class="detail-heading">Advanced</h2>
      <div class="form-fields">
        <FormSegmentedPill
          id="callbackto"
          v-model="callbackto"
          label="Callback to"
          :options="['desk', 'cell']"
        />
        <FormField
          id="callerid"
          v-model="callerid"
          label="Caller ID"
          type="text"
          inputmode="numeric"
          hide-help
        />
        <FormField
          id="cellphone"
          v-model="cellphone"
          label="Cell phone"
          type="text"
          inputmode="numeric"
        />
        <FormToggle
          v-if="hasCellphone"
          id="celltwin"
          v-model="celltwin"
          label="Cell twin"
          yes-value="ON"
          no-value="OFF"
        />
        <FormSelect
          id="devicerec"
          v-model="devicerec"
          label="Devicerec"
          :options="['default', 'None', 'Inbound', 'Outbound', 'Both']"
        />
        <FormField
          id="abstimeout"
          v-model="abstimeout"
          label="Call timeout (seconds)"
          type="text"
          inputmode="numeric"
          placeholder="Inherit tenant"
          hide-help
          hint="Leave blank to inherit the tenant timeout. Set to 0 to bar outbound calls on this extension."
        />
        <FormField
          id="named_call_group"
          v-model="namedCallGroup"
          label="Named call groups"
          type="text"
          placeholder="ALL"
        />
        <FormField
          id="named_pickup_group"
          v-model="namedPickupGroup"
          label="Named pickup groups"
          type="text"
          placeholder="ALL"
        />
        <FormSegmentedPill
          id="protocol"
          v-model="protocol"
          label="Protocol (IP version)"
          :options="['IPV4', 'IPV6']"
        />
      </div>

      <h2 class="detail-heading">Class of Service</h2>
      <p class="cos-profile-hint">
        Leave as tenant default, or pick a
        <router-link :to="{ name: 'cosprofiles' }">CoS profile</router-link>
        (Staff / Restricted / …). Tenant-wide rules still apply to every profile.
      </p>
      <p v-if="cosError" class="error">{{ cosError }}</p>
      <div class="form-fields">
        <FormSelect
          id="cos_profile"
          v-model="cosProfile"
          label="CoS profile"
          :options="cosProfileOptions"
          :loading="cosProfilesLoading"
          loading-text="Loading profiles…"
        />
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
.cos-profile-hint {
  margin: 0 0 0.35rem 0;
  font-size: 0.8125rem;
  color: #64748b;
  line-height: 1.4;
}
.cos-profile-hint a {
  color: #2563eb;
  text-decoration: none;
}
.cos-profile-hint a:hover {
  text-decoration: underline;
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
