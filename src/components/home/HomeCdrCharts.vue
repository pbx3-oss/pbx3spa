<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import HomeBarChart from './HomeBarChart.vue'
import HomeDoughnut from './HomeDoughnut.vue'
import { timezoneLabel } from '@/utils/timezoneLabels'

const props = defineProps({
  cdr: { type: Object, default: null }
})

const volume = computed(() => props.cdr?.volume_24h || null)
const outcome = computed(() => props.cdr?.outcome_today || null)
const direction = computed(() => props.cdr?.direction_today || null)
const destWhere = computed(() => props.cdr?.dest_where_today || null)
const tzHint = computed(() => {
  const id = String(props.cdr?.timezone || '').trim()
  return id ? timezoneLabel(id) || id : ''
})

const inboundVolume = computed(() => {
  const v = volume.value || {}
  const inboundAnswered = Array.isArray(v.inbound_answered) ? v.inbound_answered : null
  const inboundOther = Array.isArray(v.inbound_other) ? v.inbound_other : null
  if (inboundAnswered && inboundOther) {
    return { answered: inboundAnswered, other: inboundOther }
  }
  return { answered: v.answered || [], other: v.other || [] }
})

const allCallTotal = computed(() => {
  const v = volume.value || {}
  let total = 0
  const answered = v.answered || []
  const other = v.other || []
  for (let i = 0; i < Math.max(answered.length, other.length); i++) {
    total += (Number(answered[i]) || 0) + (Number(other[i]) || 0)
  }
  return total
})

const inboundOutcome = computed(() => {
  const o = outcome.value || {}
  return o.inbound && typeof o.inbound === 'object' ? o.inbound : o
})

const outcomeSegments = computed(() => {
  const o = inboundOutcome.value || {}
  return [
    { key: 'answered', label: 'Answered', value: o.answered || 0, color: '#2563eb' },
    { key: 'no_answer', label: 'No answer', value: o.no_answer || 0, color: '#94a3b8' },
    { key: 'busy', label: 'Busy', value: o.busy || 0, color: '#d97706' },
    { key: 'failed', label: 'Failed', value: o.failed || 0, color: '#dc2626' },
    { key: 'other', label: 'Other', value: o.other || 0, color: '#64748b' }
  ]
})

const directionSegments = computed(() => {
  const d = direction.value || {}
  return [
    { key: 'inbound', label: 'Inbound', value: d.inbound || 0, color: '#0f766e' },
    { key: 'internal', label: 'Internal', value: d.internal || 0, color: '#94a3b8' },
    { key: 'outbound', label: 'Outbound', value: d.outbound || 0, color: '#2563eb' }
  ]
})

const destSegments = computed(() => {
  const d = destWhere.value || {}
  return [
    { key: 'domestic', label: 'Domestic', value: d.domestic || 0, color: '#2563eb' },
    { key: 'international', label: 'International', value: d.international || 0, color: '#7c3aed' },
    { key: 'high_cost', label: 'High-cost', value: d.high_cost || 0, color: '#dc2626' },
    { key: 'internal', label: 'On-net', value: d.internal || 0, color: '#94a3b8' }
  ]
})

const homeCc = computed(() => {
  const cc = String(destWhere.value?.home_country_code || '').trim()
  return cc ? `+${cc}` : ''
})
</script>

<template>
  <section class="cdr-charts" aria-label="CDR pulse">
    <div v-if="!cdr?.available" class="cdr-empty">
      <p>Asterisk CDR is not available on this node yet.</p>
      <RouterLink class="cdr-link" to="/cdr">Open CDR →</RouterLink>
    </div>
    <template v-else>
      <div class="chart-card chart-card--wide">
        <div class="chart-head">
          <h3 class="chart-title">Inbound volume (24h)</h3>
          <RouterLink class="cdr-link" to="/cdr">Open CDR →</RouterLink>
        </div>
        <p v-if="tzHint" class="chart-tz">Hours in {{ tzHint }}</p>
        <p class="chart-legend">
          <span class="lg answered" /> Answered
          <span class="lg other" /> Other
        </p>
        <HomeBarChart
          :labels="volume?.labels || []"
          :answered="inboundVolume.answered"
          :other="inboundVolume.other"
          :all-total="allCallTotal"
        />
      </div>
      <div class="chart-card">
        <div class="chart-head">
          <h3 class="chart-title">Inbound outcomes (today)</h3>
          <RouterLink class="cdr-link" to="/cdr">Open CDR →</RouterLink>
        </div>
        <p v-if="tzHint" class="chart-tz">Since midnight {{ tzHint }}</p>
        <HomeDoughnut :segments="outcomeSegments" aria-label="Inbound outcomes today" />
      </div>
      <div class="chart-card">
        <div class="chart-head">
          <h3 class="chart-title">Calls today</h3>
          <RouterLink class="cdr-link" to="/cdr">Open CDR →</RouterLink>
        </div>
        <p class="chart-tz">
          Inbound and internal are not billable
          <span v-if="tzHint"> · since midnight {{ tzHint }}</span>
        </p>
        <HomeDoughnut :segments="directionSegments" aria-label="Calls today by direction" />
      </div>
      <div class="chart-card">
        <div class="chart-head">
          <h3 class="chart-title">Where outbound went (today)</h3>
          <RouterLink class="cdr-link" to="/cdr">Open CDR →</RouterLink>
        </div>
        <p class="chart-tz">
          Dest class
          <span v-if="homeCc"> · home {{ homeCc }}</span>
          <span v-if="tzHint"> · since midnight {{ tzHint }}</span>
        </p>
        <HomeDoughnut :segments="destSegments" aria-label="Where outbound went today" />
      </div>
    </template>
  </section>
</template>

<style scoped>
.cdr-charts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}
.chart-card--wide {
  grid-column: 1 / -1;
}
@media (max-width: 72rem) {
  .cdr-charts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 52rem) {
  .cdr-charts {
    grid-template-columns: 1fr;
  }
}
.chart-card,
.cdr-empty {
  padding: 1rem 1.15rem;
  background: var(--pbx-panel);
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
}
.cdr-empty p {
  margin: 0 0 0.5rem 0;
  color: #64748b;
  font-size: 0.875rem;
}
.chart-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}
.chart-title {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
  color: #334155;
}
.chart-tz {
  margin: -0.15rem 0 0.45rem 0;
  font-size: 0.72rem;
  color: #94a3b8;
}
.cdr-link {
  font-size: 0.8125rem;
  font-weight: 500;
  color: #2563eb;
  text-decoration: none;
}
.cdr-link:hover {
  text-decoration: underline;
}
.chart-legend {
  margin: 0 0 0.5rem 0;
  font-size: 0.75rem;
  color: #64748b;
  display: flex;
  gap: 0.75rem;
  align-items: center;
}
.lg {
  display: inline-block;
  width: 0.65rem;
  height: 0.65rem;
  border-radius: 2px;
  margin-right: 0.25rem;
  vertical-align: middle;
}
.lg.answered {
  background: #2563eb;
}
.lg.other {
  background: #cbd5e1;
}
</style>
