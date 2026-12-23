<script setup lang="ts">
import type { ListingKind } from '#shared/types/content'
import { BOQUETE_ZONES } from '#shared/utils/constants'

// Every filter in one sheet, for phones: in the toolbar they sat past the
// right edge of the screen. Changes apply at once, so the button at the bottom
// can say how many properties are left.
defineProps<{ kind: ListingKind | 'all'; prices: { value: number; label: string }[]; showBeds: boolean; resultsLabel: string; canReset: boolean }>()
const emit = defineEmits<{ close: []; reset: [] }>()
const zone = defineModel<string>('zone', { required: true })
const maxPrice = defineModel<number>('maxPrice', { required: true })
const minBeds = defineModel<number>('minBeds', { required: true })

const { lang } = useLocale()
const en = computed(() => lang.value === 'en')
const { $lenis } = useNuxtApp()
const dialog = ref<HTMLDialogElement>()
onMounted(() => {
  dialog.value?.showModal()
  $lenis?.stop()
})
onBeforeUnmount(() => {
  dialog.value?.close()
  $lenis?.start()
})
</script>

<template>
  <dialog ref="dialog" class="fd" aria-labelledby="fd-title" data-lenis-prevent @cancel.prevent="emit('close')" @click.self="emit('close')">
    <div class="fd-box">
      <header class="fd-head">
        <h2 id="fd-title">{{ en ? 'Filters' : 'Filtros' }}</h2>
        <button type="button" class="fd-close" :aria-label="en ? 'Close filters' : 'Cerrar filtros'" @click="emit('close')"><Icon name="close" :size="20" /></button>
      </header>
      <div class="fd-body">
        <fieldset>
          <legend>{{ en ? 'Zone' : 'Zona' }}</legend>
          <label class="fd-pill"><input v-model="zone" type="radio" name="fd-zone" value=""><span>{{ en ? 'All' : 'Todas' }}</span></label>
          <label v-for="z in BOQUETE_ZONES" :key="z.id" class="fd-pill"><input v-model="zone" type="radio" name="fd-zone" :value="z.id"><span>{{ z.name }}</span></label>
        </fieldset>
        <fieldset v-if="prices.length">
          <legend>{{ en ? 'Maximum price' : 'Precio máximo' }}</legend>
          <label class="fd-pill"><input v-model="maxPrice" type="radio" name="fd-price" :value="0"><span>{{ en ? 'Any' : 'Cualquiera' }}</span></label>
          <label v-for="p in prices" :key="p.value" class="fd-pill"><input v-model="maxPrice" type="radio" name="fd-price" :value="p.value"><span>{{ p.label }}</span></label>
        </fieldset>
        <fieldset v-if="showBeds">
          <legend>{{ en ? 'Bedrooms' : 'Recámaras' }}</legend>
          <label class="fd-pill"><input v-model="minBeds" type="radio" name="fd-beds" :value="0"><span>{{ en ? 'Any' : 'Todas' }}</span></label>
          <label v-for="b in [1, 2, 3, 4]" :key="b" class="fd-pill"><input v-model="minBeds" type="radio" name="fd-beds" :value="b"><span>{{ b }}+</span></label>
        </fieldset>
        <p v-if="kind === 'all'" class="fd-hint">
          {{ en ? 'Choose rent, homes or land to filter by price.' : 'Elige alquiler, casas o terrenos para filtrar por precio.' }}
        </p>
      </div>
      <footer class="fd-foot">
        <button type="button" class="fd-reset" :disabled="!canReset" @click="emit('reset')">{{ en ? 'Clear all' : 'Limpiar todo' }}</button>
        <button type="button" class="btn btn-primary fd-apply" @click="emit('close')">{{ en ? 'Show' : 'Ver' }} {{ resultsLabel }}</button>
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.fd {
  width: 100%; max-width: 560px; max-height: 88dvh;
  margin: auto auto 0; padding: 0; border: 0;
  border-radius: 22px 22px 0 0; background: var(--color-sand); color: var(--color-ink);
  transition: transform .28s var(--ease-drawer);
}
@starting-style { .fd[open] { transform: translateY(100%); } }
.fd::backdrop { background: rgba(20, 15, 10, .5); }
.fd-box { display: flex; flex-direction: column; max-height: 88dvh; }
.fd-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 14px 6px 20px; }
.fd-head h2 { margin: 0; font-family: var(--font-display); font-weight: 800; font-size: 21px; }
.fd-close { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer; }
.fd-body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 4px 20px 20px; }
fieldset { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 22px; padding: 0; border: 0; min-width: 0; }
legend { padding: 0; margin-bottom: 10px; font-weight: 700; font-size: 15px; }
.fd-pill { position: relative; }
.fd-pill input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.fd-pill span {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 52px; min-height: 44px; padding: 0 16px;
  border: 1px solid var(--color-border); border-radius: 999px;
  background: var(--color-white); font-size: 15px; font-weight: 600;
}
.fd-pill input:checked + span { background: var(--color-forest); border-color: var(--color-forest); color: var(--color-white); }
.fd-pill input:focus-visible + span { box-shadow: var(--shadow-focus); }
.fd-hint { margin: 0; font-size: 14px; color: var(--color-ink-soft); }
.fd-foot {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px 20px calc(12px + env(safe-area-inset-bottom, 0px));
  background: var(--color-white); border-top: 1px solid var(--color-border);
}
.fd-reset { min-height: 44px; padding: 0; border: 0; background: none; font: inherit; font-size: 15px; font-weight: 700; color: var(--color-terracotta); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.fd-reset:disabled { color: var(--color-ink-faint); text-decoration: none; cursor: default; }
.fd-apply { padding: 15px 22px; box-shadow: none; }
@media (prefers-reduced-motion: reduce) { .fd { transition: none; } }
</style>
