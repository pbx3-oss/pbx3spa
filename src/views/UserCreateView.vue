<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useToastStore } from '@/stores/toast'
import { fieldErrors } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import PanelBackLink from '@/components/PanelBackLink.vue'
import { loadTenantOptions } from '@/utils/loadTenantOptions'
import { useUnsavedForm } from '@/composables/useUnsavedForm'

const router = useRouter()
const toast = useToastStore()
const { markDirty, beginHydrate, markClean } = useUnsavedForm()
const name = ref('')
const email = ref('')
const password = ref('')
const passwordConfirm = ref('')
const abilityAdmin = ref(false)
const abilityTenant = ref(true)
const abilityRecordings = ref(false)
const abilityDesk = ref(false)
const selectedClusters = ref([])
const selectedExtensionId = ref('')
const tenants = ref([])
const extensions = ref([])
const error = ref('')
const loading = ref(false)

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

function resetForm() {
  name.value = ''
  email.value = ''
  password.value = ''
  passwordConfirm.value = ''
  abilityAdmin.value = false
  abilityTenant.value = true
  abilityRecordings.value = false
  abilityDesk.value = false
  selectedClusters.value = []
  selectedExtensionId.value = ''
  error.value = ''
}

function buildAbilities() {
  const a = []
  if (abilityAdmin.value) {
    a.push('admin')
    return a
  }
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

async function onSubmit(e) {
  e.preventDefault()
  error.value = ''

  if (password.value !== passwordConfirm.value) {
    error.value = 'Password and confirmation do not match'
    return
  }

  if (password.value.length < 1) {
    error.value = 'Password is required'
    return
  }

  const abilities = buildAbilities()
  if (abilities.length === 0) {
    error.value = 'Select at least one ability (admin, tenant, recordings, and/or desk)'
    return
  }

  if (!abilityAdmin.value && selectedClusters.value.length === 0) {
    error.value = 'Select at least one tenant (allowed clusters) for a non-admin user'
    return
  }

  if (abilityDesk.value && !selectedExtensionId.value) {
    error.value = 'Desk users require a linked extension'
    return
  }

  loading.value = true
  try {
    const body = {
      name: name.value.trim(),
      email: email.value.trim(),
      password: password.value,
      abilities,
      allowed_clusters: abilityAdmin.value ? [] : selectedClusters.value,
      extension_id: selectedExtensionId.value || null,
      portable: !abilityAdmin.value
    }
    await getApiClient().post('auth/register', body)
    toast.show(`User ${email.value.trim()} created`)
    resetForm()
    router.push({ name: 'users' })
  } catch (err) {
    const errors = fieldErrors(err)
    if (errors) {
      const first = Object.values(errors).flat()
      error.value = Array.isArray(first) ? first[0] : first
    } else {
      error.value = err.data?.message || err.message || 'Failed to create user'
    }
  } finally {
    loading.value = false
  }
}

function goBack() {
  router.push({ name: 'users' })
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

onMounted(async () => {
  beginHydrate()
  resetForm()
  loadTenants()
  loadExtensions()
  await markClean()
})
</script>

<template>
  <div class="create-view" @input="markDirty" @change="markDirty">
    <PanelBackLink :to="{ name: 'users' }" label="Users" class="create-header">
      <h1>Create user</h1>
    </PanelBackLink>

    <form class="create-form" @submit="onSubmit">
      <p v-if="error" class="form-error">{{ error }}</p>

      <div class="actions actions-top">
        <button type="submit" :disabled="loading">
          {{ loading ? 'Creating…' : 'Create' }}
        </button>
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
        <h2 class="section-title">Password</h2>
        <FormField
          id="password"
          v-model="password"
          label="Password"
          type="password"
          required
          placeholder="Password"
          autocomplete="new-password"
          hide-help
        />
        <FormField
          id="passwordConfirm"
          v-model="passwordConfirm"
          label="Confirm password"
          type="password"
          required
          placeholder="Confirm password"
          autocomplete="new-password"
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

      <div class="actions">
        <button type="submit" :disabled="loading">
          {{ loading ? 'Creating…' : 'Create' }}
        </button>
        <button type="button" class="secondary" @click="goBack">Cancel</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.create-view {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  max-width: 52rem;
}
.create-header {
  margin: 0;
}
.create-header h1 {
  margin: 0;
}
.create-form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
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
.actions {
  display: flex;
  gap: 0.5rem;
}
.actions-top {
  margin-bottom: 0.25rem;
  padding-bottom: 1.25rem;
  border-bottom: 1px solid #e2e8f0;
}
.actions button {
  padding: 0.375rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 500;
  border-radius: 0.375rem;
  cursor: pointer;
}
.actions button[type='submit'] {
  color: #fff;
  background: #2563eb;
  border: none;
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
