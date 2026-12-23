<script setup lang="ts">
import type { ListingKind } from '#shared/types/content'
import { kindMeta } from '#shared/utils/listings'

// Top of every listing page: the photos edge to edge with name, place and price
// over them, and the key figures on a card that overlaps their lower edge.
const props = defineProps<{
  id: string
  kind: ListingKind
  name: string
  place: string
  price: string
  priceNote?: string
  verified?: boolean
  images: string[]
  video?: string
  figures: { label: string; value: string }[]
  back: string
}>()
const { lang, t } = useLocale()
const meta = computed(() => kindMeta(props.kind))
</script>

<template>
  <ListingGallery :images="images" :name="name" :seed="id" :color="meta.color" :video="video">
    <template #top><BackButton :to="back" /></template>
    <template #top-end><FavoriteButton :id="id" :name="name" /></template>
    <div class="lh-text">
      <div class="lh-tags">
        <span class="lh-tag"><span class="lh-dot" :style="`background:${meta.color}`" />{{ t(meta.label) }}</span>
        <span v-if="verified" class="lh-tag"><Icon name="check" :size="14" />{{ lang === 'en' ? 'Verified in person' : 'Verificada en persona' }}</span>
      </div>
      <h1>{{ name }}</h1>
      <p class="lh-place"><Icon name="location" :size="17" />{{ place }}</p>
    </div>
    <p class="lh-price">
      <strong class="num">{{ price }}</strong>
      <span v-if="priceNote">{{ priceNote }}</span>
    </p>
    <template #below><ListingFigures :items="figures" /></template>
  </ListingGallery>
</template>

<style scoped>
.lh-text { flex: 1 1 440px; min-width: 0; }
.lh-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.lh-tag {
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 30px; padding: 0 12px; border-radius: 999px;
  background: var(--color-white); color: var(--color-ink);
  font-size: 13px; font-weight: 700;
}
.lh-dot { width: 9px; height: 9px; border-radius: 50%; }
h1 {
  margin: 0 0 12px;
  font-family: var(--font-display); font-weight: 800;
  font-size: clamp(34px, 5.4vw, 68px); line-height: 1; letter-spacing: -.028em;
  color: #fff; text-wrap: balance; overflow-wrap: break-word;
}
.lh-place { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 17px; font-weight: 500; color: #fff; }
.lh-price { display: flex; flex-direction: column; margin: 0; color: #fff; }
.lh-price strong { font-family: var(--font-display); font-weight: 800; font-size: clamp(30px, 3.6vw, 46px); line-height: 1.05; letter-spacing: -.02em; }
.lh-price span { margin-top: 4px; font-size: 15px; font-weight: 500; }
@media (max-width: 700px) {
  .lh-text { flex-basis: 100%; }
  .lh-place { font-size: 15.5px; }
}
</style>
