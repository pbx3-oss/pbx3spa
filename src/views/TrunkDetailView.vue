<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useSchema } from '@/composables/useSchema'
import { useFleetPosture } from '@/composables/useFleetPosture'
import { useToastStore } from '@/stores/toast'
import { firstErrorMessage } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import CosTrunkWarning from '@/components/CosTrunkWarning.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import TrunkIdentityFields from '@/components/TrunkIdentityFields.vue'
import { formatIdentityPolicy, parseIdentityPolicy } from '@/utils/identityPolicy'
import FormReadonly from '@/components/forms/FormReadonly.vue'
import DeleteConfirmModal from '@/components/DeleteConfirmModal.vue'
import PanelBackLink from '@/components/PanelBackLink.vue'
import DetailActiveStatusBar from '@/components/DetailActiveStatusBar.vue'
import { useAuthStore } from '@/stores/auth'
import { useUnsavedForm } from '@/composables/useUnsavedForm'
import { loadServingCountry, countryLabel } from '@/utils/servingCountry'
import CountryCallWarnings from '@/components/CountryCallWarnings.vue'
import { notifyConfigSaved } from '@/utils/commitStatus'

/** Phase-1 UK habit → +E.164 (EGRESS_PLUS_E164_WIRE). Never leave fleet Egress empty. */
const UK_EGRESS_TRANSFORM = '00:+ 0:+44'
const servingCountry = ref(null)
const countryConfig = computed(() => servingCountry.value?.config ?? null)
const egressDefaultTransform = computed(() => {
  if (countryConfig.value) return countryConfig.value.transform
  if (!servingCountry.value || servingCountry.value.state === 'legacy') return UK_EGRESS_TRANSFORM
  return ''
})

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const auth = useAuthStore()
const { getSchema, ensureFetched } = useSchema()
const { markDirty, beginHydrate, markClean } = useUnsavedForm()
const { loadFleetPosture, isFleetNode, posture } = useFleetPosture()
function isReadOnly(field) {
  return getSchema('trunks')?.read_only?.includes(field) ?? false
}
const trunk = ref(null)
const loading = ref(true)
const error = ref('')
const fleetReady = ref(false)
const editPkey = ref('')
const editCname = ref('')
const editDescription = ref('')
const editActive = ref('YES')
const editHost = ref('')
const editUsername = ref('')
const editPeername = ref('')
const editTrunkname = ref('')
const editPassword = ref('')
const editCallprogress = ref('NO')
const editCallerid = ref('')
const editInprefix = ref('')
const editMatch = ref('')
const editPrivileged = ref('NO')
const editTechnology = ref('SIP')
const editPjsipreg = ref('')

const sipPjsipregOptions = [
  { value: '', label: 'Trusted peer (no outbound registration)' },
  { value: 'RCV', label: 'Accept registration from provider' },
  { value: 'SND', label: 'Send registration to provider' }
]

/** Fleet seeded Egress / EgressFailover — narrow edit surface (§4.3.1). */
const isManufacturedFleetEgress = computed(() => {
  if (!fleetReady.value || !isFleetNode() || !trunk.value) return false
  const pkey = String(trunk.value.pkey || '')
  const primary = String(posture.value?.egress_trunk || 'Egress')
  return (
    pkey.localeCompare(primary, undefined, { sensitivity: 'accent' }) === 0 ||
    pkey.localeCompare('EgressFailover', undefined, { sensitivity: 'accent' }) === 0
  )
})

function normalizePjsipregForSelect(v) {
  if (v == null || v === '') return ''
  const u = String(v).trim().toUpperCase()
  if (u === 'SND' || u === 'RCV') return u
  return ''
}

/** Normalize ON/OFF or YES/NO to YES/NO for API (callprogress, privileged). */
function normalizeYesNo(val) {
  if (val == null || val === '') return 'NO'
  const v = String(val).trim().toUpperCase()
  if (v === 'ON' || v === 'YES') return 'YES'
  return 'NO'
}

