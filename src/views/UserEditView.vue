<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useToastStore } from '@/stores/toast'
import { fieldErrors, firstErrorMessage } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import ListLoadingState from '@/components/ListLoadingState.vue'
import PanelBackLink from '@/components/PanelBackLink.vue'
import { loadTenantOptions } from '@/utils/loadTenantOptions'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()

const userId = computed(() => route.params.id)

const loading = ref(true)
const loadError = ref('')
const name = ref('')
const email = ref('')
const abilityAdmin = ref(false)
const abilityTenant = ref(false)
const abilityRecordings = ref(false)
const abilityDesk = ref(false)
const selectedClusters = ref([])
const selectedExtensionId = ref('')
const tenants = ref([])
const extensions = ref([])

const saveError = ref('')
const saving = ref(false)

const newPassword = ref('')
const newPasswordConfirm = ref('')
const passwordError = ref('')
const resettingPassword = ref(false)
const twoFactorEnabled = ref(false)
const clearing2fa = ref(false)
const clear2faError = ref('')

const showClusterPicker = computed(() => !abilityAdmin.value)
function extensionMatchesSelectedTenants(ext) {
  const keys = new Set(selectedClusters.value.map(String))
  const cluster = String(ext.cluster ?? '')
  const tenantPkey = String(ext.tenant_pkey ?? '')
  if (keys.has(cluster) || (tenantPkey && keys.has(tenantPkey))) return true
  return tenants.value.some((t) => {
    const shortuid = String(t.shortuid ?? '')
    const pkey = String(t.pkey ?? '')
    const selected = keys.has(shortuid) || keys.has(pkey)
    if (!selected) return false
    return (
      cluster === shortuid || cluster === pkey || tenantPkey === pkey || tenantPkey === shortuid
    )
  })
}

const deskChoices = computed(() => {
  const list = extensions.value
  if (abilityAdmin.value || selectedClusters.value.length === 0) return list
  return list.filter((e) => extensionMatchesSelectedTenants(e))
})

const deskSelectOptions = computed(() =>
  deskChoices.value.map((e) => ({
    value: String(e.id),
    label: `${e.pkey} — ${e.desc || e.cname || e.shortuid} (${e.cluster})`
  }))
)

function normalizeAbilities(raw) {
  if (Array.isArray(raw)) return raw.map(String)
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed.map(String)
    } catch {
      /* plain ability string */
    }
    return raw ? [raw] : []
  }
  return []
}

function applyUser(user) {
  name.value = user.name ?? ''
  email.value = user.email ?? ''
  const ab = normalizeAbilities(user.abilities)
  abilityAdmin.value = ab.includes('admin')
  abilityTenant.value = ab.includes('tenant')
  abilityRecordings.value = ab.includes('recordings')
  abilityDesk.value = ab.includes('desk')
  selectedExtensionId.value = user.extension_id ? String(user.extension_id) : ''
  const clusters = user.allowed_clusters
  selectedClusters.value = Array.isArray(clusters) ? clusters.map(String) : []
  twoFactorEnabled.value = Boolean(user.two_factor_enabled)
}

function buildAbilities() {
  if (abilityAdmin.value) return ['admin']
  const a = []
  if (abilityTenant.value) a.push('tenant')
  if (abilityRecordings.value) a.push('recordings')
  if (abilityDesk.value) a.push('desk')
  return a
}

async function loadTenants() {
  try {
    tenants.value = await loadTenantOptions()
  } catch {
    tenants.value = []
  }
}

async function loadExtensions() {
  try {
    const response = await getApiClient().get('extensions')
    extensions.value = Array.isArray(response) ? response : []
  } catch {
    extensions.value = []
  }
}

async function loadUser() {
  if (!userId.value) return
  loading.value = true
  loadError.value = ''
  saveError.value = ''
  passwordError.value = ''
  try {
    const response = await getApiClient().get(`auth/users/${encodeURIComponent(userId.value)}`)
    const row = Array.isArray(response) ? response[0] : response
    if (!row || row.id == null) {
      loadError.value = 'User not found'
      return
    }
    applyUser(row)
  } catch (err) {
    loadError.value = firstErrorMessage(err, 'Failed to load user')
  } finally {
    loading.value = false
  }
}

function yn(flag) {
  return flag ? 'YES' : 'NO'
}

function tenantToggleLabel(t) {
  const name = t.pkey || t.name || t.shortuid
  return t.shortuid ? `${name} (${t.shortuid})` : String(name ?? '')
}

function setCluster(id, on) {
  const s = String(id)
  const i = selectedClusters.value.indexOf(s)
  if (on && i < 0) selectedClusters.value.push(s)
  if (!on && i >= 0) selectedClusters.value.splice(i, 1)
}

