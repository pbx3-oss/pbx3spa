<script setup>
import { ref, onMounted } from 'vue'
import { loadServingCountry } from '@/utils/servingCountry'

const pending = ref(false)
onMounted(async () => {
  try {
    pending.value = (await loadServingCountry()).state === 'pending'
  } catch {
    pending.value = false
  }
})
</script>

<template>
  <p v-if="pending" class="country-notice" role="status">
    This PBX needs a serving country.
    <router-link :to="{ name: 'sysglobals' }">Choose the country in Instance Globals</router-link>.
  </p>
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
