<script setup lang="ts">
import type { ListingSummary } from '#shared/types/content'

// Three listings held like a hand of cards: the sides lean out, and the one
// under the pointer (or the keyboard focus) straightens and comes forward.
// Narrower screens get a plain grid.
defineProps<{ listings: ListingSummary[] }>()

// Dealt from the middle when it scrolls into view. Closed only from the client
// and only if it is still below the fold, so without JavaScript it is just open.
const el = ref<HTMLElement | null>(null)
const closed = ref(false)
let io: IntersectionObserver | null = null
onMounted(() => {
  if (!el.value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (el.value.getBoundingClientRect().top < window.innerHeight) return
  closed.value = true
  io = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return
    closed.value = false
    io?.disconnect()
  }, { threshold: 0.25 })
  io.observe(el.value)
})
onBeforeUnmount(() => io?.disconnect())
</script>

<template>
  <div ref="el" class="fan" :class="{ 'is-closed': closed }" data-no-reveal>
    <div v-for="l in listings" :key="l.id" class="fan-card">
      <ListingCard :listing="l" />
    </div>
  </div>
</template>

<style scoped>
.fan { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; }
.fan-card { display: grid; min-width: 0; }
@media (max-width: 880px) { .fan { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; } }
@media (max-width: 560px) { .fan { grid-template-columns: 1fr; } }

@media (min-width: 1000px) {
  .fan { display: flex; justify-content: center; gap: 0; padding: 30px 0 34px; }
  .fan-card {
    --turn: 0deg; --drop: 0px; --in: 0px;
    position: relative; z-index: 1; flex: 0 1 356px;
    transform: translate(0, var(--drop)) rotate(var(--turn));
    transition: transform .4s var(--ease-out);
  }
  .fan-card:first-child:not(:only-child) { --turn: -3.5deg; --drop: 14px; --in: 92%; }
  .fan-card:nth-child(2) { z-index: 2; }
  .fan-card:nth-child(3) { --turn: 3.5deg; --drop: 14px; --in: -92%; }
  .fan-card :deep(.lcard) { box-shadow: 0 18px 40px -22px rgba(41, 40, 32, .5), 0 0 0 1px var(--color-border); }
  .is-closed .fan-card { transform: translate(var(--in), 40px) rotate(0deg); }
  .fan:not(.is-closed) .fan-card:focus-within { z-index: 3; transform: translate(0, -14px) scale(1.03); }
}
@media (min-width: 1000px) and (hover: hover) and (pointer: fine) {
  .fan:not(.is-closed) .fan-card:hover { z-index: 4; transform: translate(0, -14px) scale(1.03); }
  /* The fan does the lifting here, not the card. */
  .fan-card :deep(.lcard:hover) { transform: none; }
}
@media (prefers-reduced-motion: reduce) { .fan-card { transition: none; } }
</style>
