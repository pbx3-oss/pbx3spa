<script setup>
import { ref, computed, onMounted } from 'vue'
import { getApiClient } from '@/api/client'
import { useToastStore } from '@/stores/toast'
import { normalizeList } from '@/utils/listResponse'
import { loadTenantOptions } from '@/utils/loadTenantOptions'
import { useStickyFilter, useStickySort } from '@/composables/useStickyFilter'
import { firstErrorMessage } from '@/utils/formErrors'
import ListActiveChip from '@/components/ListActiveChip.vue'
import DeleteConfirmModal from '@/components/DeleteConfirmModal.vue'
import ListLoadingState from '@/components/ListLoadingState.vue'
import { exportListToCsv } from '@/utils/exportCsv'
import { notifyConfigSaved } from '@/utils/commitStatus'
import {
  describeCosDestinations,
  findCosTenant,
  hasInternational,
  internationalSummary,
  withoutInternational
} from '@/utils/cosInternational'

const { filterText } = useStickyFilter('cosrules')
const toast = useToastStore()
const cosrules = ref([])
const tenants = ref([])
const loading = ref(true)
const error = ref('')
const deleteError = ref('')
const deletingShortuid = ref(null)
const confirmDeleteShortuid = ref(null)
const exportPdfLoading = ref(false)
const { sortKey, sortOrder } = useStickySort('cosrules', { defaultKey: 'cname' })

const clusterToTenantPkey = computed(() => {
  const map = new Map()
  for (const t of tenants.value) {
    if (t.id != null) map.set(String(t.id), t.pkey ?? t.id)
    if (t.shortuid != null) map.set(String(t.shortuid), t.pkey ?? t.shortuid)
    if (t.pkey != null) map.set(String(t.pkey), t.pkey)
  }
  return map
})

function tenantPkeyDisplay(item) {
  const cl = item.cluster
  if (cl == null || cl === '') return '—'
  return clusterToTenantPkey.value.get(String(cl)) ?? cl
}

function ruleTenant(item) {
  return findCosTenant(tenants.value, item.cluster)
}

function destinationsDisplay(item) {
  return describeCosDestinations(item.dialplan, ruleTenant(item))
}

const filteredCosrules = computed(() => {
  const list = cosrules.value
  const q = (filterText.value || '').trim().toLowerCase()
  if (!q) return list
  const map = clusterToTenantPkey.value
  return list.filter((item) => {
    const pkey = (item.pkey ?? '').toString().toLowerCase()
    const cluster = (item.cluster ?? '').toString().toLowerCase()
    const tenant = (map.get(String(item.cluster)) ?? item.cluster ?? '').toString().toLowerCase()
    const cname = (item.cname ?? '').toString().toLowerCase()
    const dialplan = `${item.dialplan ?? ''} ${destinationsDisplay(item)}`.toLowerCase()
    const description = (item.description ?? '').toString().toLowerCase()
    return (
      pkey.includes(q) ||
      cluster.includes(q) ||
      tenant.includes(q) ||
      cname.includes(q) ||
      dialplan.includes(q) ||
      description.includes(q)
    )
  })
})

function sortValue(item, key) {
  if (key === 'cluster') return tenantPkeyDisplay(item)
  if (key === 'dialplan')
    return hasInternational(item.dialplan) ? destinationsDisplay(item) : String(item.dialplan ?? '')
  const v = item[key]
  if (v == null || v === '') return ''
  return String(v)
}

const sortedCosrules = computed(() => {
  const list = [...filteredCosrules.value]
  const key = sortKey.value
  const order = sortOrder.value
  list.sort((a, b) => {
    const va = sortValue(a, key).toLowerCase()
    const vb = sortValue(b, key).toLowerCase()
    let cmp = 0
    if (va < vb) cmp = -1
    else if (va > vb) cmp = 1
    return order === 'asc' ? cmp : -cmp
  })
  return list
})

function setSort(k) {
  if (sortKey.value === k) sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  else {
    sortKey.value = k
    sortOrder.value = 'asc'
  }
}

function sortClass(k) {
  if (sortKey.value !== k) return ''
  return sortOrder.value === 'asc' ? 'sort-asc' : 'sort-desc'
}