const editTransform = ref('')
const editInboundTransform = ref('')
const editSendPai = ref('NO')
const initialSendPai = ref('NO')
const editIdentity = ref(parseIdentityPolicy(''))
const initialIdentityPolicy = ref('')
const supportsIdentityPolicy = computed(() =>
  trunk.value != null &&
  Object.prototype.hasOwnProperty.call(trunk.value, 'identity_policy') &&
  editTechnology.value === 'SIP' &&
  !isManufacturedFleetEgress.value
)
const supportsSendPai = computed(() =>
  trunk.value != null &&
  Object.prototype.hasOwnProperty.call(trunk.value, 'send_pai') &&
  editTechnology.value === 'SIP' &&
  !isManufacturedFleetEgress.value
)
function trunkSendPai(t) {
  if (t?.send_pai === 'YES' || t?.send_pai === 'NO') return t.send_pai
  const overlay = String(t?.pjsip_overlay ?? '')
  return /^\s*send_pai\s*=\s*(yes|true|1|on)\s*$/im.test(overlay) ? 'YES' : 'NO'
}
const editCosMap = ref('')
const savedCosWarnings = ref([])
const supportsCosMap = computed(() => trunk.value != null && Object.prototype.hasOwnProperty.call(trunk.value, 'cos_map'))
const editPjsipOverlay = ref('')
const saveError = ref('')
const saving = ref(false)
const deleteError = ref('')
const deleting = ref(false)
const confirmDeleteOpen = ref(false)

const shortuid = computed(() => route.params.shortuid)

async function fetchTrunk() {
  if (!shortuid.value) return
  beginHydrate()
  loading.value = true
  error.value = ''
  try {
    trunk.value = await getApiClient().get(`trunks/${encodeURIComponent(shortuid.value)}`)
    try {
      servingCountry.value = await loadServingCountry()
    } catch {
      servingCountry.value = { state: 'unavailable', config: null }
    }
    editPkey.value = trunk.value?.pkey ?? ''
    editCname.value = trunk.value?.cname ?? ''
    editDescription.value = trunk.value?.description ?? ''
    editActive.value = trunk.value?.active ?? 'YES'
    editHost.value = trunk.value?.host ?? ''
    editUsername.value = trunk.value?.username ?? ''
    editPeername.value = trunk.value?.peername ?? ''
    editTrunkname.value = trunk.value?.trunkname ?? ''
    editPassword.value = '' // never re-fill password
    editCallprogress.value = normalizeYesNo(trunk.value?.callprogress)
    editCallerid.value = trunk.value?.callerid ?? ''
    editInprefix.value = trunk.value?.inprefix ?? ''
    editMatch.value = trunk.value?.match ?? ''
    editPrivileged.value = normalizeYesNo(trunk.value?.privileged)
    editTechnology.value = trunk.value?.technology ?? 'SIP'
    editPjsipreg.value = normalizePjsipregForSelect(trunk.value?.pjsipreg)
    const rawTransform = (trunk.value?.transform ?? '').toString().trim()
    const isEgressPkey =
      trunk.value?.pkey === 'Egress' || trunk.value?.pkey === 'EgressFailover'
    editTransform.value = rawTransform || (isEgressPkey ? egressDefaultTransform.value : '')
    editInboundTransform.value = (trunk.value?.inbound_transform ?? '').toString()
    editCosMap.value = (trunk.value?.cos_map ?? '').toString()
    initialSendPai.value = trunkSendPai(trunk.value)
    editSendPai.value = initialSendPai.value
    initialIdentityPolicy.value = (trunk.value?.identity_policy ?? '').toString()
    editIdentity.value = parseIdentityPolicy(initialIdentityPolicy.value)
    editPjsipOverlay.value = trunk.value?.pjsip_overlay ?? ''
    if (isManufacturedFleetEgress.value) {
      editActive.value = 'YES'
    }
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to load trunk')
    trunk.value = null
  } finally {
    loading.value = false
    await markClean()
  }
}

onMounted(async () => {
  await ensureFetched()
  await loadFleetPosture()
  fleetReady.value = true
  await fetchTrunk()
})
watch(shortuid, fetchTrunk)

watch(editTechnology, (t) => {
  if (t !== 'SIP') editPjsipreg.value = ''
})

function goBack() {
  router.push({ name: 'trunks' })
}

function cancelEdit() {
  goBack()
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    goBack()
  }
}

