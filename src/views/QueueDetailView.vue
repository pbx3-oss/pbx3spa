<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useSchema } from '@/composables/useSchema'
import { useToastStore } from '@/stores/toast'
import { normalizeList } from '@/utils/listResponse'
import { loadTenantOptions } from '@/utils/loadTenantOptions'
import { firstErrorMessage } from '@/utils/formErrors'
import { validateQueuePkey } from '@/utils/validation'
import {
  buildGreetnumSelectOptions,
  filterGreetingsForTenant,
  greetingNumberFromStored
} from '@/utils/greetingSelectOptions'
import FormField from '@/components/forms/FormField.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import FormReadonly from '@/components/forms/FormReadonly.vue'
import DeleteConfirmModal from '@/components/DeleteConfirmModal.vue'
import PanelBackLink from '@/components/PanelBackLink.vue'
import DetailActiveStatusBar from '@/components/DetailActiveStatusBar.vue'
import { useAuthStore } from '@/stores/auth'
import { useUnsavedForm } from '@/composables/useUnsavedForm'
import { refreshCommitStatusUi } from '@/utils/commitStatus'
const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const auth = useAuthStore()
const { getSchema, ensureFetched } = useSchema()
const { markDirty, beginHydrate, markClean } = useUnsavedForm()
function isReadOnly(field) {
  return getSchema('queues')?.read_only?.includes(field) ?? false
}
const queue = ref(null)
const tenants = ref([])
const destinations = ref(null)
const destinationsLoading = ref(false)
const greetingRecords = ref([])
const greetingsLoading = ref(false)
const loading = ref(true)
const error = ref('')
const editPkey = ref('')
const editActive = ref('YES')
const editCluster = ref('default')
const editCname = ref('')
const editDescription = ref('')
const editDevicerec = ref('None')
const editOutcome = ref('None')
const editDivert = ref('None')
const editGreetnum = ref('None')
const editMembers = ref('')
const editMusicclass = ref('')
const editOptions = ref('')
const editRetry = ref('')
const editWrapuptime = ref('')
const editMaxlen = ref('')
const editStrategy = ref('ringall')
const editTimeout = ref('')
const editCallerTimeout = ref('')
const editAlertinfo = ref('')
const editQueueOverlay = ref('')
const saveError = ref('')
const saving = ref(false)
const deleteError = ref('')
const deleting = ref(false)
const confirmDeleteOpen = ref(false)

const shortuid = computed(() => route.params.shortuid)

// Tenant Resolution Pattern (PANEL_PATTERN.md): resolve API cluster (id, shortuid, or pkey) to pkey for dropdown (same as list display)
const tenantShortuidToPkey = computed(() => {
  const map = {}
  for (const t of tenants.value) {
    if (t.id != null) map[String(t.id)] = t.pkey ?? t.id
    if (t.shortuid != null) map[String(t.shortuid)] = t.pkey ?? t.shortuid
    if (t.pkey != null) map[String(t.pkey)] = t.pkey
  }
  return map
})

const tenantOptions = computed(() => {
  const list = tenants.value.map((t) => t.pkey).filter(Boolean)
  return [...new Set(list)].sort((a, b) => String(a).localeCompare(String(b)))
})

const tenantOptionsForSelect = computed(() => {
  const list = tenantOptions.value
  const cur = editCluster.value
  if (cur && !list.includes(cur))
    return [cur, ...list].sort((a, b) => String(a).localeCompare(String(b)))
  return list
})

const devicerecOptions = ['None', 'Inbound', 'default']
const strategyOptions = [
  'ringall',
  'roundrobin',
  'leastrecent',
  'fewestcalls',
  'random',
  'rrmemory'
]

function normalizeDevicerec(v) {
  const s = (v ?? '').toString().trim()
  if (!s || s === '-') return 'None'
  if (s === 'OTR' || s === 'OTRR') return 'default'
  if (devicerecOptions.includes(s)) return s
  return 'None'
}

const destinationGroups = computed(() => {
  const d = destinations.value
  if (!d || typeof d !== 'object') return {}
  return {
    Queues: Array.isArray(d.Queues) ? d.Queues : [],
    Extensions: Array.isArray(d.Extensions) ? d.Extensions : [],
    IVRs: Array.isArray(d.IVRs) ? d.IVRs : [],
    CustomApps: Array.isArray(d.CustomApps) ? d.CustomApps : [],
    Voicemail: Array.isArray(d.Voicemail) ? d.Voicemail : []
  }
})

