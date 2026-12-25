<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { getApiClient } from '@/api/client'
import { useStickyFilter } from '@/composables/useStickyFilter'
import { firstErrorMessage } from '@/utils/formErrors'
import { formatCdrCalldate } from '@/utils/formatCdrCalldate'
import { timezoneLabel } from '@/utils/timezoneLabels'
import FormSelect from '@/components/forms/FormSelect.vue'

const { filterText: filterSearch } = useStickyFilter('cdr-search')
const filterFrom = ref('')
const filterTo = ref('')
const filterAccount = ref('')
const filterDisposition = ref('')

const rows = ref([])
const total = ref(0)
const available = ref(true)
const siteTimezone = ref('UTC')
const loading = ref(true)
const error = ref('')
const limit = ref(100)
const offset = ref(0)

const DISPOSITIONS = ['ANSWERED', 'NO ANSWER', 'BUSY', 'FAILED', 'CONGESTION']

const tzHint = computed(() => timezoneLabel(siteTimezone.value) || siteTimezone.value)

function displayCalldate(row) {
  return formatCdrCalldate(row?.calldate, siteTimezone.value)
}

const hasActiveFilter = computed(
  () =>
    filterFrom.value !== '' ||
    filterTo.value !== '' ||
    filterAccount.value.trim() !== '' ||
    filterDisposition.value !== '' ||
    filterSearch.value.trim() !== ''
)

const pageLabel = computed(() => {
  if (total.value === 0) return '0 rows'
  const start = offset.value + 1
  const end = Math.min(offset.value + rows.value.length, total.value)
  return `${start}–${end} of ${total.value}`
})

const canPrev = computed(() => offset.value > 0)
const canNext = computed(() => offset.value + rows.value.length < total.value)

let filterTimer = null
let skipFilterWatch = false

function clearFilterTimer() {
  if (filterTimer) {
    clearTimeout(filterTimer)
    filterTimer = null
  }
}

function clearFilters() {
  skipFilterWatch = true
  filterFrom.value = ''
  filterTo.value = ''
  filterAccount.value = ''
  filterDisposition.value = ''
  filterSearch.value = ''
  skipFilterWatch = false
  applyFiltersNow()
}

