<script setup lang="ts">
// Photos of a listing: a grid on desktop, a swipeable strip on phones, and a
// full-screen viewer with every photo. The grid always says how many photos
// there are, so nobody assumes the visible ones are all of them. Image widths
// (and their x2) must be listed under image.screens in nuxt.config.ts.
const props = defineProps<{ images: string[]; name: string; seed: string; color: string; video?: string }>()

const { lang } = useLocale()
const { $lenis } = useNuxtApp()
const en = computed(() => lang.value === 'en')
const photos = computed(() => [...new Set(props.images)].filter(hasPhoto))
const count = computed(() => photos.value.length)
// Layouts exist for 1, 2, 3 and 5 cells; four photos show three.
const cells = computed(() => photos.value.slice(0, count.value >= 5 ? 5 : Math.min(count.value, 3)))

const photoAlt = (i: number) => (count.value > 1 ? `${props.name}, ${en.value ? 'photo' : 'foto'} ${i + 1}` : props.name)

// Which slide a scroll-snap strip is resting on.
const slideOf = (el: HTMLElement) => Math.round(el.scrollLeft / Math.max(1, el.clientWidth))
const stripIndex = ref(0)

// --- Full-screen viewer --------------------------------------------------------
const dialog = ref<HTMLDialogElement>()
const track = ref<HTMLElement>()
const open = ref(false)
const index = ref(0)
// Where a running scroll is heading, so quick presses add up instead of being
// counted from the slide still passing by.
let heading = 0

async function show(i: number) {
  open.value = true
  index.value = i
  await nextTick()
  dialog.value?.showModal()
  $lenis?.stop()
  go(i, 'instant')
}
function go(i: number, behavior: ScrollBehavior = 'auto') {
  const el = track.value
  if (!el || i < 0 || i >= count.value) return
  heading = i
  el.scrollTo({ left: i * el.clientWidth, behavior })
}
const step = (by: number) => go(heading + by)
function onClose() {
  open.value = false
  $lenis?.start()
}
onBeforeUnmount(() => { if (open.value) $lenis?.start() })
</script>

<template>
  <div class="lg" :class="{ 'has-video': video }">
    <div class="lg-photos">
      <div v-if="!count" class="lg-art"><BlogPostArt :seed="seed" :color="color" size="lg" /></div>
      <template v-else>
        <!-- Phones: every photo, swiped natively. -->
        <div class="lg-strip" @scroll.passive="stripIndex = slideOf($event.currentTarget as HTMLElement)">
          <button v-for="(src, i) in photos" :key="src" type="button" class="lg-cell" @click="show(i)">
            <NuxtImg :src="src" :width="800" :height="600" densities="x1 x2" :alt="photoAlt(i)" :loading="i ? 'lazy' : 'eager'" />
          </button>
        </div>
        <div class="lg-grid" :class="`is-${cells.length}`">
          <button v-for="(src, i) in cells" :key="src" type="button" class="lg-cell" @click="show(i)">
            <NuxtImg
              :src="src"
              :width="i ? 560 : 980"
              :height="i ? 380 : 624"
              densities="x1 x2"
              :alt="photoAlt(i)"
              :fetchpriority="i ? 'auto' : 'high'"
            />
          </button>
        </div>
        <button v-if="count > 1" type="button" class="lg-all" @click="show(0)">
          <Icon name="camera" :size="17" aria-hidden="true" />
          {{ en ? `See all ${count} photos` : `Ver las ${count} fotos` }}
        </button>
        <span v-if="count > 1" class="lg-count num" aria-hidden="true">{{ stripIndex + 1 }} / {{ count }}</span>
      </template>
    </div>
    <div v-if="video" class="lg-video"><YouTubeFacade :url="video" :title="name" /></div>

    <dialog
      v-if="open"
      ref="dialog"
      class="lg-viewer"
      :aria-label="en ? `Photos of ${name}` : `Fotos de ${name}`"
      data-lenis-prevent
      @close="onClose"
      @keydown.left.prevent="step(-1)"
      @keydown.right.prevent="step(1)"
    >
      <header class="lg-bar">
        <span class="num" aria-live="polite">{{ index + 1 }} / {{ count }}</span>
        <button type="button" class="lg-btn" autofocus :aria-label="en ? 'Close photos' : 'Cerrar fotos'" @click="dialog?.close()">
          <Icon name="close" :size="22" />
        </button>
      </header>
      <div ref="track" class="lg-track" tabindex="-1" @scrollend="heading = index" @scroll.passive="index = slideOf($event.currentTarget as HTMLElement)">
        <div v-for="(src, i) in photos" :key="src" class="lg-slide">
          <NuxtImg :src="src" :width="1600" densities="x1" :alt="photoAlt(i)" loading="lazy" />
        </div>
      </div>
      <template v-if="count > 1">
        <button type="button" class="lg-btn lg-prev" :disabled="index === 0" :aria-label="en ? 'Previous photo' : 'Foto anterior'" @click="step(-1)">
          <Icon name="arrow-left" :size="22" />
        </button>
        <button type="button" class="lg-btn lg-next" :disabled="index === count - 1" :aria-label="en ? 'Next photo' : 'Foto siguiente'" @click="step(1)">
          <Icon name="arrow-right" :size="22" />
        </button>
      </template>
    </dialog>
  </div>
