<script setup lang="ts">
import type { Ref } from 'vue'
import type { MultiProject, ProjectData, ProjectHouse } from '#shared/types/project'
import { statusStyles } from '#shared/projects'

// Availability plan → house sheet → 360° tour, all in place so the visitor
// never leaves the listing page. A single-home project skips straight to the
// tour, exactly as before. The gallery and the tour only load once a house is
// opened.
const props = defineProps<{ project: ProjectData; contactHref?: string }>()
const { lang } = useLocale()
const en = computed(() => lang.value === 'en')

type View = 'map' | 'preview' | 'tour'
const view = ref<View>('map')
const selectedId = ref<string | null>(null)
const photo = ref(0)
const notice = ref('')
let noticeTimer: ReturnType<typeof setTimeout> | undefined

const root = ref<HTMLElement>()
const headings: Record<View, Ref<HTMLElement | undefined>> = { map: ref(), preview: ref(), tour: ref() }
const mapHead = headings.map
const previewHead = headings.preview
const tourHead = headings.tour

const multi = computed(() => (props.project.type === 'multi' ? props.project as MultiProject : null))
const styles = computed(() => (multi.value ? statusStyles(multi.value) : null))
const house = computed(() => multi.value?.houses.find(h => h.id === selectedId.value) ?? null)
const counts = computed(() => {
  const c = { available: 0, reserved: 0, sold: 0 }
  for (const h of multi.value?.houses ?? []) c[h.status]++
  return c
})

const style = (h: ProjectHouse) => styles.value![h.status]
const tooltip = (h: ProjectHouse) =>
  [h.label, h.preview.type, multi.value?.map.showPrice && h.status !== 'sold' ? h.preview.price : '', style(h).label]
    .filter(Boolean).join(' · ')

async function show(next: View) {
  view.value = next
  await nextTick()
  // Keep the viewer in sight and move focus to the new view's heading, so
  // keyboard and screen-reader users land where the content changed.
  const top = root.value?.getBoundingClientRect().top ?? 0
  if (top < 0) root.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  headings[next].value?.focus({ preventScroll: true })
}

function openHouse(h: ProjectHouse) {
  if (!style(h).clickable) {
    notice.value = `${h.label}: ${style(h).label.toLowerCase()} · ${en.value ? 'not available' : 'no disponible'}`
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => { notice.value = '' }, 3500)
    return
  }
  selectedId.value = h.id
  photo.value = 0
  show('preview')
}

function backToMap() {
  const id = selectedId.value
  show('map').then(() => {
    // Return focus to the marker the visitor came from.
    root.value?.querySelector<HTMLElement>(`[data-house="${id}"]`)?.focus()
  })
}

onBeforeUnmount(() => clearTimeout(noticeTimer))
</script>