const cosruleExportColumns = computed(() => [
  { key: 'cname', label: 'Name' },
  { key: 'pkey', label: 'Key' },
  { key: 'cluster', label: 'Tenant', getValue: (c) => tenantPkeyDisplay(c) },
  { key: 'active', label: 'Active' },
  { key: 'dialplan', label: 'Prefixes' },
  {
    key: 'blocked_destinations',
    label: 'Blocked destinations',
    getValue: (c) => destinationsDisplay(c)
  },
  { key: 'orideopen', label: 'Tenant-wide Standard' },
  { key: 'orideclosed', label: 'Tenant-wide After-hours' },
  { key: 'description', label: 'Description' }
])

function doExportCsv() {
  exportListToCsv(sortedCosrules.value, cosruleExportColumns.value, 'cosrules.csv')
  toast.show('CSV downloaded')
}

async function doExportPdf() {
  exportPdfLoading.value = true
  try {
    const blob = await getApiClient().getBlob('cosrules/export/pdf')
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'cosrules.pdf'
    a.click()
    URL.revokeObjectURL(url)
    toast.show('PDF downloaded')
  } catch (err) {
    toast.show(firstErrorMessage(err, 'Export failed'), 'error')
  } finally {
    exportPdfLoading.value = false
  }
}

async function loadCosrules() {
  loading.value = true
  error.value = ''
  try {
    const [cosRes, tRes] = await Promise.all([getApiClient().get('cosrules'), loadTenantOptions()])
    cosrules.value = normalizeList(cosRes, 'cosrules') || normalizeList(cosRes)
    tenants.value = normalizeList(tRes, 'tenants')
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to load Class of Service rules')
  } finally {
    loading.value = false
  }
}

function askConfirmDelete(shortuid) {
  confirmDeleteShortuid.value = shortuid
  deleteError.value = ''
}

function cancelConfirmDelete() {
  confirmDeleteShortuid.value = null
}

async function confirmAndDelete(shortuid) {
  if (confirmDeleteShortuid.value !== shortuid) return
  deleteError.value = ''
  deletingShortuid.value = shortuid
  try {
    await getApiClient().delete(`cosrules/${encodeURIComponent(shortuid)}`)
    await loadCosrules()
    notifyConfigSaved(toast, 'Class of Service rule deleted')
  } catch (err) {
    deleteError.value = firstErrorMessage(err, 'Failed to delete Class of Service rule')
  } finally {
    confirmDeleteShortuid.value = null
    deletingShortuid.value = null
  }
}

onMounted(loadCosrules)
</script>