const greetnumOptions = computed(() =>
  buildGreetnumSelectOptions(
    filterGreetingsForTenant(greetingRecords.value, tenants.value, editCluster.value),
    editGreetnum.value
  )
)

async function loadGreetingRecords() {
  greetingsLoading.value = true
  try {
    const response = await getApiClient().get('greetingrecords')
    greetingRecords.value = normalizeList(response, 'greetingrecords') || normalizeList(response)
  } catch {
    greetingRecords.value = []
  } finally {
    greetingsLoading.value = false
  }
}

async function loadDestinations() {
  const c = editCluster.value
  if (!c) {
    destinations.value = null
    return
  }
  destinationsLoading.value = true
  try {
    const response = await getApiClient().get('destinations', { params: { cluster: c } })
    destinations.value = response && typeof response === 'object' ? response : null
  } catch {
    destinations.value = null
  } finally {
    destinationsLoading.value = false
  }
}

async function fetchTenants() {
  try {
    tenants.value = await loadTenantOptions()
  } catch {
    tenants.value = []
  }
}

async function fetchQueue() {
  if (!shortuid.value) return
  beginHydrate()
  loading.value = true
  error.value = ''
  try {
    queue.value = await getApiClient().get(`queues/${encodeURIComponent(shortuid.value)}`)
    const q = queue.value
    const clusterRaw = q?.cluster ?? 'default'
    editCluster.value = tenantShortuidToPkey.value[clusterRaw] ?? clusterRaw
    editPkey.value = q?.pkey ?? ''
    editActive.value = q?.active === 'NO' ? 'NO' : 'YES'
    editCname.value = q?.cname ?? ''
    editDescription.value = q?.description ?? ''
    editOutcome.value = q?.outcome != null && String(q.outcome).trim() !== '' ? String(q.outcome) : 'None'
    editDevicerec.value = normalizeDevicerec(q?.devicerec)
    editAlertinfo.value = q?.alertinfo ?? ''
    editDivert.value = q?.divert != null && String(q.divert).trim() !== '' ? String(q.divert) : 'None'
    editGreetnum.value = greetingNumberFromStored(q?.greetnum)
    editMembers.value = q?.members ?? ''
    editMusicclass.value = q?.musicclass ?? ''
    editOptions.value = q?.options ?? ''
    editQueueOverlay.value = q?.queue_overlay ?? ''
    editRetry.value = q?.retry != null && q?.retry !== '' ? String(q.retry) : ''
    editWrapuptime.value = q?.wrapuptime != null && q?.wrapuptime !== '' ? String(q.wrapuptime) : ''
    editMaxlen.value = q?.maxlen != null && q?.maxlen !== '' ? String(q.maxlen) : ''
    editStrategy.value = strategyOptions.includes(q?.strategy) ? q.strategy : 'ringall'
    editTimeout.value = q?.timeout != null && q?.timeout !== '' ? String(q.timeout) : ''
    editCallerTimeout.value =
      q?.caller_timeout != null && q?.caller_timeout !== '' ? String(q.caller_timeout) : ''
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to load queue')
    queue.value = null
  } finally {
    loading.value = false
  }
  if (editCluster.value) await loadDestinations()
  await markClean()
}

onMounted(async () => {
  await ensureFetched()
  await Promise.all([fetchTenants(), loadGreetingRecords()])
  await fetchQueue()
})
watch(shortuid, fetchQueue)
watch(editCluster, () => {
  loadDestinations()
  const valid = new Set(greetnumOptions.value.map((o) => o.value))
  if (!valid.has(editGreetnum.value)) editGreetnum.value = 'None'
})

