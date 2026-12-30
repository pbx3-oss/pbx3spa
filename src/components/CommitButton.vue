<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getApiClient } from '@/api/client'
import { useToastStore } from '@/stores/toast'
import { useUnsavedFormStore } from '@/stores/unsavedForm'
import { firstErrorMessage } from '@/utils/formErrors'
import ConfirmModal from '@/components/ConfirmModal.vue'
import { COMMIT_STATUS_REFRESH_EVENT } from '@/utils/commitStatus'

/** Panels that hide a clean Commit button. Dirty Commit stays visible so pending applies are not lost. */
const COMMIT_HIDDEN_WHEN_CLEAN_PREFIXES = [
  '/backup',
  '/snapshots',
  '/certificates',
  '/firewall',
  '/fail2ban',
  '/factory-reset',
  '/help-messages',
  '/logs',
  '/recordings',
  '/cdr',
  '/users',
  '/clidblocks',
  '/provision-streams'
]

const route = useRoute()
const toast = useToastStore()
const unsavedForm = useUnsavedFormStore()

const commitDirty = ref(false)
const actionBusy = ref(false)
const showUnsavedWarn = ref(false)
const showCommitConfirm = ref(false)
const cosWarnings = ref([])

const hideWhenClean = computed(() => {
  const path = route.path.replace(/\/$/, '') || '/'
  return COMMIT_HIDDEN_WHEN_CLEAN_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(prefix + '/')
  )
})

const showCommitButton = computed(() => !hideWhenClean.value || commitDirty.value)

async function fetchCommitStatus() {
  try {
    const response = await getApiClient().get('syscommands/commitstatus')
    commitDirty.value = response?.dirty === true
    cosWarnings.value = Array.isArray(response?.cos_warnings) ? response.cos_warnings : []
  } catch {
    commitDirty.value = false
  }
}

async function showApplyConfirm() {
  await fetchCommitStatus()
  showCommitConfirm.value = true
}

function openCommitConfirm() {
  if (unsavedForm.dirty) {
    showUnsavedWarn.value = true
    return
  }
  showApplyConfirm()
}

function cancelUnsavedWarn() {
  showUnsavedWarn.value = false
}

function proceedWithoutSaving() {
  showUnsavedWarn.value = false
  showApplyConfirm()
}

function cancelCommitConfirm() {
  showCommitConfirm.value = false
}

async function runCommit() {
  showCommitConfirm.value = false
  actionBusy.value = true
  try {
    await getApiClient().get('syscommands/commit')
    await fetchCommitStatus()
    toast.show('Committed')
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Commit failed'), 'error')
  } finally {
    actionBusy.value = false
  }
}

onMounted(() => {
  fetchCommitStatus()
  window.addEventListener(COMMIT_STATUS_REFRESH_EVENT, fetchCommitStatus)
})

onUnmounted(() => {
  window.removeEventListener(COMMIT_STATUS_REFRESH_EVENT, fetchCommitStatus)
})

watch(
  () => route.path,
  () => {
    fetchCommitStatus()
  }
)

defineExpose({ refreshCommitStatus: fetchCommitStatus })
</script>

<template>
  <button
    v-if="showCommitButton"
    type="button"
    class="commit-btn"
    :class="{ 'commit-btn-dirty': commitDirty }"
    :disabled="actionBusy"
    :title="commitDirty ? 'Uncommitted changes – run generator and reload' : 'Config is in sync'"
    @click="openCommitConfirm"
  >
    {{ actionBusy ? 'Running…' : commitDirty ? 'Commit (pending)' : 'Commit' }}
  </button>

  <ConfirmModal
    :show="showUnsavedWarn"
    title="Unsaved changes"
    body-text="You have unsaved changes. You may commit without them or save your changes first."
    confirm-label="Proceed without saving"
    cancel-label="Cancel"
    variant="primary"
    @confirm="proceedWithoutSaving"
    @cancel="cancelUnsavedWarn"
  />

  <ConfirmModal
    :show="showCommitConfirm"
    title="Apply configuration?"
    body-text="Apply configuration (run Asterisk file generator)?"
    confirm-label="Apply"
    :loading="actionBusy"
    loading-label="Running…"
    variant="primary"
    @confirm="runCommit"
    @cancel="cancelCommitConfirm"
  >
    <template v-if="cosWarnings.length" #body>
      <p>Apply configuration (run Asterisk file generator)?</p>
      <ul class="cos-commit-warnings" role="status">
        <li v-for="warning in cosWarnings" :key="warning">{{ warning }}</li>
      </ul>
    </template>
  </ConfirmModal>
</template>

<style scoped>
.commit-btn {
  padding: 0.375rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: #fff;
  background: #2563eb;
  border: none;
  border-radius: 0.375rem;
  cursor: pointer;
}
.commit-btn:hover:not(:disabled) {
  background: #1d4ed8;
}
.commit-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}
.commit-btn.commit-btn-dirty {
  background: #dc2626;
}
.commit-btn.commit-btn-dirty:hover:not(:disabled) {
  background: #b91c1c;
}
.commit-btn:focus-visible {
  outline: 2px solid #fbbf24;
  outline-offset: 2px;
}
.cos-commit-warnings {
  margin: 0.75rem 0 0;
  padding: 0.65rem 0.75rem 0.65rem 1.75rem;
  border: 1px solid #fcd34d;
  border-radius: 0.375rem;
  background: #fffbeb;
  color: #78350f;
  max-height: 40vh;
  overflow-y: auto;
}
</style>