<template>
  <div class="list-view">
    <header class="list-header">
      <h1>CoS rules</h1>
      <p class="lede">
        Deny packs of +E.164 prefixes. Assign packs to phones via
        <router-link :to="{ name: 'cosprofiles' }">CoS profiles</router-link>. Use
        <strong>Tenant-wide</strong> to force a rule onto every profile.
      </p>
      <p class="lede">
        A rule can block specific number prefixes or all international calls.
        <strong>Block international calls</strong> blocks every external number outside the tenant's
        country dialing code. For example, a United Kingdom tenant blocks numbers outside +44, and a
        United States tenant blocks numbers outside +1. The United States, Canada, and other
        countries and territories share +1.
      </p>
      <p class="toolbar">
        <router-link :to="{ name: 'cosrule-create' }" class="add-btn">Create</router-link>
        <button
          type="button"
          class="export-btn"
          :disabled="sortedCosrules.length === 0"
          @click="doExportCsv"
        >
          Export CSV
        </button>
        <button
          type="button"
          class="export-btn"
          :disabled="sortedCosrules.length === 0 || exportPdfLoading"
          @click="doExportPdf"
        >
          {{ exportPdfLoading ? 'Exporting…' : 'Export PDF' }}
        </button>
        <input
          v-model="filterText"
          type="search"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          class="filter-input"
          placeholder="Filter by key, tenant, name, or prefixes"
          aria-label="Filter Class of Service rules"
        />
      </p>
    </header>

    <section v-if="loading || error || deleteError || cosrules.length === 0" class="list-states">
      <ListLoadingState v-if="loading" message="Loading Class of Service rules from API…" />
      <p v-else-if="error" class="error">{{ error }}</p>
      <p v-if="deleteError" class="error">{{ deleteError }}</p>
      <div v-else-if="cosrules.length === 0" class="empty">No Class of Service rules.</div>
    </section>

    <section v-else class="list-body">
      <p v-if="filterText && filteredCosrules.length === 0" class="empty">
        No rules match the filter.
      </p>
      <table v-else class="table">
        <thead>
          <tr>
            <th
              class="th-sortable"
              title="Click to sort"
              :class="sortClass('cname')"
              @click="setSort('cname')"
            >
              Name
            </th>
            <th
              class="th-sortable"
              title="Click to sort"
              :class="sortClass('pkey')"
              @click="setSort('pkey')"
            >
              Key
            </th>
            <th
              class="th-sortable"
              title="Click to sort"
              :class="sortClass('cluster')"
              @click="setSort('cluster')"
            >
              Tenant
            </th>
            <th
              class="th-sortable"
              title="Click to sort"
              :class="sortClass('active')"
              @click="setSort('active')"
            >
              Active
            </th>
            <th
              class="th-sortable"
              title="Click to sort"
              :class="sortClass('dialplan')"
              @click="setSort('dialplan')"
            >
              Blocked destinations
            </th>
            <th
              class="th-sortable th-floor"
              title="Tenant-wide (Standard) — click to sort"
              :class="sortClass('orideopen')"
              @click="setSort('orideopen')"
            >
              Tenant-wide<br />Standard
            </th>
            <th
              class="th-sortable th-floor"
              title="Tenant-wide (After-hours) — click to sort"
              :class="sortClass('orideclosed')"
              @click="setSort('orideclosed')"
            >
              Tenant-wide<br />After-hours
            </th>
            <th
              class="th-sortable"
              title="Click to sort"
              :class="sortClass('description')"
              @click="setSort('description')"
            >
              Description
            </th>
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
            <th class="th-actions" title="Delete">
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
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                  <line x1="10" x2="10" y1="11" y2="17" />
                  <line x1="14" x2="14" y1="11" y2="17" /></svg
              ></span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="c in sortedCosrules"
            :key="c.shortuid || c.id || (c.cluster || '') + '-' + (c.pkey || '')"
          >
            <td>{{ c.cname ?? '—' }}</td>
            <td>{{ c.pkey }}</td>
            <td>{{ tenantPkeyDisplay(c) }}</td>
            <ListActiveChip :active="c.active" />
            <td
              class="td-dialplan"
              :class="{ 'td-dialplan--international': hasInternational(c.dialplan) }"
              :title="destinationsDisplay(c)"
            >
              <template v-if="hasInternational(c.dialplan)">
                <div>{{ internationalSummary(ruleTenant(c)) }}</div>
                <div v-if="withoutInternational(c.dialplan)" class="td-additional-prefixes">
                  Also blocks: {{ withoutInternational(c.dialplan) }}
                </div>
              </template>
              <template v-else>
                {{ c.dialplan != null && String(c.dialplan).trim() !== '' ? c.dialplan : '—' }}
              </template>
            </td>
            <td>{{ c.orideopen ?? '—' }}</td>
            <td>{{ c.orideclosed ?? '—' }}</td>
            <td>{{ c.description ?? '—' }}</td>
            <td>
              <router-link
                v-if="c.shortuid"
                :to="{ name: 'cosrule-detail', params: { shortuid: c.shortuid } }"
                class="cell-link cell-link-icon"
                title="Edit"
                aria-label="Edit"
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
              <span v-else style="opacity: 0.5">—</span>
            </td>
            <td>
              <button
                v-if="c.shortuid"
                type="button"
                class="cell-link cell-link-delete cell-link-icon"
                :disabled="deletingShortuid === c.shortuid"
                :title="deletingShortuid === c.shortuid ? 'Deleting…' : 'Delete'"
                @click="askConfirmDelete(c.shortuid)"
              >
                <span
                  v-if="deletingShortuid === c.shortuid"
                  class="action-icon action-icon-spin"
                  aria-hidden="true"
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
                    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                    <path d="M16 21h5v-5" /></svg
                ></span>
                <span v-else class="action-icon" aria-hidden="true"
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
                    <path d="M3 6h18" />
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    <line x1="10" x2="10" y1="11" y2="17" />
                    <line x1="14" x2="14" y1="11" y2="17" /></svg
                ></span>
              </button>
              <span v-else style="opacity: 0.5">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <DeleteConfirmModal
      :show="!!confirmDeleteShortuid"
      title="Delete Class of Service rule?"
      :loading="deletingShortuid === confirmDeleteShortuid"
      @confirm="confirmDeleteShortuid && confirmAndDelete(confirmDeleteShortuid)"
      @cancel="cancelConfirmDelete"
    >
      <template #body>
        <p>This Class of Service rule will be permanently deleted. This cannot be undone.</p>
      </template>
    </DeleteConfirmModal>
  </div>
