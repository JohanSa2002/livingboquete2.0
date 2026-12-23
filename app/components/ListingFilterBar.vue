<script setup lang="ts">
// Rent / sale plus one popover per filter. `compact` (phones) keeps rent / sale
// in reach and leaves the rest to the dialog that the parent opens.
defineProps<{ compact?: boolean }>()
const emit = defineEmits<{ all: [] }>()
const { state, setOperation, countWith, typeLabel, priceLabel, bedsLabel, applied, moreCount } = inject(LISTING_FILTERS)!
const { lang } = useLocale()
const en = computed(() => lang.value === 'en')
const operations = computed(() => [
  { value: 'all' as const, label: en.value ? 'All' : 'Todas' },
  { value: 'rent' as const, label: en.value ? 'Rent' : 'Alquiler' },
  { value: 'sale' as const, label: en.value ? 'Sale' : 'Venta' },
])
const firstOf = (names: string[]) => (names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0] ?? '')
const zoneValue = computed(() => firstOf(applied.value.filter(c => c.key.startsWith('zone-')).map(c => c.label)))
const typeValue = computed(() => firstOf(state.types.map(typeLabel)))
const inDialog = computed(() => applied.value.filter(c => c.key !== 'op' && c.key !== 'area').length)
</script>

<template>
  <div class="fb" :class="{ 'is-compact': compact }" role="group" :aria-label="en ? 'Filters' : 'Filtros'">
    <div class="fb-op" role="group" :aria-label="en ? 'Rent or sale' : 'Alquiler o venta'">
      <button v-for="o in operations" :key="o.value" type="button" :aria-pressed="state.operation === o.value" @click="setOperation(o.value)">
        {{ o.label }}<small v-if="!compact" class="num fb-n">{{ countWith({ operation: o.value }) }}</small>
      </button>
    </div>
    <button v-if="compact" type="button" class="fb-all" aria-haspopup="dialog" @click="emit('all')">
      <Icon name="sliders" :size="18" />{{ en ? 'Filters' : 'Filtros' }}
      <span v-if="inDialog" class="fb-count num">{{ inDialog }}</span>
    </button>
    <template v-else>
      <FilterPopover :label="en ? 'Location' : 'Ubicación'" :value="zoneValue">
        <template #icon><Icon name="location" :size="16" /></template>
        <ListingFilterFields group="zones" />
      </FilterPopover>
      <FilterPopover :label="en ? 'Type' : 'Tipo'" :value="typeValue"><ListingFilterFields group="types" /></FilterPopover>
      <FilterPopover :label="en ? 'Price' : 'Precio'" :value="priceLabel" wide><ListingFilterFields group="price" /></FilterPopover>
      <FilterPopover :label="en ? 'Bedrooms' : 'Recámaras'" :value="bedsLabel" wide><ListingFilterFields group="beds" /></FilterPopover>
      <FilterPopover :label="en ? 'More filters' : 'Más filtros'" :count="moreCount" wide>
        <template #icon><Icon name="sliders" :size="16" /></template>
        <ListingFilterFields group="more" />
      </FilterPopover>
    </template>
  </div>
</template>

<style scoped>
.fb { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.fb.is-compact { flex-wrap: nowrap; justify-content: space-between; }
.fb-op { display: flex; padding: 3px; border-radius: 14px; background: var(--color-sand-deep); }
.fb-op button {
  display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 14px; border: 0; border-radius: 11px;
  background: none; color: var(--color-ink-mid); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; touch-action: manipulation;
  transition: background-color .18s ease, color .18s ease;
}
.fb-op small { font-size: 12.5px; font-weight: 600; opacity: .85; }
.fb-op button[aria-pressed='true'] { background: var(--color-forest); color: var(--color-white); }
.fb-op button:focus-visible { border-radius: 11px; }
.fb-all {
  display: inline-flex; align-items: center; gap: 8px; flex: none; min-height: 44px; padding: 0 14px;
  border: 1px solid var(--color-border); border-radius: 14px; background: var(--color-white); color: var(--color-ink);
  font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; transition: transform .15s var(--ease-out);
}
.fb-all:active { transform: scale(.97); }
.fb-count { display: grid; place-items: center; min-width: 20px; height: 20px; border-radius: 999px; background: var(--color-forest); color: var(--color-white); font-size: 12px; }
/* The bar fits in one row next to the map: the extras are the first to go. */
@container catalogue (max-width: 940px) {
  .fb { gap: 6px; }
  .fb-n, .fb :deep(.fp-btn > svg:not(.fp-chevron)) { display: none; }
  .fb-op button { padding: 0 11px; }
  .fb :deep(.fp-btn) { gap: 5px; padding: 0 10px 0 12px; font-size: 13.5px; }
}
@media (pointer: coarse) { .fb-op button { min-height: 44px; } .fb-all { min-height: 50px; } }
@media (max-width: 374px) { .fb-op button { padding: 0 10px; } }
@media (prefers-reduced-motion: reduce) { .fb-op button, .fb-all { transition: none; } }
</style>
