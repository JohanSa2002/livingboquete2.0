<script setup lang="ts">
// A filter button with its panel. Closes on Escape, on a click outside and when
// focus moves on (the panel is focusable, so pressing a label or a gap inside it
// doesn't count as leaving); it is nudged so it never leaves the screen.
// `show-value` puts the chosen value on the button in place of the label.
defineProps<{ label: string; value?: string; showValue?: boolean; count?: number; wide?: boolean; narrow?: boolean }>()
const open = ref(false)
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const place = ref<Record<string, string>>({})
const id = useId()

async function toggle() {
  open.value = !open.value
  if (!open.value) return
  place.value = {}
  await nextTick()
  const box = root.value!.getBoundingClientRect()
  const shift = Math.min(0, window.innerWidth - 16 - (box.left + panel.value!.offsetWidth))
  place.value = { left: `${shift}px`, maxHeight: `${Math.max(220, window.innerHeight - box.bottom - 24)}px` }
}
function close(refocus = false) {
  if (!open.value) return
  open.value = false
  if (refocus) trigger.value?.focus()
}
function onOutside(e: Event) {
  if (root.value && !root.value.contains(e.target as Node)) close()
}
onMounted(() => document.addEventListener('pointerdown', onOutside))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside))
const onFocusOut = (e: FocusEvent) => { if (e.relatedTarget && !root.value?.contains(e.relatedTarget as Node)) close() }
</script>

<template>
  <div ref="root" class="fp" @keydown.esc.stop="close(true)" @focusout="onFocusOut">
    <button ref="trigger" type="button" class="fp-btn" :class="{ 'is-set': value || count, 'is-open': open }" :aria-expanded="open" :aria-controls="id" @click="toggle">
      <slot name="icon" />
      <span v-if="value && showValue" class="fp-label"><span class="sr-only">{{ label }}: </span>{{ value }}</span>
      <span v-else class="fp-label">{{ label }}<span v-if="value" class="sr-only">: {{ value }}</span></span>
      <span v-if="count" class="fp-count num">{{ count }}</span>
      <Icon name="chevron-down" :size="15" class="fp-chevron" />
    </button>
    <Transition name="fp">
      <div v-if="open" :id="id" ref="panel" tabindex="-1" class="fp-panel" :class="{ 'is-wide': wide, 'is-narrow': narrow }" role="group" :aria-label="label" :style="place" data-lenis-prevent>
        <slot :close="() => close(true)" />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.fp { position: relative; min-width: 0; }
.fp-btn {
  display: inline-flex; align-items: center; gap: 7px; max-width: min(210px, 100%); min-height: 44px; padding: 0 13px 0 15px;
  border: 1px solid var(--color-border); border-radius: 14px; background: var(--color-white); color: var(--color-ink);
  font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; touch-action: manipulation;
  transition: border-color .15s ease, background-color .15s ease, transform .15s var(--ease-out);
}
.fp-btn:active { transform: scale(.98); }
.fp-btn.is-open { border-color: var(--color-forest); }
.fp-btn.is-set { background: var(--color-sage); border-color: transparent; color: var(--color-forest-dark); }
.fp-btn:focus-visible { border-radius: 14px; }
.fp-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fp-count { display: grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 999px; background: var(--color-forest); color: var(--color-white); font-size: 12px; font-weight: 700; }
.fp-chevron { flex: none; transition: transform .2s var(--ease-out); }
.is-open .fp-chevron { transform: rotate(180deg); }
.fp-panel {
  position: absolute; top: calc(100% + 8px); left: 0; z-index: 20; width: 320px; padding: 18px;
  overflow-y: auto; overscroll-behavior: contain;
  border-radius: 18px; background: var(--color-white); box-shadow: var(--shadow-lg), 0 0 0 1px var(--color-border);
  transform-origin: 40px 0;
}
.fp-panel:focus-visible { border-radius: 18px; box-shadow: var(--shadow-lg), 0 0 0 1px var(--color-border); }
.fp-panel.is-wide { width: 400px; }
.fp-panel.is-narrow { width: 230px; padding: 8px; }
.fp-enter-active { transition: opacity .16s ease, transform .2s var(--ease-out-strong); }
.fp-leave-active { transition: opacity .1s ease; }
.fp-enter-from { opacity: 0; transform: translateY(-6px) scale(.98); }
.fp-leave-to { opacity: 0; }
@media (hover: hover) and (pointer: fine) { .fp-btn:not(.is-set):hover { border-color: var(--color-leaf); } }
@media (prefers-reduced-motion: reduce) { .fp-enter-active, .fp-leave-active, .fp-btn, .fp-chevron { transition: none; } }
</style>
