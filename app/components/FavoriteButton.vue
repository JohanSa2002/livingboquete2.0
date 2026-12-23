<script setup lang="ts">
const props = defineProps<{ id: string; name: string }>()
const { lang } = useLocale()
const { has, toggle } = useFavorites()
const on = computed(() => has(props.id))
</script>

<template>
  <button
    type="button"
    class="fav"
    :class="{ 'is-on': on }"
    :aria-pressed="on"
    :aria-label="lang === 'en' ? `Save ${name}` : `Guardar ${name} en favoritos`"
    @click="toggle(id)"
  >
    <Icon name="heart" :size="19" />
  </button>
</template>

<style scoped>
.fav {
  display: grid; place-items: center; flex: none; width: 44px; height: 44px; padding: 0;
  border: 0; border-radius: 50%; background: rgba(255, 255, 255, .94); color: var(--color-ink);
  box-shadow: 0 2px 8px rgba(41, 40, 32, .16); cursor: pointer; touch-action: manipulation;
  transition: transform .15s var(--ease-out), color .15s ease;
}
.fav svg { transition: fill .15s ease, transform .25s var(--ease-out-strong); }
.fav.is-on { color: var(--color-forest); }
.fav.is-on svg { fill: currentColor; transform: scale(1.1); }
.fav:active { transform: scale(.92); }
.fav:focus-visible { border-radius: 50%; }
@media (hover: hover) and (pointer: fine) { .fav:hover { color: var(--color-forest); } }
@media (prefers-reduced-motion: reduce) { .fav, .fav svg { transition: none; } }
</style>
