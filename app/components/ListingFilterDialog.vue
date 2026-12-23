<script setup lang="ts">
// Every filter in one sheet, for phones. Changes apply at once, so the button at
// the bottom can say how many properties are left.
defineProps<{ resultsLabel: string; canReset: boolean }>()
const emit = defineEmits<{ close: []; reset: [] }>()
const { lang } = useLocale()
const en = computed(() => lang.value === 'en')
const groups = computed(() => [
  { id: 'zones' as const, title: en.value ? 'Location' : 'Ubicación' },
  { id: 'types' as const, title: en.value ? 'Type of property' : 'Tipo de propiedad' },
  { id: 'price' as const, title: en.value ? 'Price' : 'Precio' },
  { id: 'beds' as const, title: en.value ? 'Bedrooms' : 'Recámaras' },
  { id: 'more' as const, title: en.value ? 'More filters' : 'Más filtros' },
])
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
        <section v-for="g in groups" :key="g.id">
          <h3>{{ g.title }}</h3>
          <ListingFilterFields :group="g.id" />
        </section>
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
  border-radius: 18px 18px 0 0; background: var(--color-white); color: var(--color-ink);
  transition: transform .28s var(--ease-drawer);
}
@starting-style { .fd[open] { transform: translateY(100%); } }
.fd::backdrop { background: rgba(41, 40, 32, .45); }
.fd-box { display: flex; flex-direction: column; max-height: 88dvh; }
.fd-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 14px 6px 20px; }
.fd-head h2 { margin: 0; font-family: var(--font-display); font-weight: 800; font-size: 21px; }
.fd-close { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer; }
.fd-body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 4px 20px 20px; }
.fd-body section { padding: 18px 0; }
.fd-body section + section { border-top: 1px solid var(--color-border); }
.fd-body h3 { margin: 0 0 10px; font-family: var(--font-display); font-weight: 700; font-size: 17px; }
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