async function saveEdit(e) {
  e.preventDefault()
  saveError.value = ''
  saving.value = true
  try {
    const manufactured = isManufacturedFleetEgress.value
    const body = manufactured
      ? {
          description: editDescription.value.trim() || undefined,
          cname: editCname.value.trim() || undefined,
          active: 'YES',
          cluster: 'default',
          callprogress: editCallprogress.value,
          callerid: editCallerid.value.trim() || undefined,
          inprefix: editInprefix.value.trim() || undefined,
          transform: (() => {
            const t = editTransform.value.trim()
            if (t) return t
            return egressDefaultTransform.value
          })()
        }
      : {
          pkey: editPkey.value.trim() || undefined,
          cname: editCname.value.trim() || undefined,
          description: editDescription.value.trim() || undefined,
          active: editActive.value,
          cluster: 'default', // TRUNK_ROUTE_MULTITENANCY: trunks are default-tenant only, not changeable
          host: editHost.value.trim(),
          username: editUsername.value.trim() || undefined,
          peername: editPeername.value.trim() || undefined,
          trunkname: editTrunkname.value.trim() || undefined,
          callprogress: editCallprogress.value,
          callerid: editCallerid.value.trim() || undefined,
          inprefix: editInprefix.value.trim() || undefined,
          match: editMatch.value.trim() || undefined,
          privileged: editPrivileged.value,
          technology: editTechnology.value === 'IAX2' ? 'IAX2' : 'SIP',
          pjsipreg:
            editTechnology.value === 'SIP'
              ? editPjsipreg.value
                ? editPjsipreg.value.trim().toUpperCase()
                : null
              : null,
          transform: (() => {
            const t = editTransform.value.trim()
            if (t) return t
            // Heal empty fleet Egress — national face must not reach Brindley strip=2 raw.
            if (trunk.value?.pkey === 'Egress') return egressDefaultTransform.value
            return undefined
          })(),
          inbound_transform: editInboundTransform.value.trim() || null
        }
    if (supportsCosMap.value && editCosMap.value.trim() !== (trunk.value?.cos_map ?? '').toString().trim()) {
      body.cos_map = editCosMap.value.trim() || null
    }
    if (supportsSendPai.value && editSendPai.value !== initialSendPai.value) {
      body.send_pai = editSendPai.value
    }
    if (supportsIdentityPolicy.value) {
      const nextPolicy = formatIdentityPolicy(editIdentity.value)
      if (nextPolicy !== initialIdentityPolicy.value) {
        body.identity_policy = nextPolicy || null
      }
    }
    if (!manufactured && auth.isAdmin) {
      body.pjsip_overlay = editPjsipOverlay.value.trim() || null
    }
    if (!manufactured && editPassword.value.trim()) body.password = editPassword.value.trim()
    const saved = await getApiClient().put(`trunks/${encodeURIComponent(shortuid.value)}`, body)
    savedCosWarnings.value = Array.isArray(saved?.cos_warnings) ? saved.cos_warnings : []
    await fetchTrunk()
    notifyConfigSaved(toast, `Trunk saved`)
  } catch (err) {
    saveError.value = firstErrorMessage(err, 'Failed to update trunk')
  } finally {
    saving.value = false
  }
}

function askConfirmDelete() {
  deleteError.value = ''
  confirmDeleteOpen.value = true
}

function cancelConfirmDelete() {
  confirmDeleteOpen.value = false
}

async function confirmAndDelete() {
  deleteError.value = ''
  deleting.value = true
  try {
    await getApiClient().delete(`trunks/${encodeURIComponent(shortuid.value)}`)
    notifyConfigSaved(toast, `Trunk deleted`)
    router.push({ name: 'trunks' })
  } catch (err) {
    deleteError.value = firstErrorMessage(err, 'Failed to delete trunk')
  } finally {
    deleting.value = false
    confirmDeleteOpen.value = false
  }
}
</script>

