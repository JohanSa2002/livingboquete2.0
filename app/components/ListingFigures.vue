<script setup lang="ts">
// The numbers people decide on, right under the photos of any listing (the price is on them).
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
  margin: 0;
  border-radius: 18px;
  box-shadow: var(--shadow-lg);
  background: var(--color-sand-deep);
  overflow: hidden;
}
.lf-item { flex: 1 1 140px; padding: 24px 26px; background: var(--color-white); }
.lf-item dt { margin-bottom: 4px; font-size: 13px; font-weight: 600; color: var(--color-ink-soft); }
.lf-item dd { margin: 0; font-family: var(--font-display); font-weight: 800; font-size: 26px; line-height: 1.15; letter-spacing: -.015em; color: var(--color-ink); }
@media (max-width: 700px) {
  .lf-item { flex-basis: 120px; padding: 16px 18px; }
  .lf-item dd { font-size: 21px; }
}
</style>
