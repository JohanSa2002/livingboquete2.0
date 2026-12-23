<script setup lang="ts">
// The numbers people decide on, right under the photos of any listing.
defineProps<{ items: { label: string; value: string }[] }>()
</script>

<template>
  <dl class="lf">
    <div v-for="f in items" :key="f.label" class="lf-item">
      <dt>{{ f.label }}</dt>
      <dd class="num">{{ f.value }}</dd>
    </div>
  </dl>
</template>

<style scoped>
/* 1px gaps over the border colour draw the dividers, whatever the wrapping. */
.lf {
  display: flex;
  flex-wrap: wrap;
  gap: 1px;
  margin: 18px 0 0;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background: var(--color-sand-deep);
  overflow: hidden;
}
.lf-item { flex: 1 1 140px; padding: 16px 20px; background: var(--color-white); }
.lf-item dt { margin-bottom: 4px; font-size: 13px; font-weight: 600; color: var(--color-ink-soft); }
.lf-item dd { margin: 0; font-family: var(--font-display); font-weight: 800; font-size: 21px; color: var(--color-ink); }
.lf-item:first-child dd { color: var(--kc, var(--color-forest)); }
@media (max-width: 700px) {
  .lf-item { padding: 13px 16px; }
  .lf-item dd { font-size: 19px; }
}
</style>