async function onSaveProfile(e) {
  e.preventDefault()
  saveError.value = ''

  const abilities = buildAbilities()
  if (abilities.length === 0) {
    saveError.value = 'Select at least one ability (admin, tenant, recordings, and/or desk)'
    return
  }

  if (!abilityAdmin.value && selectedClusters.value.length === 0) {
    saveError.value = 'Select at least one tenant (allowed clusters) for a non-admin user'
    return
  }

  if (abilityDesk.value && !selectedExtensionId.value) {
    saveError.value = 'Desk users require a linked extension'
    return
  }

  saving.value = true
  try {
    const body = {
      name: name.value.trim(),
      email: email.value.trim(),
      abilities,
      allowed_clusters: abilityAdmin.value ? [] : selectedClusters.value,
      extension_id: selectedExtensionId.value || null,
      portable: !abilityAdmin.value
    }
    const updated = await getApiClient().put(`auth/users/${encodeURIComponent(userId.value)}`, body)
    if (updated?.tokens_revoked) {
      toast.show('User saved — sessions revoked (re-login required)')
    } else {
      toast.show('User saved')
    }
    if (updated && !Array.isArray(updated) && updated.id != null) {
      applyUser(updated)
    } else {
      await loadUser()
    }
  } catch (err) {
    const errors = fieldErrors(err)
    if (errors) {
      const first = Object.values(errors).flat()
      saveError.value = Array.isArray(first) ? first[0] : first
    } else {
      saveError.value = firstErrorMessage(err, 'Failed to save user')
    }
  } finally {
    saving.value = false
  }
}

async function onForcePassword(e) {
  e.preventDefault()
  passwordError.value = ''

  if (newPassword.value !== newPasswordConfirm.value) {
    passwordError.value = 'Password and confirmation do not match'
    return
  }
  if (newPassword.value.length < 8) {
    passwordError.value = 'Password must be at least 8 characters'
    return
  }

  resettingPassword.value = true
  try {
    await getApiClient().put(`auth/users/${encodeURIComponent(userId.value)}/password`, {
      password: newPassword.value,
      password_confirmation: newPasswordConfirm.value
    })
    toast.show('Password reset — all sessions revoked')
    newPassword.value = ''
    newPasswordConfirm.value = ''
  } catch (err) {
    const errors = fieldErrors(err)
    if (errors) {
      const first = Object.values(errors).flat()
      passwordError.value = Array.isArray(first) ? first[0] : first
    } else {
      passwordError.value = firstErrorMessage(err, 'Failed to reset password')
    }
  } finally {
    resettingPassword.value = false
  }
}

async function onClearTwoFactor() {
  clear2faError.value = ''
  if (
    !window.confirm(
      'Clear two-factor authentication for this user? They can sign in with password only until they re-enroll. All sessions will be revoked.'
    )
  ) {
    return
  }
  clearing2fa.value = true
  try {
    await getApiClient().delete(`auth/users/${encodeURIComponent(userId.value)}/2fa`)
    toast.show('2FA cleared — sessions revoked')
    twoFactorEnabled.value = false
  } catch (err) {
    clear2faError.value = firstErrorMessage(err, 'Failed to clear 2FA')
  } finally {
    clearing2fa.value = false
  }
}

function goBack() {
  router.push({ name: 'users' })
}

watch(userId, loadUser)

onMounted(async () => {
  await loadTenants()
  await loadExtensions()
  await loadUser()
})
</script>

