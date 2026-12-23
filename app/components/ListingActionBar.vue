<script setup lang="ts">
// Phones: price and contact stay at hand while reading a listing. It leaves
// once the contact card itself (`target`) is on screen.
const props = defineProps<{ price: string; note?: string; cta: string; waHref?: string; target: HTMLElement | null }>()
const emit = defineEmits<{ cta: [] }>()

const visible = ref(true)
let io: IntersectionObserver | null = null
// The parent's ref to the card is only filled in after this has mounted.
watch(() => props.target, (target) => {
  io?.disconnect()
  if (!target) return
  // The top margin makes "scrolled past the card" count as seeing it, so a jump
  // from the end of the page to the top is noticed too.
  io = new IntersectionObserver(([e]) => {
    if (e) visible.value = !e.isIntersecting
  }, { rootMargin: '100000px 0px 0px 0px' })
  io.observe(target)
})
onBeforeUnmount(() => io?.disconnect())
</script>

<template>
  <div class="lab" :class="{ 'is-hidden': !visible }" :inert="!visible">
    <div class="lab-price">
      <strong class="num">{{ price }}</strong>
      <span v-if="note">{{ note }}</span>
    </div>
    <a v-if="waHref" :href="waHref" target="_blank" rel="noopener" class="lab-wa" :aria-label="'WhatsApp'">
      <Icon name="chat" :size="21" aria-hidden="true" />
    </a>
    <button type="button" class="btn btn-primary lab-cta" @click="emit('cta')">{{ cta }}</button>
  </div>
</template>

<style scoped>
.lab { display: none; }
@media (max-width: 960px) {
  .lab {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 50;
    display: flex; align-items: center; gap: 10px;
    padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px));
    background: var(--color-white);
    border-top: 1px solid var(--color-border);
    box-shadow: 0 -8px 24px -14px rgba(41, 40, 32, .35);
    transition: transform .25s var(--ease-drawer);
  }
  .lab.is-hidden { transform: translateY(110%); }
}
.lab-price { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.2; }
.lab-price strong { font-family: var(--font-display); font-weight: 800; font-size: 19px; color: var(--color-ink); }
.lab-price span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--color-ink-soft); }
.lab-wa {
  flex: none; display: grid; place-items: center; width: 46px; height: 46px;
  border-radius: 50%; background: #25D366; color: #0B2A14;
}
.lab-wa:active { transform: scale(.96); }
.lab-cta { padding: 15px 18px; font-size: 15px; box-shadow: none; }
@media (prefers-reduced-motion: reduce) { .lab { transition: none; } }
</style>