function goBack() {
  router.push({ name: 'queues' })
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
  const pkeyErr = validateQueuePkey(editPkey.value)
  if (pkeyErr) {
    saveError.value = pkeyErr
    return
  }
  saving.value = true
  try {
    const body = {
      pkey: editPkey.value.trim() || undefined,
      active: editActive.value,
      cluster: editCluster.value.trim(),
      cname: editCname.value.trim() === '' ? null : editCname.value.trim(),
      description: editDescription.value.trim() || undefined,
      devicerec: editDevicerec.value || 'None',
      alertinfo: editAlertinfo.value.trim() || undefined,
      greetnum:
        editGreetnum.value && editGreetnum.value !== 'None' ? editGreetnum.value : 'None',
      members: editMembers.value.trim() || undefined,
      musicclass: editMusicclass.value.trim() || undefined,
      options: editOptions.value.trim() || undefined,
      outcome: editOutcome.value.trim() || 'None',
      divert: editDivert.value.trim() || 'None',
      strategy: editStrategy.value,
      maxlen: parseInt(editMaxlen.value, 10),
      retry: parseInt(editRetry.value, 10),
      timeout: parseInt(editTimeout.value, 10),
      wrapuptime: parseInt(editWrapuptime.value, 10)
    }
    if (Number.isNaN(body.maxlen)) delete body.maxlen
    else if (body.maxlen === 0) body.maxlen = 0
    if (Number.isNaN(body.retry)) delete body.retry
    if (Number.isNaN(body.timeout)) delete body.timeout
    if (Number.isNaN(body.wrapuptime)) delete body.wrapuptime
    const callerRaw = String(editCallerTimeout.value ?? '').trim()
    if (callerRaw === '') {
      body.caller_timeout = null
    } else {
      const callerNum = parseInt(callerRaw, 10)
      body.caller_timeout = Number.isNaN(callerNum) || callerNum <= 0 ? null : callerNum
    }
    if (auth.isAdmin) {
      body.queue_overlay = editQueueOverlay.value.trim() || null
    }
    await getApiClient().put(`queues/${encodeURIComponent(shortuid.value)}`, body)
    await fetchQueue()
    refreshCommitStatusUi()
    toast.show(`Queue ${queue.value?.pkey ?? ''} saved`)
  } catch (err) {
    saveError.value = firstErrorMessage(err, 'Failed to update queue')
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
    await getApiClient().delete(`queues/${encodeURIComponent(shortuid.value)}`)
    toast.show(`Queue deleted`)
    router.push({ name: 'queues' })
  } catch (err) {
    deleteError.value = firstErrorMessage(err, 'Failed to delete queue')
  } finally {
    deleting.value = false
    confirmDeleteOpen.value = false
  }
}

const displayName = computed(() => queue.value?.pkey ?? '')

const panelTitleTenantSuffix = computed(() => {
  if (!queue.value) return ''
  const t = String(editCluster.value ?? '').trim()
  if (!t) return ''
  return ` (${t})`
})
</script>

