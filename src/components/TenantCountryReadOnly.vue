<script setup>
import { ref, watch } from 'vue'
import { getApiClient } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { countryLabel } from '@/utils/servingCountry'
import { firstErrorMessage } from '@/utils/formErrors'

const auth = useAuthStore()
const countries = ref([])
const error = ref('')
let generation = 0

watch(
  () => auth.allowedClusterDetails,
  async (tenants) => {
    const current = ++generation
    error.value = ''
    countries.value = []
    const results = await Promise.allSettled(
      tenants.map(async (t) => {
        const data = await getApiClient().get(
          `serving-country/tenants/${encodeURIComponent(t.shortuid || t.pkey)}`
        )
        return { key: t.shortuid || t.pkey, label: t.label, data }
      })
    )
    if (current !== generation) return
    countries.value = results
      .filter((r) => r.status === 'fulfilled' && r.value.data && 'serving_country' in r.value.data)
      .map((r) => r.value)
    const failed = results.find((r) => r.status === 'rejected' && r.reason?.status !== 404)
    if (failed) error.value = firstErrorMessage(failed.reason, 'Failed to load tenant serving country')
  },
  { immediate: true, deep: true }
)
</script>

<template>
  <section v-if="countries.length || error" class="tenant-countries" aria-label="Tenant serving countries">
    <h2>Tenant serving country</h2>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <dl v-if="countries.length">
      <template v-for="c in countries" :key="c.key">
        <dt>{{ c.label }}</dt>
        <dd>{{ c.data.config ? countryLabel(c.data.config) : 'No serving country selected' }}</dd>
      </template>
    </dl>
  </section>
</template>

<style scoped>
.tenant-countries {
  margin: 1rem 0;
  padding: 1rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.5rem;
}
h2 {
  margin: 0 0 0.75rem;
  font-size: 1.125rem;
}
dl {
  display: grid;
  grid-template-columns: minmax(8rem, 14rem) 1fr;
  gap: 0.5rem 1rem;
  margin: 0;
}
dd {
  margin: 0;
}
.error {
  color: #dc2626;
}
</style>
