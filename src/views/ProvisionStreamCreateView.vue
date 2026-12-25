<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useToastStore } from '@/stores/toast'
import { loadTenantOptions } from '@/utils/loadTenantOptions'
import { firstErrorMessage } from '@/utils/formErrors'
import PanelBackLink from '@/components/PanelBackLink.vue'
import DeleteConfirmModal from '@/components/DeleteConfirmModal.vue'
import FormField from '@/components/forms/FormField.vue'
import FormSelect from '@/components/forms/FormSelect.vue'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()

const tenants = ref([])
const cluster = ref(String(route.query.cluster || ''))
const pkey = ref('')
const body = ref('')
const notes = ref('')
const saving = ref(false)
const saveError = ref('')
const confirmEmptyOpen = ref(false)

const tenantOptions = computed(() =>
  tenants.value
    .map((t) => ({ shortuid: t.shortuid, pkey: t.pkey ?? t.shortuid }))
    .filter((t) => t.shortuid)
)

const tenantSelectOptions = computed(() =>
  tenantOptions.value.map((t) => ({ value: t.shortuid, label: t.pkey }))
)

function goBack() {
  router.push({ name: 'provision-streams', query: { cluster: cluster.value } })
}

async function fetchTenants() {
  try {
    tenants.value = await loadTenantOptions()
    if (!cluster.value && tenants.value.length) {
      cluster.value = String(tenants.value[0].shortuid)
    }
  } catch {
    tenants.value = []
  }
}

async function doCreate() {
  saving.value = true
  saveError.value = ''
  try {
    const res = await getApiClient().post('provision-streams', {
      cluster: cluster.value,
      pkey: pkey.value.trim(),
      body: body.value,
      notes: notes.value || null
    })
    toast.success('Created')
    if (res.warnings?.length) toast.info(res.warnings[0])
    router.push({
      name: 'provision-stream-detail',
      params: { name: res.name },
      query: { cluster: cluster.value, source: 'customer' }
    })
  } catch (err) {
    saveError.value = firstErrorMessage(err, 'Create failed')
  } finally {
    saving.value = false
  }
}

function onCreateClick() {
  if (!pkey.value.trim()) {
    saveError.value = 'Name is required'
    return
  }
  if (String(body.value || '').trim() === '') {
    confirmEmptyOpen.value = true
    return
  }
  doCreate()
}

onMounted(fetchTenants)
</script>

<template>
  <div class="create-view provision-stream-create">
    <PanelBackLink :to="{ name: 'provision-streams', query: { cluster } }" label="Provision streams">
      <h1>New customer fragment</h1>
    </PanelBackLink>

    <form class="form" @submit.prevent="onCreateClick">
      <p v-if="saveError" class="error" role="alert">{{ saveError }}</p>
      <div class="actions actions-top">
        <button type="submit" :disabled="saving">
          {{ saving ? 'Creating…' : 'Create' }}
        </button>
        <button type="button" class="secondary" @click="goBack">Cancel</button>
      </div>

      <div class="form-fields">
        <FormSelect
          id="provision-stream-create-tenant"
          v-model="cluster"
          label="Tenant"
          :options="tenantSelectOptions"
        />
        <FormField
          id="pkey"
          v-model="pkey"
          label="Name"
          required
          placeholder="site.ReceptionBLF"
          hint="Prefer site.… — must not match a System filename."
        />
        <FormField id="notes" v-model="notes" label="Notes" />
        <FormField
          id="body"
          v-model="body"
          label="Body"
          multiline
          datablock
          :rows="14"
          placeholder="Only lines to add or change…"
        />
      </div>

      <div class="actions">
        <button type="submit" :disabled="saving">
          {{ saving ? 'Creating…' : 'Create' }}
        </button>
        <button type="button" class="secondary" @click="goBack">Cancel</button>
      </div>
    </form>

    <DeleteConfirmModal
      :show="confirmEmptyOpen"
      title="Create with empty body?"
      body-text="Body is empty. Create anyway?"
      confirm-label="Create empty"
      @cancel="confirmEmptyOpen = false"
      @confirm="doCreate"
    />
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
.form-fields {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.form-fields :deep(.form-input-datablock) {
  font-size: 0.85rem;
  line-height: 1.45;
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
  box-sizing: border-box;
  height: 2.5rem;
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