<template>
  <div ref="root" class="pv">
    <!-- Single home: the tour is the whole experience. -->
    <PanoramaTour v-if="project.type === 'single'" :tour="project.tour" :title="project.name" />

    <template v-else-if="multi && styles">
      <!-- MAP -->
      <div v-show="view === 'map'" class="pv-view">
        <div class="pv-bar">
          <h3 ref="mapHead" tabindex="-1" class="pv-title">{{ en ? 'Project availability' : 'Disponibilidad del proyecto' }}</h3>
          <ul class="pv-legend">
            <li v-for="(s, key) in styles" :key="key">
              <span class="pv-swatch" :class="`is-${key}`" :style="`--c:${s.color}`" />{{ s.label }} <span class="pv-count">({{ counts[key] }})</span>
            </li>
          </ul>
        </div>

        <div class="pv-map" :style="`aspect-ratio:${multi.map.width} / ${multi.map.height}`">
          <img :src="multi.map.image" :alt="en ? `Site plan of ${multi.name}` : `Plano de ${multi.name}`" class="pv-map-img">
          <button
            v-for="h in multi.houses"
            :key="h.id"
            type="button"
            class="pv-marker"
            :class="[`is-${h.status}`, { 'is-locked': !style(h).clickable }]"
            :style="`left:${h.x}%;top:${h.y}%;--c:${style(h).color}`"
            :data-house="h.id"
            :aria-disabled="!style(h).clickable || undefined"
            :aria-label="tooltip(h)"
            @click="openHouse(h)"
          >
            <span class="pv-marker-dot" aria-hidden="true">
              <Icon v-if="h.status === 'sold'" name="close" :size="12" />
              <Icon v-else-if="h.status === 'reserved'" name="clock" :size="12" />
              <Icon v-else name="check" :size="12" />
            </span>
            <span class="pv-marker-label">{{ h.label }}</span>
            <span class="pv-tip" role="tooltip">{{ tooltip(h) }}</span>
          </button>
          <Transition name="pv-fade">
            <p v-if="notice" class="pv-notice" role="status"><Icon name="alert" :size="16" />{{ notice }}</p>
          </Transition>
        </div>
        <p class="pv-help">{{ en ? 'Click a home to see its details.' : 'Haz clic en una casa para ver su ficha.' }}</p>
      </div>

      <!-- PREVIEW -->
      <div v-if="house" v-show="view === 'preview'" class="pv-view pv-preview">
        <div class="pv-gallery">
          <img :key="photo" :src="house.preview.gallery[photo]" :alt="`${house.label} · ${photo + 1}`" class="pv-photo">
          <div v-if="house.preview.gallery.length > 1" class="pv-thumbs">
            <button
              v-for="(src, i) in house.preview.gallery"
              :key="src + i"
              type="button"
              class="pv-thumb"
              :class="{ on: i === photo }"
              :aria-label="`${en ? 'Photo' : 'Foto'} ${i + 1}`"
              :aria-current="i === photo ? 'true' : undefined"
              @click="photo = i"
            >
              <img :src="src" alt="" loading="lazy">
            </button>
          </div>
        </div>

        <div class="pv-info">
          <div class="pv-info-head">
            <h3 ref="previewHead" tabindex="-1" class="pv-title">{{ house.label }}</h3>
            <span class="pv-badge" :style="`--c:${style(house).color}`">{{ style(house).label }}</span>
          </div>
          <p v-if="house.preview.price" class="pv-price num">{{ house.preview.price }}</p>
          <dl class="pv-facts">
            <div><dt>{{ en ? 'Layout' : 'Tipología' }}</dt><dd>{{ house.preview.type }}</dd></div>
            <div><dt>{{ en ? 'Area' : 'Superficie' }}</dt><dd>{{ house.preview.area }}</dd></div>
            <div v-if="house.preview.beds != null"><dt>{{ en ? 'Bedrooms' : 'Habitaciones' }}</dt><dd>{{ house.preview.beds }}</dd></div>
            <div v-if="house.preview.baths != null"><dt>{{ en ? 'Bathrooms' : 'Baños' }}</dt><dd>{{ house.preview.baths }}</dd></div>
          </dl>
          <p class="pv-desc">{{ house.preview.description }}</p>

          <!-- Where it sits in the project: the plan in miniature. -->
          <div class="pv-mini" :style="`aspect-ratio:${multi.map.width} / ${multi.map.height}`" aria-hidden="true">
            <img :src="multi.map.image" alt="">
            <span class="pv-mini-pin" :style="`left:${house.x}%;top:${house.y}%;--c:${style(house).color}`" />
          </div>

          <div class="pv-actions">
            <button v-if="house.tour" type="button" class="pv-btn pv-btn-main" @click="show('tour')">
              <Icon name="compass" :size="17" />{{ en ? 'View in 360°' : 'Ver en 360°' }}
            </button>
            <a v-if="contactHref" :href="contactHref" target="_blank" rel="noopener" class="pv-btn">
              <Icon name="chat" :size="17" />{{ en ? 'Contact' : 'Contactar' }}
            </a>
            <button type="button" class="pv-btn pv-btn-ghost" @click="backToMap">
              <Icon name="arrow-left" :size="17" />{{ en ? 'Back to map' : 'Volver al mapa' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 360° TOUR: mounted only when asked for, so its panoramas load on demand. -->
      <div v-if="house?.tour && view === 'tour'" class="pv-view">
        <div class="pv-bar">
          <button type="button" class="pv-btn pv-btn-ghost" @click="show('preview')">
            <Icon name="arrow-left" :size="17" />{{ en ? 'Back to details' : 'Volver al preview' }}
          </button>
          <h3 ref="tourHead" tabindex="-1" class="pv-title">{{ house.label }} · 360°</h3>
        </div>
        <PanoramaTour :key="house.id" :tour="house.tour" :title="house.label" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.pv { scroll-margin-top: 90px; }
.pv-view { display: grid; gap: 14px; }
.pv-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 18px; }
.pv-title { margin: 0; font-family: var(--font-display); font-weight: 800; font-size: 22px; color: var(--color-ink); outline: none; }
.pv-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 0; padding: 0; list-style: none; font-size: 14px; color: var(--color-ink-soft); }
.pv-legend li { display: flex; align-items: center; gap: 6px; }
.pv-count { opacity: .7; }
.pv-swatch { width: 12px; height: 12px; border-radius: 50%; background: var(--c); }
.pv-swatch.is-sold { background: repeating-linear-gradient(45deg, var(--c) 0 3px, #fff 3px 5px); border: 1px solid var(--c); }

.pv-map { position: relative; width: 100%; border-radius: 20px; overflow: hidden; background: #e8ecdf; }
.pv-map-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
.pv-marker {
  position: absolute; transform: translate(-50%, -50%);
  display: flex; align-items: center; gap: 6px;
  padding: 4px 10px 4px 4px; border-radius: 999px; border: 2px solid var(--c);
  background: #fff; color: var(--color-ink); font: inherit; font-size: 13px; font-weight: 700;
  cursor: pointer; box-shadow: 0 4px 14px rgba(0, 0, 0, .18);
  transition: transform .18s ease, box-shadow .18s ease;
}
.pv-marker:hover, .pv-marker:focus-visible { transform: translate(-50%, -50%) scale(1.08); box-shadow: 0 6px 20px rgba(0, 0, 0, .25); z-index: 2; }
.pv-marker:focus-visible { outline: 3px solid var(--c); outline-offset: 2px; }
.pv-marker.is-locked { cursor: not-allowed; background: #f1f1f1; color: #6b6b6b; }
.pv-marker.is-locked .pv-marker-label { text-decoration: line-through; }
.pv-marker-dot { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--c); color: #fff; }
.pv-tip {
  position: absolute; left: 50%; bottom: calc(100% + 8px); transform: translateX(-50%);
  padding: 6px 10px; border-radius: 8px; background: rgba(28, 23, 18, .92); color: #fff;
  font-size: 12px; font-weight: 600; white-space: nowrap; pointer-events: none;
  opacity: 0; transition: opacity .15s;
}
.pv-marker:hover .pv-tip, .pv-marker:focus-visible .pv-tip { opacity: 1; }
.pv-notice {
  position: absolute; left: 50%; top: 14px; transform: translateX(-50%); z-index: 3; margin: 0;
  display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px;
  background: rgba(28, 23, 18, .9); color: #fff; font-size: 14px; white-space: nowrap;
}
.pv-help { margin: 0; font-size: 14px; color: var(--color-ink-soft); }
.pv-fade-enter-active, .pv-fade-leave-active { transition: opacity .2s; }
.pv-fade-enter-from, .pv-fade-leave-to { opacity: 0; }

.pv-preview { grid-template-columns: 1.3fr 1fr; gap: 24px; align-items: start; }
.pv-gallery { display: grid; gap: 10px; }
.pv-photo { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 18px; background: #eee; animation: pv-in .25s ease; }
@keyframes pv-in { from { opacity: .4; } }
.pv-thumbs { display: flex; gap: 8px; overflow-x: auto; }
.pv-thumb { flex: none; width: 84px; height: 60px; padding: 0; border: 2px solid transparent; border-radius: 10px; overflow: hidden; cursor: pointer; background: none; }
.pv-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.pv-thumb.on { border-color: var(--kc, var(--color-terracotta, #b8864b)); }

.pv-info { display: grid; gap: 14px; }
.pv-info-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.pv-badge { padding: 4px 10px; border-radius: 999px; background: var(--c); color: #fff; font-size: 13px; font-weight: 700; }
.pv-price { margin: 0; font-size: 26px; font-weight: 800; color: var(--color-ink); }
.pv-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 0; }
.pv-facts div { padding: 10px 12px; border-radius: 12px; background: rgba(0, 0, 0, .04); }
.pv-facts dt { font-size: 12px; color: var(--color-ink-soft); }
.pv-facts dd { margin: 2px 0 0; font-weight: 700; color: var(--color-ink); }
.pv-desc { margin: 0; line-height: 1.55; color: var(--color-ink-soft); }
.pv-mini { position: relative; width: 100%; max-width: 280px; border-radius: 12px; overflow: hidden; background: #e8ecdf; }
.pv-mini img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
.pv-mini-pin { position: absolute; width: 14px; height: 14px; border-radius: 50%; transform: translate(-50%, -50%); background: var(--c); box-shadow: 0 0 0 4px #fff, 0 0 0 7px var(--c); }

.pv-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.pv-btn {
  display: inline-flex; align-items: center; gap: 8px; padding: 11px 18px; border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, .15); background: #fff; color: var(--color-ink);
  font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; text-decoration: none;
}
.pv-btn:hover { border-color: var(--color-ink); }
.pv-btn-main { background: var(--color-ink, #2b2117); border-color: var(--color-ink, #2b2117); color: #fff; }
.pv-btn-ghost { background: transparent; }

@media (max-width: 760px) {
  .pv-preview { grid-template-columns: 1fr; }
  .pv-marker { padding: 3px; font-size: 12px; }
  .pv-marker-label { display: none; }
  .pv-marker-dot { width: 20px; height: 20px; }
  .pv-map { border-radius: 14px; }
  .pv-notice { white-space: normal; width: max-content; max-width: calc(100% - 24px); }
}
@media (prefers-reduced-motion: reduce) {
  .pv-marker, .pv-photo { transition: none; animation: none; }
}
</style>
