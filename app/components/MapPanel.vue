<script setup lang="ts">
// Phones: what is selected on the map, in a panel at the bottom that slides up
// and is flicked down to dismiss. Reports its height so the map can keep the
// marker clear of it.
const emit = defineEmits<{ close: []; height: [px: number] }>()
const { lang } = useLocale()
const el = ref<HTMLElement | null>(null)
const y = ref<number | null>(null)
let startY = 0
let startAt = 0

function down(e: PointerEvent) {
  startY = e.clientY
  startAt = e.timeStamp
  y.value = 0
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (y.value === null) return
  const d = e.clientY - startY
  // Pulling up meets resistance: there is nothing further to show.
  y.value = d > 0 ? d : d / 6
}
function up(e: PointerEvent) {
  if (y.value === null) return
  const d = e.clientY - startY
  const flick = d > 12 && d / Math.max(1, e.timeStamp - startAt) > 0.4
  y.value = null
  if (d > 80 || flick) emit('close')
}
let ro: ResizeObserver | null = null
onMounted(() => {
  ro = new ResizeObserver(() => emit('height', el.value?.offsetHeight ?? 0))
  if (el.value) ro.observe(el.value)
})
onBeforeUnmount(() => {
  ro?.disconnect()
  emit('height', 0)
})
</script>

<template>
  <section ref="el" class="mp" :aria-label="lang === 'en' ? 'Selected property' : 'Propiedad seleccionada'" :style="y === null ? undefined : { transform: `translateY(${y}px)`, transition: 'none' }">
    <div class="mp-grip" aria-hidden="true" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="y = null" />
    <slot />
  </section>
</template>

<style scoped>
.mp {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 600;
  padding: 0 16px calc(16px + env(safe-area-inset-bottom, 0px));
  border-radius: 18px 18px 0 0; background: var(--color-white); box-shadow: 0 -10px 30px -14px rgba(41, 40, 32, .35);
  transition: transform .28s var(--ease-drawer);
}
.mp-grip { display: grid; place-items: center; height: 30px; cursor: grab; touch-action: none; }
.mp-grip::before { content: ''; width: 40px; height: 4px; border-radius: 999px; background: var(--color-sand-muted); }
</style>
