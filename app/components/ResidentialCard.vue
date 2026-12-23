<script setup lang="ts">
import type { Residential } from '#shared/types/mainMap'

// Preview of a development picked on the properties map.
defineProps<{ residential: Residential }>()
const emit = defineEmits<{ close: []; tour: [] }>()
const { lang, t, localePath } = useLocale()
const en = computed(() => lang.value === 'en')
</script>

<template>
  <article class="rc">
    <img v-if="residential.preview.gallery[0]" class="rc-photo" :src="residential.preview.gallery[0]" alt="">
    <div class="rc-info">
      <p class="rc-kind">
        <Icon name="home" :size="14" />
        {{ residential.type === 'multi' ? (en ? 'Development · several homes' : 'Residencial · varias casas') : (en ? 'Single home' : 'Casa única') }}
      </p>
      <h2 class="rc-title">{{ t(residential.label) }}</h2>
      <p class="rc-text">{{ t(residential.preview.description) }}</p>
      <div v-if="residential.tour || residential.listingId" class="rc-actions">
        <button v-if="residential.tour" type="button" class="rc-btn" @click="emit('tour')">
          <Icon name="camera" :size="16" />{{ en ? 'View in 360°' : 'Ver en 360°' }}
        </button>
        <NuxtLink v-if="residential.listingId" class="rc-link" :to="localePath(`/propiedades/${residential.listingId}`)">
          {{ en ? 'View property' : 'Ver propiedad' }}
        </NuxtLink>
      </div>
    </div>
    <button type="button" class="rc-close" :aria-label="en ? 'Close' : 'Cerrar'" @click="emit('close')">
      <Icon name="close" :size="16" />
    </button>
  </article>
</template>

<style scoped>
.rc {
  position: relative; display: flex; overflow: hidden; border-radius: 16px;
  background: var(--color-white); color: var(--color-ink); box-shadow: 0 6px 20px rgba(41, 40, 32,.3);
}
.rc-photo { width: 34%; min-height: 130px; object-fit: cover; flex: none; }
.rc-info { padding: 14px 48px 14px 16px; min-width: 0; }
.rc-kind { display: flex; align-items: center; gap: 6px; margin: 0 0 4px; font-size: 12.5px; font-weight: 700; color: var(--color-ink-soft); }
.rc-title { margin: 0 0 4px; font-family: var(--font-display); font-size: 17px; font-weight: 800; }
.rc-text { margin: 0; font-size: 13.5px; line-height: 1.45; color: var(--color-ink-soft); }
.rc-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin-top: 10px; }
.rc-btn {
  display: inline-flex; align-items: center; gap: 7px; padding: 9px 15px; border: 0; border-radius: 999px;
  background: var(--color-forest); color: var(--color-sand); font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer;
}
.rc-link { font-size: 13.5px; font-weight: 700; color: var(--color-ink); text-underline-offset: 3px; }
.rc-close {
  position: absolute; top: 6px; right: 6px; width: 36px; height: 36px; display: grid; place-items: center;
  border: 0; border-radius: 50%; background: transparent; color: inherit; cursor: pointer;
}
.rc-btn:focus-visible, .rc-close:focus-visible, .rc-link:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
</style>