</template>

<style scoped>
.lg { display: grid; gap: 12px; }
.lg.has-video { grid-template-columns: 1.6fr 1fr; }
.lg-photos, .lg-video {
  position: relative;
  overflow: hidden;
  border-radius: 18px;
  background: var(--color-sand-deep);
}
.lg-photos { aspect-ratio: 16 / 7.5; }
.lg.has-video .lg-photos { aspect-ratio: auto; min-height: 340px; }
.lg-art { position: absolute; inset: 0; }

.lg-grid { position: absolute; inset: 0; display: grid; gap: 8px; }
.lg-grid.is-2 { grid-template-columns: 1fr 1fr; }
.lg-grid.is-3 { grid-template-columns: 2fr 1fr; grid-template-rows: 1fr 1fr; }
.lg-grid.is-5 { grid-template-columns: 2fr 1fr 1fr; grid-template-rows: 1fr 1fr; }
.lg-grid:is(.is-3, .is-5) .lg-cell:first-child { grid-row: 1 / 3; }
.lg-strip { display: none; }

.lg-cell { position: relative; min-width: 0; min-height: 0; padding: 0; border: 0; background: none; cursor: zoom-in; overflow: hidden; }
.lg-cell img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.lg-cell::after { content: ''; position: absolute; inset: 0; background: rgba(20, 15, 10, 0); transition: background-color .18s ease; }
.lg-cell:focus-visible { box-shadow: none; border-radius: 0; }
.lg-cell:focus-visible::after { box-shadow: inset 0 0 0 4px var(--color-forest), inset 0 0 0 6px var(--color-white); }
@media (hover: hover) and (pointer: fine) {
  .lg-cell:hover::after { background: rgba(20, 15, 10, .12); }
}

.lg-all {
  position: absolute; right: 16px; bottom: 16px;
  display: inline-flex; align-items: center; gap: 8px;
  min-height: 44px; padding: 0 18px;
  border: 0; border-radius: 999px;
  background: var(--color-white); color: var(--color-ink);
  font: inherit; font-size: 14.5px; font-weight: 700;
  box-shadow: 0 4px 14px rgba(37, 29, 20, .28);
  cursor: pointer;
  transition: transform .16s var(--ease-out);
}
.lg-all:active { transform: scale(.97); }
.lg-count {
  display: none;
  position: absolute; right: 12px; bottom: 12px;
  padding: 5px 11px; border-radius: 999px;
  background: rgba(37, 29, 20, .78); color: #fff;
  font-size: 13px; font-weight: 700; pointer-events: none;
}

/* --- Viewer --- */
.lg-viewer {
  width: 100vw; height: 100dvh; max-width: none; max-height: none;
  margin: 0; padding: 0; border: 0; overflow: hidden;
  background: #17120c; color: #fff;
}
.lg-viewer[open] { display: flex; flex-direction: column; }
.lg-bar { display: flex; align-items: center; justify-content: space-between; flex: none; padding: 12px 16px 12px 22px; font-weight: 700; }
.lg-track {
  flex: 1; min-height: 0; display: flex;
  overflow-x: auto; overscroll-behavior: contain;
  scroll-snap-type: x mandatory; scroll-behavior: smooth; scrollbar-width: none;
}
.lg-track::-webkit-scrollbar { display: none; }
.lg-slide { flex: 0 0 100%; min-width: 0; display: grid; place-items: center; padding: 0 16px 28px; scroll-snap-align: start; scroll-snap-stop: always; }
.lg-slide img { max-width: 100%; max-height: calc(100dvh - 108px); width: auto; height: auto; object-fit: contain; border-radius: 8px; }
.lg-btn {
  display: grid; place-items: center; width: 46px; height: 46px;
  border: 0; border-radius: 50%;
  background: rgba(255, 255, 255, .14); color: #fff; cursor: pointer;
}
.lg-btn:disabled { opacity: .3; cursor: default; }
.lg-btn:focus-visible { outline: 3px solid #fff; outline-offset: 2px; border-radius: 50%; }
.lg-prev, .lg-next { position: absolute; top: calc(50% - 23px); background: rgba(23, 18, 12, .7); }
.lg-prev { left: 18px; }
.lg-next { right: 18px; }

@media (max-width: 700px) {
  .lg.has-video { grid-template-columns: 1fr; }
  .lg-photos, .lg.has-video .lg-photos { aspect-ratio: 4 / 3; min-height: 0; }
  .lg-video { aspect-ratio: 16 / 9; }
  .lg-grid, .lg-all { display: none; }
  .lg-count { display: block; }
  .lg-strip {
    position: absolute; inset: 0; display: flex;
    overflow-x: auto; overscroll-behavior-x: contain;
    scroll-snap-type: x mandatory; scrollbar-width: none;
  }
  .lg-strip::-webkit-scrollbar { display: none; }
  .lg-strip .lg-cell { flex: 0 0 100%; scroll-snap-align: start; scroll-snap-stop: always; }
  /* Swiping does this job on a phone. */
  .lg-prev, .lg-next { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .lg-track { scroll-behavior: auto; }
  .lg-all { transition: none; }
}
</style>