</template>

<style scoped>
.list-view {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.list-header {
  margin: 0;
}
.lede {
  margin: 0.35rem 0 0;
  font-size: 0.9375rem;
  color: #64748b;
  max-width: 44rem;
}
.lede a {
  color: #2563eb;
}
.list-states,
.list-body {
  margin: 0;
}
.error,
.empty {
  margin-top: 0;
}
.error {
  color: #dc2626;
}
.table {
  margin-top: 0;
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9375rem;
}
.table th,
.table td {
  padding: 0.5rem 0.75rem;
  text-align: left;
  border-bottom: 1px solid #e2e8f0;
}
.table th {
  font-weight: 600;
  color: #475569;
  background: #f8fafc;
}
.cell-immutable {
  color: var(--pbx-text-muted);
  background: transparent;
}
.th-sortable {
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
}
.th-floor {
  white-space: normal;
  max-width: 6.5rem;
  line-height: 1.2;
  vertical-align: bottom;
  font-size: 0.8125rem;
}
.th-floor br {
  display: block;
  content: '';
}
.th-sortable::before {
  content: '\21C5';
  font-size: 0.7em;
  color: #94a3b8;
  margin-left: 0.2em;
  font-weight: normal;
}
.th-sortable.sort-asc::before,
.th-sortable.sort-desc::before {
  content: none;
}
.th-sortable:hover {
  background: #f1f5f9;
}
.th-sortable.sort-asc::after {
  content: ' \2191';
  font-size: 0.75em;
  color: #64748b;
}
.th-sortable.sort-desc::after {
  content: ' \2193';
  font-size: 0.75em;
  color: #64748b;
}
.th-actions {
  cursor: default;
  white-space: nowrap;
}
.action-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.action-icon-spin {
  animation: action-icon-spin 0.8s linear infinite;
}
@keyframes action-icon-spin {
  to {
    transform: rotate(360deg);
  }
}
.cell-link-icon {
  padding: 0.25rem;
}
.table tbody tr:hover {
  background: #f8fafc;
}
.cell-link {
  color: #2563eb;
  text-decoration: none;
  background: none;
  border: none;
  padding: 0;
  font: inherit;
  cursor: pointer;
}
.cell-link:hover {
  text-decoration: underline;
}
.cell-link-delete {
  color: #dc2626;
}
.cell-link:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}
.toolbar {
  margin: 0.75rem 0 0 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
}
.add-btn {
  display: inline-block;
  padding: 0.5rem 1rem;
  font-size: 0.9375rem;
  font-weight: 500;
  color: #fff;
  background: #2563eb;
  border-radius: 0.375rem;
  text-decoration: none;
}
.add-btn:hover {
  background: #1d4ed8;
}
.export-btn {
  padding: 0.5rem 1rem;
  font-size: 0.9375rem;
  font-weight: 500;
  color: #475569;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 0.375rem;
  cursor: pointer;
}
.export-btn:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #cbd5e1;
}
.export-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.filter-input {
  padding: 0.5rem 0.75rem;
  font-size: 0.9375rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.375rem;
  min-width: 16rem;
}
.filter-input:focus {
  outline: none;
  border-color: #2563eb;
}
/* Long prefix snippets: one line + tooltip via title */
.td-dialplan {
  max-width: 16rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: top;
}
.td-dialplan--international {
  min-width: 12rem;
  white-space: normal;
  overflow-wrap: anywhere;
}
.td-additional-prefixes {
  margin-top: 0.25rem;
}
</style>
