<script setup>
import { ref, onMounted } from 'vue'
import { loadServingCountry } from '@/utils/servingCountry'
import { getApiClient } from '@/api/client'

const pending = ref(false)
const unresolved = ref([])
onMounted(async () => {
  try {
    pending.value = (await loadServingCountry()).state === 'pending'
    if (!pending.value) {
      const result = await getApiClient().get('serving-country/unresolved')
      unresolved.value = Array.isArray(result?.tenants) ? result.tenants : []
    }
  } catch {
    unresolved.value = []
  }
})
</script>

<template>
  <p v-if="pending" class="country-notice" role="status">
    This PBX needs a serving country.
    <router-link :to="{ name: 'sysglobals' }">Choose the country in Instance Globals</router-link>.
  </p>
  <div v-if="unresolved.length" class="country-notice" role="status">
    Choose a serving country for
    {{ unresolved.length === 1 ? 'this tenant' : `these ${unresolved.length} tenants` }}. Existing
    numbering settings remain in use until a country is chosen.
    <ul>
      <li v-for="t in unresolved" :key="t.shortuid || t.pkey">
        <router-link
          :to="{ name: 'tenant-detail', params: { pkey: t.pkey }, hash: '#tenant-serving-country' }"
        >
          {{ t.description || t.pkey }}
        </router-link>
        <span v-if="t.countrycode"> (+{{ t.countrycode }})</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.country-notice {
  padding: 0.75rem 1rem;
  border: 1px solid #f59e0b;
  background: #fffbeb;
  color: #78350f;
  border-radius: 0.375rem;
}
</style>