<template>
  <div class="detail-view" @keydown="onKeydown" @input="markDirty" @change="markDirty">
    <PanelBackLink :to="{ name: 'queues' }" label="Queues">
      <div class="detail-panel-head">
        <div class="detail-title-status-row">
          <h1 class="detail-panel-title">
            Edit Queue {{ displayName }}{{ panelTitleTenantSuffix }}
          </h1>
          <DetailActiveStatusBar v-if="queue" v-model="editActive" toggle-id="edit-queue-active" />
        </div>
        <p v-if="queue && editActive === 'NO'" class="detail-active-inactive-hint" role="status">
          Inactive queues do not accept calls until you activate this record and commit the change.
        </p>
      </div>
    </PanelBackLink>

    <p v-if="loading" class="loading">Loading…</p>
    <p v-else-if="error" class="error">{{ error }}</p>
    <template v-else-if="queue">
      <div class="detail-content">
        <p v-if="deleteError" class="error">{{ deleteError }}</p>

        <form class="edit-form" @submit="saveEdit">
          <p v-if="saveError" id="queue-edit-error" class="error" role="alert">{{ saveError }}</p>

          <div class="edit-actions edit-actions-top">
            <button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
            <button type="button" class="secondary" @click="cancelEdit">Cancel</button>
            <button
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
            <template v-if="queue.shortuid != null && queue.shortuid !== ''">
              <FormReadonly
                v-if="isReadOnly('shortuid')"
                id="edit-identity-shortuid"
                label="UID"
                :value="queue.shortuid ?? '—'"
                class="readonly-identity"
              />
              <FormField
                v-else
                id="edit-identity-shortuid"
                :model-value="queue.shortuid ?? '—'"
                label="UID"
                disabled
                class="readonly-identity"
              />
            </template>
            <template v-if="queue.id != null && queue.id !== ''">
              <FormReadonly
                v-if="isReadOnly('id')"
                id="edit-identity-id"
                label="KSUID"
                :value="queue.id ?? '—'"
                class="readonly-identity"
              />
              <FormField
                v-else
                id="edit-identity-id"
                :model-value="queue.id ?? '—'"
                label="KSUID"
                disabled
                class="readonly-identity"
              />
            </template>
            <FormReadonly
              v-if="isReadOnly('pkey')"
              id="edit-identity-pkey"
              label="Queue Dial"
              help-pkey="qdd"
              :value="editPkey || '—'"
              class="readonly-identity"
            />
            <FormField
              v-else
              id="edit-identity-pkey"
              v-model="editPkey"
              label="Queue Dial"
              help-pkey="qdd"
              type="text"
              inputmode="numeric"
              placeholder="e.g. 100"
            />
            <FormField
              id="edit-cname"
              v-model="editCname"
              label="Common name"
              type="text"
              placeholder="Display name"
            />
            <FormSelect
              id="edit-cluster"
              v-model="editCluster"
              label="Tenant (required)"
              :options="tenantOptionsForSelect"
              :required="true"
            />
            <FormField
              id="edit-description"
              v-model="editDescription"
              label="Description"
              type="text"
            />
          </div>

          <h2 class="detail-heading">Options</h2>
          <div class="form-fields">
            <FormSelect
              id="edit-devicerec"
              v-model="editDevicerec"
              label="Device recording (required)"
              :options="devicerecOptions"
              :required="true"
            />
            <FormSelect
              id="edit-strategy"
              v-model="editStrategy"
              label="Queue Strategy"
              help-pkey="queuestrategy"
              :options="strategyOptions"
            />
            <FormSelect
              id="edit-greetnum"
              v-model="editGreetnum"
              label="Pre-queue greeting"
              help-pkey="preannounce"
              :options="greetnumOptions"
              :loading="greetingsLoading"
            />
            <FormField
              id="edit-options"
              v-model="editOptions"
              label="Options"
              type="text"
              placeholder="e.g. CiIknrtT"
            />
            <FormField
              id="edit-musicclass"
              v-model="editMusicclass"
              label="Music class"
              type="text"
            />
            <FormField
              id="edit-members"
              v-model="editMembers"
              label="Members"
              type="text"
              placeholder="Whitespace-separated member list"
            />
          </div>

          <h2 class="detail-heading">Timing &amp; limits</h2>
          <div class="form-fields">
            <FormField
              id="edit-timeout"
              v-model="editTimeout"
              label="Agent Ring Timeout (seconds)"
              type="text"
              inputmode="numeric"
              placeholder="e.g. 30"
            />
            <FormField
              id="edit-caller-timeout"
              v-model="editCallerTimeout"
              label="Caller Max Wait (seconds)"
              help-pkey="caller_timeout"
              type="text"
              inputmode="numeric"
              placeholder="blank = unlimited"
            />
            <FormField
              id="edit-retry"
              v-model="editRetry"
              label="Retry delay (seconds)"
              type="text"
              inputmode="numeric"
              placeholder="e.g. 1"
            />
            <FormField
              id="edit-wrapuptime"
              v-model="editWrapuptime"
              label="Wrap-up time"
              type="text"
              inputmode="numeric"
              placeholder="seconds"
            />
            <FormField
              id="edit-maxlen"
              v-model="editMaxlen"
              label="Max length"
              type="text"
              inputmode="numeric"
              placeholder="0 = unlimited"
            />
            <FormSelect
              id="edit-outcome"
              v-model="editOutcome"
              label="Outcome"
              :options="['None', 'operator']"
              :option-groups="destinationGroups"
              :loading="destinationsLoading"
              aria-label="Queue timeout outcome"
            />
            <FormSelect
              id="edit-divert"
              v-model="editDivert"
              label="Divert"
              :options="['None', 'operator']"
              :option-groups="destinationGroups"
              :loading="destinationsLoading"
              aria-label="Queue divert target"
            />
          </div>

          <h2 class="detail-heading">Advanced</h2>
          <div class="form-fields">
            <FormField id="edit-alertinfo" v-model="editAlertinfo" label="Alert info" type="text" />
            <FormField
              v-if="auth.isAdmin"
              id="edit-queue-overlay"
              v-model="editQueueOverlay"
              label="Queue overlay"
              help-pkey="queue_overlay"
              type="text"
              placeholder="Thin overlay fragment (key=value lines)"
              :multiline="true"
              datablock
              :rows="8"
            />
          </div>

          <div class="edit-actions">
            <button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
            <button type="button" class="secondary" @click="cancelEdit">Cancel</button>
            <button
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
      title="Delete queue?"
      :loading="deleting"
      @confirm="confirmAndDelete"
      @cancel="cancelConfirmDelete"
    >
      <template #body>
        <p>
          Queue <strong>{{ displayName }}</strong> will be permanently deleted. This cannot be
          undone.
        </p>
      </template>
    </DeleteConfirmModal>
  </div>
</template>

<style scoped>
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
.readonly-identity :deep(.form-field-label),
.readonly-identity :deep(.form-readonly) {
  color: #94a3b8;
}
.readonly-identity :deep(.form-readonly) {
  background-color: #f1f5f9;
  border-color: #e2e8f0;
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