<template>
  <div class="detail-view" @keydown="onKeydown" @input="markDirty" @change="markDirty">
    <PanelBackLink :to="{ name: 'trunks' }" label="Trunks">
      <div class="detail-panel-head">
        <div class="detail-title-status-row">
          <h1 class="detail-panel-title">Edit Trunk {{ trunk?.pkey ?? '…' }}</h1>
          <DetailActiveStatusBar
            v-if="trunk && !isManufacturedFleetEgress"
            v-model="editActive"
            toggle-id="edit-trunk-active"
          />
          <span v-else-if="trunk && isManufacturedFleetEgress" class="fleet-active-chip" role="status"
            >Active</span
          >
        </div>
        <p v-if="trunk && !isManufacturedFleetEgress && editActive === 'NO'" class="detail-active-inactive-hint" role="status">
          Inactive trunks are not used for calling until you activate this record and commit the
          change.
        </p>
        <p v-if="trunk && isManufacturedFleetEgress" class="fleet-egress-hint" role="status">
          Fleet system peer to the SBC — edit transform and dialplan knobs only. Host changes use
          reseed / onboard, not this form.
        </p>
      </div>
    </PanelBackLink>

    <p v-if="loading" class="loading">Loading…</p>
    <p v-else-if="error" class="error">{{ error }}</p>
    <template v-else-if="trunk">
      <div class="detail-content">
        <p v-if="deleteError" class="error">{{ deleteError }}</p>

        <form class="edit-form" autocomplete="off" @submit="saveEdit">
          <p v-if="saveError" id="trunk-edit-error" class="error" role="alert">{{ saveError }}</p>
          <CosTrunkWarning v-for="warning in savedCosWarnings" :key="warning" :message="`Saved: ${warning}`" />

          <div class="edit-actions edit-actions-top">
            <button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
            <button type="button" class="secondary" @click="cancelEdit">Cancel</button>
            <button
              v-if="!isManufacturedFleetEgress"
              type="button"
              class="action-delete"
              :disabled="deleting"
              @click="askConfirmDelete"
            >
              {{ deleting ? 'Deleting…' : 'Delete' }}
            </button>
          </div>

          <h2 class="detail-heading">Identity</h2>
          <div class="form-fields">
            <FormReadonly
              v-if="isReadOnly('shortuid')"
              id="edit-identity-shortuid"
              label="UID"
              :value="trunk.shortuid ?? '—'"
              class="readonly-identity"
            />
            <FormField
              v-else
              id="edit-identity-shortuid"
              :model-value="trunk.shortuid ?? '—'"
              label="UID"
              disabled
              class="readonly-identity"
            />
            <FormReadonly
              v-if="isReadOnly('id')"
              id="edit-identity-id"
              label="KSUID"
              :value="trunk.id ?? '—'"
              class="readonly-identity"
            />
            <FormField
              v-else
              id="edit-identity-id"
              :model-value="trunk.id ?? '—'"
              label="KSUID"
              disabled
              class="readonly-identity"
            />
            <FormReadonly
              v-if="isReadOnly('pkey') || isManufacturedFleetEgress"
              id="edit-identity-pkey"
              label="Name"
              help-pkey="trunkname"
              :value="editPkey || '—'"
              class="readonly-identity"
            />
            <FormField
              v-else
              id="edit-identity-pkey"
              v-model="editPkey"
              label="Name"
              help-pkey="trunkname"
              type="text"
              placeholder="e.g. mytrunk"
            />
            <FormField
              id="edit-cname"
              v-model="editCname"
              label="Common name"
              type="text"
              placeholder="Display name"
            />
            <FormReadonly
              v-if="isReadOnly('transport')"
              id="edit-identity-transport"
              label="Transport"
              :value="trunk.transport ?? 'udp'"
              class="readonly-identity"
            />
            <FormField
              v-else
              id="edit-identity-transport"
              :model-value="trunk.transport ?? 'udp'"
              label="Transport"
              disabled
              class="readonly-identity"
            />
            <FormReadonly
              v-if="isReadOnly('technology') || editTechnology === 'IAX2' || isManufacturedFleetEgress"
              id="edit-identity-technology"
              label="Technology"
              :value="editTechnology === 'IAX2' ? 'IAX2 (legacy — not supported)' : editTechnology || 'SIP'"
              class="readonly-identity"
            />
            <FormSelect
              v-else
              id="edit-technology"
              v-model="editTechnology"
              label="Technology"
              :options="['SIP']"
            />
            <FormField
              id="edit-description"
              v-model="editDescription"
              label="Description (optional)"
              type="text"
            />
            <FormReadonly
              v-if="isManufacturedFleetEgress"
              id="edit-host-readonly"
              label="Host"
              :value="editHost || '—'"
              class="readonly-identity"
            />
          </div>

          <h2 class="detail-heading">Settings</h2>
          <div class="form-fields">
            <FormSelect
              v-if="editTechnology === 'SIP' && !isManufacturedFleetEgress"
              id="edit-pjsipreg"
              v-model="editPjsipreg"
              label="SIP registration"
              help-pkey="pjsipreg"
              :options="sipPjsipregOptions"
            />
            <FormField
              v-if="!isManufacturedFleetEgress"
              id="edit-host"
              v-model="editHost"
              label="Host"
              type="text"
              :required="true"
              placeholder="e.g. sip.example.com, IP, or dynamic (accept-reg)"
            />
            <FormField
              v-if="!isManufacturedFleetEgress"
              id="edit-username"
              v-model="editUsername"
              label="Username"
              type="text"
              autocomplete="off"
            />
            <FormField
              v-if="!isManufacturedFleetEgress"
              id="edit-peername"
              v-model="editPeername"
              label="Peername"
              type="text"
              autocomplete="off"
            />
            <FormField
              v-if="!isManufacturedFleetEgress"
              id="edit-trunkname"
              v-model="editTrunkname"
              label="Trunkname"
              type="text"
              autocomplete="off"
            />
            <FormField
              v-if="!isManufacturedFleetEgress"
              id="edit-password"
              v-model="editPassword"
              label="Password"
              type="text"
              obscure
              placeholder="Leave blank to keep current"
              autocomplete="off"
            />
            <FormToggle
              id="edit-callprogress"
              v-model="editCallprogress"
              label="Call progress"
              yes-value="YES"
              no-value="NO"
            />
            <FormToggle
              v-if="!isManufacturedFleetEgress"
              id="edit-privileged"
              v-model="editPrivileged"
              label="Privileged"
              yes-value="YES"
              no-value="NO"
            />
            <!-- Fleet Egress: keep dialplan knobs under Settings (no Advanced demotion). -->
            <template v-if="isManufacturedFleetEgress">
              <FormField id="edit-callerid" v-model="editCallerid" label="Caller ID" type="text" hide-help />
              <FormField id="edit-inprefix" v-model="editInprefix" label="In prefix" type="text" />
              <FormField
                id="edit-transform"
                v-model="editTransform"
                label="Outbound transform"
                type="text"
                :placeholder="countryConfig ? `e.g. ${countryConfig.transform}` : ''"
              />
              <CosTrunkWarning :transform="editTransform" :fleet="isFleetNode()" :active="editActive === 'YES'" />
              <CountryCallWarnings
                kind="trunk"
                :enabled="!!countryConfig && auth.isAdmin"
                :params="{ trunk: trunk?.shortuid || trunk?.pkey, inbound_transform: editInboundTransform }"
              />
              <FormField
                v-if="supportsCosMap"
                id="edit-cos_map"
                v-model="editCosMap"
                label="CoS mappings and service codes"
                help-pkey="cos_map"
                type="text"
                :multiline="true"
                datablock
                :rows="3"
                placeholder="e.g. 101"
              />
            </template>
          </div>

          <template v-if="!isManufacturedFleetEgress">
            <h2 class="detail-heading">Advanced</h2>
            <div class="form-fields">
              <FormField id="edit-callerid" v-model="editCallerid" label="Caller ID" type="text" hide-help />
              <FormToggle
                v-if="supportsSendPai"
                id="edit-send_pai"
                v-model="editSendPai"
                label="Send P-Asserted-Identity (PAID)"
                yes-value="YES"
                no-value="NO"
                hide-help
                :disabled="isReadOnly('send_pai')"
                hint="Enable this for trusted carriers that require P-Asserted-Identity, such as Gamma. Direct calls send the tenant caller ID on this header. Hairpin calls keep the original caller on From and send the tenant caller ID on P-Asserted-Identity. Withheld callers remain withheld using a Privacy header."
              />
              <TrunkIdentityFields
                v-if="supportsIdentityPolicy"
                v-model="editIdentity"
                :disabled="isReadOnly('identity_policy')"
              />
              <FormField id="edit-inprefix" v-model="editInprefix" label="In prefix" type="text" />
              <FormField id="edit-match" v-model="editMatch" label="Match" type="text" />
              <FormField
                id="edit-transform"
                v-model="editTransform"
                label="Outbound transform"
                type="text"
                :placeholder="countryConfig ? `e.g. ${countryConfig.transform}` : ''"
              />
              <CosTrunkWarning :transform="editTransform" :fleet="isFleetNode()" :active="editActive === 'YES'" />
              <FormField
                v-if="supportsCosMap"
                id="edit-cos_map"
                v-model="editCosMap"
                label="CoS mappings and service codes"
                help-pkey="cos_map"
                type="text"
                :multiline="true"
                datablock
                :rows="3"
                placeholder="e.g. 101 5551234=+4419245551234"
              />
              <FormField
                id="edit-inbound_transform"
                v-model="editInboundTransform"
                label="Inbound transform"
                type="text"
                :placeholder="countryConfig ? `e.g. ${countryConfig.inbound_transform}` : 'e.g. 0:+44 for UK national DIDs'"
              />
              <p v-if="countryConfig?.inbound_transform" class="country-hint">
                Suggested inbound transform for {{ countryLabel(countryConfig) }}, if the carrier sends
                national numbers:
                <code>{{ countryConfig.inbound_transform }}</code>.
                <button
                  v-if="auth.isAdmin && !isReadOnly('inbound_transform')"
                  type="button"
                  class="country-use"
                  @click="editInboundTransform = countryConfig.inbound_transform; markDirty()"
                >
                  Use suggested inbound transform
                </button>
              </p>
              <CountryCallWarnings
                kind="trunk"
                :enabled="!!countryConfig && auth.isAdmin"
                :params="{ trunk: trunk?.shortuid || trunk?.pkey, inbound_transform: editInboundTransform }"
              />
              <FormField
                v-if="auth.isAdmin"
                id="edit-pjsip_overlay"
                v-model="editPjsipOverlay"
                label="PJSIP overlay"
                type="text"
                placeholder="Thin overlay fragment (type= + keys)"
                :multiline="true"
                datablock
                :rows="8"
              />
            </div>
          </template>

          <div class="edit-actions">
            <button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
            <button type="button" class="secondary" @click="cancelEdit">Cancel</button>
            <button
              v-if="!isManufacturedFleetEgress"
              type="button"
              class="action-delete"
              :disabled="deleting"
              @click="askConfirmDelete"
            >
              {{ deleting ? 'Deleting…' : 'Delete' }}
            </button>
          </div>
        </form>
      </div>
    </template>

    <DeleteConfirmModal
      :show="confirmDeleteOpen"
      title="Delete trunk?"
      :loading="deleting"
      @confirm="confirmAndDelete"
      @cancel="cancelConfirmDelete"
    >
      <template #body>
        <p>
          Trunk <strong>{{ trunk?.pkey ?? '—' }}</strong> will be permanently deleted. This cannot
          be undone.
        </p>
      </template>
    </DeleteConfirmModal>
  </div>
