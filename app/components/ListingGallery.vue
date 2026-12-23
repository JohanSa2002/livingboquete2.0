<script setup lang="ts">
// Photos of a listing: one at a time edge to edge, swiped natively, with the
// page's title over them (default slot), a row with the next ones below, and a
// full-screen viewer. The button always says how many there are, so nobody
// assumes the visible ones are all of them. Image widths (and their x2) must be
// listed under image.screens in nuxt.config.ts.
const props = defineProps<{ images: string[]; name: string; seed: string; color: string; video?: string }>()

const { lang } = useLocale()
const { $lenis } = useNuxtApp()
const en = computed(() => lang.value === 'en')
const photos = computed(() => [...new Set(props.images)].filter(hasPhoto))
const count = computed(() => photos.value.length)
const THUMBS = 3
const thumbs = computed(() => (count.value > 2 ? photos.value.slice(1, 1 + THUMBS) : []))
const hidden = computed(() => count.value - 1 - THUMBS)

const photoAlt = (i: number) => (count.value > 1 ? `${props.name}, ${en.value ? 'photo' : 'foto'} ${i + 1}` : props.name)

// Which slide a scroll-snap strip is resting on.
const slideOf = (el: HTMLElement) => Math.round(el.scrollLeft / Math.max(1, el.clientWidth))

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
  <section class="lg" :aria-label="en ? 'Photos and summary' : 'Fotos y resumen'">
    <div class="lg-hero" :class="{ 'is-art': !count }">
      <div v-if="!count" class="lg-art"><BlogPostArt :seed="seed" :color="color" size="lg" /></div>
      <div v-else class="lg-strip">
        <button v-for="(src, i) in photos" :key="src" type="button" class="lg-cell" @click="show(i)">
          <NuxtImg
            :src="src"
            sizes="sm:100vw lg:100vw hero-2x:100vw"
            densities="x1"
            :alt="photoAlt(i)"
            :loading="i ? 'lazy' : 'eager'"
            :fetchpriority="i ? 'auto' : 'high'"
          />
        </button>
      </div>
      <div class="lg-over">
        <div class="lg-row">
          <slot name="top" />
          <slot name="top-end" />
          <button v-if="count > 1" type="button" class="lg-all" @click="show(0)">
            <Icon name="camera" :size="17" aria-hidden="true" />
            {{ en ? `See all ${count} photos` : `Ver las ${count} fotos` }}
          </button>
        </div>
        <div class="lg-row is-end"><slot /></div>
      </div>
    </div>

    <div class="lg-below">
      <slot name="below" />
      <div v-if="thumbs.length" class="lg-thumbs">
        <button v-for="(src, i) in thumbs" :key="src" type="button" class="lg-cell" @click="show(i + 1)">
          <NuxtImg :src="src" :width="420" :height="280" densities="x1 x2" :alt="photoAlt(i + 1)" loading="lazy" />
          <span v-if="i === THUMBS - 1 && hidden > 0" class="lg-rest num">+{{ hidden }}</span>
        </button>
      </div>
      <div v-if="video" class="lg-video"><YouTubeFacade :url="video" :title="name" /></div>
    </div>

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
  </section>
</template>

<style scoped>
.lg-hero {
  position: relative;
  height: clamp(480px, 74svh, 760px);
  overflow: hidden;
  background: var(--color-ink);
}
.lg-hero.is-art { height: clamp(420px, 56svh, 560px); }
.lg-art { position: absolute; inset: 0; }
.lg-strip {
  position: absolute; inset: 0; display: flex;
  overflow-x: auto; overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory; scrollbar-width: none;
}
.lg-strip::-webkit-scrollbar { display: none; }
.lg-strip .lg-cell { flex: 0 0 100%; scroll-snap-align: start; scroll-snap-stop: always; }

/* Text sits over the photos but lets swipes and clicks through. */
.lg-over {
  position: absolute; inset: 0;
  display: flex; flex-direction: column; justify-content: space-between; gap: 24px;
  padding: 26px max(26px, calc((100% - 1120px) / 2 + 26px)) 84px;
  background:
    linear-gradient(to top, rgba(20, 14, 8, .9), rgba(20, 14, 8, .62) 32%, rgba(20, 14, 8, 0) 66%),
    linear-gradient(to bottom, rgba(20, 14, 8, .32), rgba(20, 14, 8, 0) 26%);
  pointer-events: none;
}
.lg-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.lg-row :deep(.back-btn) { margin-right: auto; }
.lg-row.is-end { gap: 12px 32px; flex-wrap: wrap; align-items: flex-end; }
.lg-row :deep(a), .lg-row :deep(button) { pointer-events: auto; }

.lg-below { position: relative; max-width: 1120px; margin: -46px auto 0; padding: 0 26px; }
.lg-thumbs { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 14px; margin-top: 14px; }
.lg-thumbs .lg-cell { aspect-ratio: 3 / 2; border-radius: 16px; }
.lg-rest {
  position: absolute; inset: 0; display: grid; place-items: center;
  background: rgba(20, 14, 8, .55); color: #fff;
  font-family: var(--font-display); font-weight: 800; font-size: 30px;
}
.lg-video { position: relative; overflow: hidden; aspect-ratio: 16 / 9; margin-top: 14px; border-radius: 16px; background: var(--color-sand-deep); }

.lg-cell { position: relative; min-width: 0; min-height: 0; padding: 0; border: 0; background: var(--color-sand-deep); cursor: zoom-in; overflow: hidden; }
.lg-cell img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.lg-cell:focus-visible { box-shadow: none; }
.lg-cell:focus-visible::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 4px var(--color-forest), inset 0 0 0 7px var(--color-white); }
.lg-strip .lg-cell:focus-visible::after { border-radius: 0; }
.lg-thumbs img { transition: transform .3s var(--ease-out); }
@media (hover: hover) and (pointer: fine) {
  .lg-thumbs .lg-cell:hover img { transform: scale(1.03); }
}

.lg-all {
  display: inline-flex; align-items: center; gap: 8px; flex: none;
  min-height: 46px; padding: 0 18px;
  border: 0; border-radius: 999px;
  background: var(--color-white); color: var(--color-ink);
  font: inherit; font-size: 14.5px; font-weight: 700;
  cursor: pointer;
  transition: transform .16s var(--ease-out);
}
.lg-all:active { transform: scale(.97); }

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
  .lg-hero { height: clamp(460px, 72svh, 640px); }
  .lg-over { padding: 18px 20px 68px; }
  .lg-below { margin-top: -44px; padding: 0 20px; }
  /* The photos above are swiped instead. */
  .lg-thumbs { display: none; }
  /* Swiping does this job on a phone. */
  .lg-prev, .lg-next { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .lg-track { scroll-behavior: auto; }
  .lg-all, .lg-thumbs img { transition: none; }
}
</style>