async function loadCdr() {
  loading.value = true
  error.value = ''
  try {
    const params = {
      limit: limit.value,
      offset: offset.value
    }
    if (filterFrom.value) params.from = filterFrom.value
    if (filterTo.value) params.to = filterTo.value
    if (filterSearch.value.trim()) params.search = filterSearch.value.trim()
    if (filterAccount.value.trim()) params.accountcode = filterAccount.value.trim()
    if (filterDisposition.value) params.disposition = filterDisposition.value

    const res = await getApiClient().get('cdr', { params })
    available.value = res.available !== false
    if (typeof res.timezone === 'string' && res.timezone.trim()) {
      siteTimezone.value = res.timezone.trim()
    }
    rows.value = Array.isArray(res.rows) ? res.rows : []
    total.value = Number(res.total) || 0
    if (!available.value) {
      error.value =
        'Asterisk CDR SQLite (master.db) not available on this node yet. Enable cdr_sqlite3_custom and place a test call.'
    }
  } catch (err) {
    error.value = firstErrorMessage(err, 'Failed to load CDR')
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function prevPage() {
  offset.value = Math.max(0, offset.value - limit.value)
}

function nextPage() {
  offset.value = offset.value + limit.value
}

function reloadFiltered() {
  if (offset.value !== 0) {
    offset.value = 0
    return
  }
  loadCdr()
}

function scheduleReload() {
  if (skipFilterWatch) return
  clearFilterTimer()
  filterTimer = setTimeout(() => {
    filterTimer = null
    reloadFiltered()
  }, 300)
}

function applyFiltersNow() {
  clearFilterTimer()
  reloadFiltered()
}

watch([offset], () => {
  loadCdr()
})

watch([filterFrom, filterTo, filterAccount, filterDisposition, filterSearch], scheduleReload, {
  flush: 'sync'
})

onMounted(loadCdr)
onBeforeUnmount(clearFilterTimer)
</script>

<template>
  <div class="cdr-view">
    <h1>CDR</h1>
    <p class="subtitle">
      Searchable call detail from Asterisk SQLite (<code>master.db</code>). Rotated CSV archive
      remains under System Logs → S3. Times shown in site timezone
      (<strong>{{ tzHint }}</strong>); stored UTC. Date filters use site-local calendar days.
    </p>

    <div class="filters">
      <label class="filter">
        <span class="filter-label">From</span>
        <input v-model="filterFrom" type="date" class="filter-input" />
      </label>
      <label class="filter">
        <span class="filter-label">To</span>
        <input v-model="filterTo" type="date" class="filter-input" />
      </label>
      <label class="filter filter-grow">
        <span class="filter-label">Search</span>
        <input
          v-model="filterSearch"
          type="text"
          class="filter-input"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          placeholder="clid, src, dst, uniqueid, account"
          @keydown.enter="applyFiltersNow"
        />
      </label>
      <label class="filter">
        <span class="filter-label">Account</span>
        <input
          v-model="filterAccount"
          type="text"
          class="filter-input"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          @keydown.enter="applyFiltersNow"
        />
      </label>
      <label class="filter">
        <span class="filter-label">Disposition</span>
        <FormSelect
          id="cdr-disposition"
          v-model="filterDisposition"
          label="Disposition"
          hide-label
          hide-help
          empty-text="Any"
          :options="DISPOSITIONS"
        />
      </label>
      <button
        v-if="hasActiveFilter"
        type="button"
        class="clear-btn"
        title="Clear filters"
        @click="clearFilters"
      >
        Clear
      </button>
      <button type="button" class="refresh-btn" :disabled="loading" @click="loadCdr">Refresh</button>
    </div>

    <div v-if="loading" class="loading">Loading CDR…</div>
    <p v-else-if="error && !available" class="empty">{{ error }}</p>
    <p v-else-if="error" class="error">{{ error }}</p>
    <div v-else-if="rows.length === 0" class="empty">No CDR rows match.</div>
    <div v-else class="cdr-list">
      <div class="pager">
        <span class="result-count">{{ pageLabel }}</span>
        <button type="button" class="clear-btn" :disabled="!canPrev || loading" @click="prevPage">
          Prev
        </button>
        <button type="button" class="clear-btn" :disabled="!canNext || loading" @click="nextPage">
          Next
        </button>
      </div>
      <table class="table">
        <thead>
          <tr>
            <th>Call date</th>
            <th>Src</th>
            <th>Dst</th>
            <th>Disposition</th>
            <th class="num">Billsec</th>
            <th class="num">Duration</th>
            <th>Account</th>
            <th>Uniqueid</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in rows" :key="(row.uniqueid || '') + '-' + i">
            <td class="tabular" :title="row.calldate ? `${row.calldate} UTC` : ''">
              {{ displayCalldate(row) }}
            </td>
            <td>{{ row.src }}</td>
            <td>{{ row.dst }}</td>
            <td>{{ row.disposition }}</td>
            <td class="num">{{ row.billsec }}</td>
            <td class="num">{{ row.duration }}</td>
            <td>{{ row.accountcode || '—' }}</td>
            <td class="tabular small">{{ row.uniqueid }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.cdr-view {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.subtitle {
  margin: 0;
  color: #64748b;
  font-size: 0.95rem;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: flex-end;
  position: sticky;
  top: 0;
  z-index: 2;
  background: #fff;
  padding: 0.5rem 0;
}
.filter {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.filter-grow {
  flex: 1;
  min-width: 12rem;
}
.filter-label {
  font-size: 0.8rem;
  color: #64748b;
}
.filter-input {
  box-sizing: border-box;
  height: 2.5rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.375rem;
  font-size: 0.9375rem;
  line-height: 1.25;
}
input[type='date'].filter-input {
  min-width: 10rem;
  padding-right: 0.5rem;
}
input[type='date'].filter-input::-webkit-datetime-edit {
  padding: 0;
  margin: 0;
}
.filter :deep(.form-select) {
  min-width: 10rem;
}
.clear-btn {
  box-sizing: border-box;
  height: 2.5rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.375rem;
  background: #fff;
  cursor: pointer;
  font-size: 0.9rem;
}
.clear-btn:hover:not(:disabled) {
  background: #f1f5f9;
}
.clear-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.refresh-btn {
  box-sizing: border-box;
  height: 2.5rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid #2563eb;
  border-radius: 0.375rem;
  background: #2563eb;
  color: #fff;
  cursor: pointer;
  font-size: 0.9rem;
}
.refresh-btn:hover:not(:disabled) {
  background: #1d4ed8;
  border-color: #1d4ed8;
}
.refresh-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.loading,
.empty,
.error {
  margin: 0;
}
.error {
  color: #dc2626;
}
.pager {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  margin-bottom: 0.5rem;
}
.result-count {
  color: #64748b;
  font-size: 0.9rem;
}
.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95rem;
}
.table th,
.table td {
  padding: 0.45rem 0.6rem;
  text-align: left;
  border-bottom: 1px solid #e2e8f0;
}
.table th {
  font-weight: 600;
  color: #475569;
  background: #f8fafc;
}
.num {
  text-align: right;
  width: 5rem;
}
.tabular {
  font-variant-numeric: tabular-nums;
}
.small {
  font-size: 0.8rem;
  color: #64748b;
}
</style>
