<script setup>
import { ref, computed, onMounted } from 'vue'
import { getApiClient } from '@/api/client'
import { useStickyFilter } from '@/composables/useStickyFilter'
import { firstErrorMessage } from '@/utils/formErrors'
import ListLoadingState from '@/components/ListLoadingState.vue'

const { filterText } = useStickyFilter('asterisk-files')
const files = ref([])
const loading = ref(true)
const error = ref('')
const filterInputRef = ref(null)

const filteredFiles = computed(() => {
  const list = files.value
  const q = (filterText.value || '').trim().toLowerCase()
  if (!q) return list
  return list.filter((f) => (f.filename || '').toLowerCase().includes(q))
})

async function loadFiles() {
  loading.value = true
  error.value = ''
  try {
    const res = await getApiClient().get('astfiles')
    files.value = res.files ?? []
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to load Asterisk files')
    files.value = []
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await loadFiles()
  filterInputRef.value?.focus()
})
</script>

<template>
  <div class="list-view astfiles-list-view">
    <header class="list-header">
      <div class="list-header-row">
        <h1>Asterisk Files</h1>
      </div>
      <p class="toolbar toolbar-filter">
        <input
          ref="filterInputRef"
          v-model="filterText"
          type="search"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          class="filter-input"
          placeholder="Filter by filename"
          aria-label="Filter by filename"
        />
      </p>
    </header>

    <section v-if="loading || error" class="list-states">
      <ListLoadingState v-if="loading" message="Loading Asterisk files from API…" />
      <p v-else-if="error" class="error">{{ error }}</p>
    </section>

    <section v-else class="list-body">
      <div v-if="files.length === 0" class="empty">No files found in /etc/asterisk.</div>
      <p v-else-if="filterText && filteredFiles.length === 0" class="empty">
        No files match the filter.
      </p>
      <table v-else class="table">
        <thead>
          <tr>
            <th>Filename</th>
            <th>Read-only</th>
            <th class="th-actions" title="Edit">
              <span class="action-icon" aria-hidden="true"
                ><svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="1em"
                  height="1em"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg
              ></span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="f in filteredFiles"
            :key="f.filename"
            :class="{ 'list-row-readonly': f.readonly }"
          >
            <td>{{ f.filename }}</td>
            <td>{{ f.readonly ? 'Yes' : 'No' }}</td>
            <td>
              <router-link
                :to="{ name: 'asterisk-file-detail', params: { filename: f.filename } }"
                class="cell-link cell-link-icon"
                :title="f.readonly ? 'View' : 'Edit'"
                :aria-label="(f.readonly ? 'View ' : 'Edit ') + f.filename"
              >
                <span class="action-icon" aria-hidden="true"
                  ><svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="1em"
                    height="1em"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg
                ></span>
              </router-link>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<style scoped>
.astfiles-list-view {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.list-header {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.list-header-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.list-header h1 {
  margin: 0;
}
.toolbar {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.toolbar-filter {
  margin: 0;
}
.filter-input {
  padding: 0.375rem 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.375rem;
  font-size: 1rem;
  min-width: 12rem;
}
.filter-input:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.2);
}
.list-states .error {
  margin: 0;
}
.loading {
  color: #64748b;
}
.error {
  color: #b91c1c;
}
.empty {
  color: #64748b;
}
.table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.table th,
.table td {
  padding: 0.5rem 0.75rem;
  text-align: left;
  border-bottom: 1px solid #e2e8f0;
}
.table th {
  font-weight: 600;
  color: #0f172a;
}
.th-actions {
  width: 3rem;
  cursor: default;
  white-space: nowrap;
}
.th-actions .action-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
}
.action-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.cell-link {
  color: #2563eb;
  text-decoration: none;
}
.cell-link-icon {
  padding: 0.25rem;
}
.cell-link-icon .action-icon {
  color: inherit;
}
.cell-link:hover {
  text-decoration: underline;
}
.table tbody tr:hover {
  background: #f8fafc;
}
</style>