<template>
  <div class="edit-view">
    <PanelBackLink :to="{ name: 'users' }" label="Users" class="edit-header">
      <h1>Edit user</h1>
    </PanelBackLink>

    <ListLoadingState v-if="loading" message="Loading user…" />
    <p v-else-if="loadError" class="form-error">{{ loadError }}</p>

    <template v-else>
      <form class="edit-form" @submit="onSaveProfile">
        <p v-if="saveError" class="form-error">{{ saveError }}</p>

        <div class="edit-actions edit-actions-top">
          <button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
          <button type="button" class="secondary" @click="goBack">Cancel</button>
        </div>

        <section class="form-section">
          <h2 class="section-title">Identity</h2>
          <FormField
            id="name"
            v-model="name"
            label="Name"
            required
            placeholder="Display name"
            autocomplete="name"
          />
          <FormField
            id="email"
            v-model="email"
            label="Email"
            type="email"
            required
            placeholder="user@example.com"
            autocomplete="email"
            hide-help
          />
        </section>

        <section class="form-section">
          <h2 class="section-title">Abilities</h2>
          <p class="hint">
            Admin is the full instance and does not travel with a tenant. Tenant covers day-to-day
            panels and Commit. Recordings is listen and download. Desk is My desk self-service.
          </p>
          <div class="form-fields">
            <FormToggle
              id="abilityAdmin"
              :model-value="yn(abilityAdmin)"
              label="Admin"
              hide-help
              @update:model-value="abilityAdmin = $event === 'YES'"
            />
            <FormToggle
              id="abilityTenant"
              :model-value="yn(abilityTenant)"
              label="Tenant"
              hide-help
              :disabled="abilityAdmin"
              @update:model-value="abilityTenant = $event === 'YES'"
            />
            <FormToggle
              id="abilityRecordings"
              :model-value="yn(abilityRecordings)"
              label="Recordings"
              hide-help
              :disabled="abilityAdmin"
              @update:model-value="abilityRecordings = $event === 'YES'"
            />
            <FormToggle
              id="abilityDesk"
              :model-value="yn(abilityDesk)"
              label="Desk"
              hide-help
              @update:model-value="abilityDesk = $event === 'YES'"
            />
          </div>
        </section>

        <section class="form-section">
          <h2 class="section-title">Linked desk</h2>
          <p class="hint">
            Optional for admin and tenant. Required when Desk is selected. One extension maps to one
            user.
          </p>
          <FormSelect
            id="extensionId"
            v-model="selectedExtensionId"
            label="Linked desk"
            hide-label
            hide-help
            empty-text="None"
            :options="deskSelectOptions"
          />
        </section>

        <section v-if="showClusterPicker" class="form-section">
          <h2 class="section-title">Allowed tenants</h2>
          <p class="hint">
            Customer users are scoped to these clusters and should move with the tenant.
          </p>
          <div v-if="!tenants.length" class="hint">No tenants loaded.</div>
          <div v-else class="form-fields">
            <FormToggle
              v-for="t in tenants"
              :id="'cluster-' + (t.shortuid || t.pkey)"
              :key="t.shortuid || t.pkey || t.id"
              :model-value="selectedClusters.includes(String(t.shortuid || t.pkey)) ? 'YES' : 'NO'"
              :label="tenantToggleLabel(t)"
              hide-help
              @update:model-value="setCluster(t.shortuid || t.pkey, $event === 'YES')"
            />
          </div>
        </section>

        <div class="edit-actions">
          <button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
          <button type="button" class="secondary" @click="goBack">Cancel</button>
        </div>
      </form>

      <form class="edit-form password-form" @submit="onForcePassword">
        <section class="form-section">
          <h2 class="section-title">Force new password</h2>
          <p class="hint">Sets a new password and revokes all of this user’s sessions.</p>
          <FormField
            id="newPassword"
            v-model="newPassword"
            label="New password"
            type="password"
            required
            autocomplete="new-password"
            hide-help
          />
          <FormField
            id="newPasswordConfirm"
            v-model="newPasswordConfirm"
            label="Confirm new password"
            type="password"
            required
            autocomplete="new-password"
            hide-help
          />
        </section>

        <p v-if="passwordError" class="form-error">{{ passwordError }}</p>

        <div class="form-actions">
          <button type="submit" class="btn-submit" :disabled="resettingPassword">
            {{ resettingPassword ? 'Resetting…' : 'Reset password' }}
          </button>
        </div>
      </form>

      <section v-if="twoFactorEnabled" class="edit-form password-form">
        <h2 class="section-title">Two-factor authentication</h2>
        <p class="hint">
          This user has authenticator 2FA enabled. Clear it if they are locked out (recovery codes
          lost).
        </p>
        <p v-if="clear2faError" class="form-error">{{ clear2faError }}</p>
        <div class="form-actions">
          <button
            type="button"
            class="btn-danger"
            :disabled="clearing2fa"
            @click="onClearTwoFactor"
          >
            {{ clearing2fa ? 'Clearing…' : 'Clear 2FA' }}
          </button>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.edit-view {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  max-width: 52rem;
}
.edit-header {
  margin: 0;
}
.edit-header h1 {
  margin: 0;
}
.edit-form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.password-form {
  margin-top: 0.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid #e2e8f0;
}
.form-section {
  margin: 0;
}
.section-title {
  font-size: 1rem;
  font-weight: 600;
  margin: 0 0 0.75rem 0;
  color: #0f172a;
}
.hint {
  margin: 0 0 0.75rem;
  font-size: 0.875rem;
  color: #64748b;
}
.form-fields {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.form-error {
  margin: 0;
  color: #dc2626;
  font-size: 0.9375rem;
}
.form-actions {
  display: flex;
  gap: 0.75rem;
  margin-top: 0.5rem;
}
.edit-actions {
  display: flex;
  gap: 0.5rem;
}
.edit-actions-top {
  margin-bottom: 0.25rem;
  padding-bottom: 1.25rem;
  border-bottom: 1px solid #e2e8f0;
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
.btn-submit {
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  font-size: 0.9375rem;
  cursor: pointer;
  border: none;
  background: #2563eb;
  color: #fff;
}
.btn-submit:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.btn-danger {
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  font-size: 0.9375rem;
  cursor: pointer;
  border: none;
  background: #dc2626;
  color: #fff;
}
.btn-danger:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
