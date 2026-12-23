<script setup lang="ts">
import type { TourData } from '#shared/types/tour'

// Full-screen 360° viewer on top of whatever opened it. The page underneath
// stays mounted, so closing it returns to exactly what the visitor left. A
// native modal <dialog> gives the focus trap and Escape for free.
defineProps<{ tour: TourData; title: string; backLabel: string }>()
const emit = defineEmits<{ close: [] }>()

const { $lenis } = useNuxtApp()
const dialog = ref<HTMLDialogElement>()

onMounted(() => {
  dialog.value?.showModal()
  $lenis?.stop()
})
onBeforeUnmount(() => {
  // close() is what hands focus back to the pin that opened the viewer.
  dialog.value?.close()
  $lenis?.start()
})
</script>

<template>
  <dialog ref="dialog" class="pd" :aria-label="title" data-lenis-prevent @cancel.prevent="emit('close')">
    <header class="pd-bar">
      <button type="button" class="pd-back" autofocus @click="emit('close')">
        <Icon name="arrow-left" :size="17" />{{ backLabel }}
      </button>
      <h2 class="pd-title">{{ title }}</h2>
    </header>
    <div class="pd-body">
      <LazyPanoramaTour :tour="tour" :title="title" fill />
    </div>
  </dialog>
</template>

<style scoped>
.pd {
  width: 100vw; height: 100dvh; max-width: none; max-height: none;
  margin: 0; padding: 0; border: 0; background: #1f1a14; color: #fff; overflow: hidden;
}
.pd[open] { display: flex; flex-direction: column; }
.pd::backdrop { background: #1f1a14; }
.pd-bar { display: flex; align-items: center; gap: 16px; padding: 10px 16px; flex: none; }
.pd-back {
  display: inline-flex; align-items: center; gap: 8px; flex: none;
  min-height: 44px; padding: 0 18px; border: 0; border-radius: 999px;
  background: var(--color-sand); color: var(--color-ink);
  font: inherit; font-size: 14.5px; font-weight: 700; cursor: pointer;
}
.pd-back:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.pd-title {
  margin: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-family: var(--font-display); font-size: 17px; font-weight: 700;
}
.pd-body { flex: 1; min-height: 0; }
</style>
