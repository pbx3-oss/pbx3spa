<script setup>
defineProps({
  refs: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  emptyText: { type: String, default: 'Nothing else in this tenant references this destination.' }
})

function refTo(item) {
  if (!item?.route || item.route_id == null || String(item.route_id).trim() === '') {
    return null
  }
  const id = String(item.route_id)
  if (item.route === 'tenant-detail') {
    return { name: 'tenant-detail', params: { pkey: id } }
  }
  if (item.route === 'user-edit') {
    return { name: 'user-edit', params: { id } }
  }
  return { name: item.route, params: { shortuid: id } }
}
</script>

<template>
  <section class="xref-block">
    <h2 class="detail-heading">Cross-reference</h2>
    <p v-if="loading" class="muted">Loading references…</p>
    <p v-else-if="error" class="error">{{ error }}</p>
    <p v-else-if="!refs.length" class="muted">{{ emptyText }}</p>
    <ul v-else class="xref-list">
      <li v-for="(item, i) in refs" :key="`${item.kind}-${item.pkey}-${item.field}-${i}`">
        <router-link v-if="refTo(item)" :to="refTo(item)">{{ item.label }}</router-link>
        <span v-else>{{ item.label }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.xref-block {
  margin-top: 1.5rem;
}
.detail-heading {
  font-size: 1rem;
  font-weight: 600;
  color: #334155;
  margin: 0 0 0.5rem 0;
}
.muted {
  margin: 0;
  color: #64748b;
  font-size: 0.875rem;
}
.error {
  margin: 0;
  color: #dc2626;
}
.xref-list {
  margin: 0;
  padding-left: 1.25rem;
}
.xref-list li {
  margin: 0.25rem 0;
}
</style>