</template>

<style scoped>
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
.detail-view {
  max-width: 52rem;
}
.loading,
.error {
  margin-top: 1rem;
}
.error {
  color: #dc2626;
}
.detail-content {
  margin-top: 1rem;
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
/* Non-updateable identity fields (Name, UID, KSUID, Transport) – low-light */
.readonly-identity :deep(.form-field-label),
.readonly-identity :deep(.form-readonly) {
  color: #94a3b8;
}
.readonly-identity :deep(.form-readonly) {
  background-color: #f1f5f9;
  border-color: #e2e8f0;
}
.fleet-egress-hint {
  margin: 0.5rem 0 0;
  font-size: 0.875rem;
  color: #475569;
  max-width: 40rem;
}
.fleet-active-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.55rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: #166534;
  background: #dcfce7;
  border-radius: 0.375rem;
}
.edit-form {
  margin-bottom: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-width: 52rem;
}
.edit-actions {
  display: flex;
  gap: 0.5rem;
}
.edit-actions button {
  padding: 0.375rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 500;
  border-radius: 0.375rem;
  cursor: pointer;
}
.edit-actions button[type='submit'] {
  color: #fff;
  background: #2563eb;
  border: none;
}
.edit-actions button[type='submit']:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}
.edit-actions button.secondary {
  color: #64748b;
  background: transparent;
  border: 1px solid #e2e8f0;
}
.edit-actions button.secondary:hover {
  background: #f1f5f9;
}
.edit-actions button.action-delete {
  color: #fff;
  background: #dc2626;
  border: none;
}
.edit-actions button.action-delete:hover:not(:disabled) {
  background: #b91c1c;
}
.edit-actions button.action-delete:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}
</style>
