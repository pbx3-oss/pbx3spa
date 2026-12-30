<script setup>
import { computed } from 'vue'
import { splitEmergencyNumbers } from '@/utils/emergencyNumbers'

const props = defineProps({
  tenant: { type: Object, default: null }
})
const numbers = computed(() => splitEmergencyNumbers(props.tenant?.emergency))
</script>

<template>
  <p v-if="tenant?.serving_country && numbers.length" class="route-emergency-info">
    Emergency routes for this tenant are created automatically on Commit:
    <strong>{{ numbers.join(', ') }}</strong
    >. Edit them in the tenant settings. You can add one of these exact numbers here, including a
    two-digit number, to choose the trunks used first. Ordinary route patterns need at least three
    characters.
  </p>
</template>

<style scoped>
.route-emergency-info {
  grid-column: 1 / -1;
  margin: 0;
  color: #475569;
  font-size: 0.875rem;
}
</style>
