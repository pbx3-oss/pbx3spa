<script setup>
import { ref } from 'vue'
import { getApiClient } from '@/api/client'
import { useToastStore } from '@/stores/toast'
import { firstErrorMessage } from '@/utils/formErrors'
import FormField from '@/components/forms/FormField.vue'
import FormToggle from '@/components/forms/FormToggle.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'

const toast = useToastStore()
const password = ref('')
const error = ref('')
const busy = ref(false)
const confirmOpen = ref(false)
const result = ref('')

const flags = ref({
  db: 'NO',
  firewall: 'NO',
  backups: 'NO',
  snapshots: 'NO',
  greetings: 'NO',
  voicemail: 'NO',
  recordings: 'NO',
  cdrs: 'NO',
  logs: 'NO'
})

const items = [
  { key: 'db', label: 'Reset database', hint: 'Clears tenants and extensions. Keeps instance identity and admin logins.' },
  { key: 'firewall', label: 'Reset firewall', hint: 'Restore the UFW baseline allow-list.' },
  { key: 'backups', label: 'Delete backups' },
  { key: 'snapshots', label: 'Delete snapshots' },
  { key: 'greetings', label: 'Delete user greetings' },
  { key: 'voicemail', label: 'Delete voicemail' },
  { key: 'recordings', label: 'Delete recordings' },
  { key: 'cdrs', label: 'Delete CDRs' },
  { key: 'logs', label: 'Clear Asterisk logs' }
]

function selectedKeys() {
  return items.filter((item) => flags.value[item.key] === 'YES').map((item) => item.key)
}

function askConfirm() {
  error.value = ''
  result.value = ''
  if (!password.value) {
    error.value = 'Enter your current password.'
    return
  }
  if (selectedKeys().length === 0) {
    error.value = 'Select at least one item to reset.'
    return
  }
  confirmOpen.value = true
}

async function doReset() {
  busy.value = true
  error.value = ''
  try {
    const body = { password: password.value }
    for (const item of items) {
      body[item.key] = flags.value[item.key] === 'YES'
    }
    const data = await getApiClient().post('factory-reset', body)
    result.value = data?.message ?? 'Factory reset completed.'
    toast.show(result.value)
    password.value = ''
    confirmOpen.value = false
  } catch (err) {
    error.value = firstErrorMessage(err, 'Factory reset failed')
    toast.show(error.value, 'error')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="factory-reset-view">
    <h1>Factory reset</h1>
    <p class="list-legend">
      Destructive instance reset. Confirm with your current password. Hostname, SSH, DHCP, and
      LDAP are left unchanged.
    </p>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="result" class="ok">{{ result }}</p>

    <div class="flag-list">
      <div v-for="item in items" :key="item.key" class="flag-row">
        <FormToggle
          :id="`reset-${item.key}`"
          v-model="flags[item.key]"
          :label="item.label"
          yes-value="YES"
          no-value="NO"
        />
        <p v-if="item.hint" class="hint">{{ item.hint }}</p>
      </div>
    </div>

    <FormField
      id="factory-password"
      v-model="password"
      label="Current password"
      type="text"
      :obscure="true"
      autocomplete="off"
    />

    <p class="actions">
      <button type="button" class="danger" :disabled="busy" @click="askConfirm">
        {{ busy ? 'Resetting…' : 'Factory reset' }}
      </button>
    </p>

    <ConfirmModal
      :show="confirmOpen"
      title="Run factory reset?"
      confirm-label="Reset"
      variant="danger"
      :loading="busy"
      @confirm="doReset"
      @cancel="confirmOpen = false"
    >
      <template #body>
        <p>This cannot be undone. Selected: {{ selectedKeys().join(', ') }}.</p>
      </template>
    </ConfirmModal>
  </div>
</template>

<style scoped>
.factory-reset-view {
  max-width: 40rem;
}
.list-legend {
  color: #64748b;
  margin: 0 0 1rem;
}
.flag-list {
  margin: 0 0 1.25rem;
}
.flag-row {
  margin-bottom: 0.75rem;
}
.hint {
  margin: 0.15rem 0 0 0;
  color: #64748b;
  font-size: 0.875rem;
}
.actions {
  margin-top: 1rem;
}
.danger {
  background: #b91c1c;
  color: #fff;
  border: none;
  border-radius: 0.375rem;
  padding: 0.5rem 0.9rem;
  cursor: pointer;
}
.danger:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.error {
  color: #b91c1c;
}
.ok {
  color: #166534;
}
</style>
