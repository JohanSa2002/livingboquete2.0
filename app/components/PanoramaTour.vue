<script setup lang="ts">
import '@photo-sphere-viewer/core/index.css'
import '@photo-sphere-viewer/markers-plugin/index.css'
import '@photo-sphere-viewer/virtual-tour-plugin/index.css'
import type { Viewer } from '@photo-sphere-viewer/core'
import type { VirtualTourLink, VirtualTourNode, VirtualTourPlugin } from '@photo-sphere-viewer/virtual-tour-plugin'
import type { TourData } from '#shared/types/tour'
import { validateTour } from '#shared/tours'

// Multi-room 360° tour: one panorama per room, hotspots on the doors.
// Photo Sphere Viewer (three.js) only runs in the browser, so it is imported
// on mount; the server renders the frame and the room list only.
const props = defineProps<{
  tour: TourData
  title?: string
  // Fill the parent instead of keeping the 16:9 frame (full-screen viewer).
  fill?: boolean
}>()
const { lang } = useLocale()
const en = computed(() => lang.value === 'en')

const el = ref<HTMLDivElement>()
const currentId = ref(props.tour.config.initialScene)
const loading = ref(true)
const failed = ref(false)
let viewer: Viewer | null = null
let plugin: VirtualTourPlugin | null = null
// True once the first panorama has shown; later load errors are left to the
// viewer's own message instead of covering the whole tour.
let ready = false
// Scenes visited, so ↓ can walk back the way the user came.
const history: string[] = []
// Scene ↓ is walking back to; node-changed pops history only when it lands
// there, so an aborted or overridden transition leaves history intact.
let backTarget: string | null = null
// ↑ only enters a door within this angle of the centre of the view.
const AHEAD_MAX = Math.PI / 4

const sceneById = (id: string) => props.tour.scenes.find(s => s.id === id)
const multiRoom = computed(() => props.tour.scenes.length > 1)
const current = computed(() => sceneById(currentId.value))
const deg = (v: number) => `${v}deg`

function buildNodes(): VirtualTourNode[] {
  return props.tour.scenes.map(scene => ({
    id: scene.id,
    panorama: scene.image,
    name: scene.name,
    caption: scene.name,
    links: (props.tour.hotspots[scene.id] ?? []).map<VirtualTourLink>(h => ({
      nodeId: h.sceneId,
      position: { yaw: deg(h.yaw), pitch: deg(h.pitch) },
      data: { label: h.label },
    })),
  }))
}

// The visible "glowing dot" on each door; the label lives in the tooltip.
function hotspotElement(link: VirtualTourLink) {
  const dot = document.createElement('button')
  dot.type = 'button'
  dot.className = 'pt-hotspot'
  dot.setAttribute('aria-label', `${en.value ? 'Go to' : 'Ir a'} ${link.data?.label ?? link.nodeId}`)
  dot.innerHTML = '<span class="pt-hotspot-ring"></span><span class="pt-hotspot-core"></span>'
  return dot
}

function goTo(id: string) {
  if (!plugin || id === currentId.value) return
  return plugin.setCurrentNode(id)
}

function goBack() {
  const prev = history.at(-1)
  if (!prev || !plugin) return
  backTarget = prev
  goTo(prev)?.then((ok) => {
    if (!ok && backTarget === prev) backTarget = null
  })
}

// ↑ walks through the door you are facing (the hotspot nearest the centre of
// the view), ↓ goes back, ←/→ look around. Only while the tour has focus, so
// the arrow keys still scroll the page everywhere else.
function onKeydown(e: KeyboardEvent) {
  if (!viewer) return
  const { yaw, pitch } = viewer.getPosition()
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    // animate() ignores the position unless both yaw and pitch are given.
    viewer.animate({ yaw: yaw + (e.key === 'ArrowLeft' ? -1 : 1) * Math.PI / 8, pitch, speed: '6rpm' })
  }
  else if (e.key === 'ArrowUp') {
    const spots = props.tour.hotspots[currentId.value] ?? []
    const angle = (a: number) => Math.abs(Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)))
    const ahead = spots
      .map(h => ({ h, d: angle(h.yaw * Math.PI / 180) }))
      .filter(a => a.d <= AHEAD_MAX)
      .sort((a, b) => a.d - b.d)[0]
    if (ahead) goTo(ahead.h.sceneId)
  }
  else if (e.key === 'ArrowDown') {
    goBack()
  }
  else return
  e.preventDefault()
}

onMounted(async () => {
  if (import.meta.dev) {
    const errors = validateTour(props.tour)
    if (errors.length) console.warn('[PanoramaTour] tour con errores:\n- ' + errors.join('\n- '))
  }
  try {
    const [{ Viewer }, { MarkersPlugin }, { VirtualTourPlugin }, { GyroscopePlugin }] = await Promise.all([
      import('@photo-sphere-viewer/core'),
      import('@photo-sphere-viewer/markers-plugin'),
      import('@photo-sphere-viewer/virtual-tour-plugin'),
      import('@photo-sphere-viewer/gyroscope-plugin'),
    ])
    if (!el.value) return
    const { config } = props.tour
    const start = sceneById(config.initialScene)
    const view = start?.initialView ?? config.initialView

    viewer = new Viewer({
      container: el.value,
      defaultYaw: deg(view.yaw),
      defaultPitch: deg(view.pitch),
      minFov: config.minFov,
      maxFov: config.maxFov,
      defaultZoomLvl: 30,
      mousewheelCtrlKey: true,
      touchmoveTwoFingers: false,
      keyboard: false,
      loadingTxt: en.value ? 'Loading…' : 'Cargando…',
      navbar: ['zoom', 'move', 'gyroscope', 'caption', 'fullscreen'],
      lang: en.value
        ? {}
        : {
            zoom: 'Zoom', zoomOut: 'Alejar', zoomIn: 'Acercar', moveUp: 'Arriba', moveDown: 'Abajo',
            moveLeft: 'Izquierda', moveRight: 'Derecha', fullscreen: 'Pantalla completa',
            loadError: 'No se pudo cargar la panorámica', twoFingers: 'Usa dos dedos para moverte',
            ctrlZoom: 'Usa Ctrl + rueda para hacer zoom', gyroscope: 'Giroscopio',
          },
      plugins: [
        MarkersPlugin,
        [GyroscopePlugin, { touchmove: true }],
        [VirtualTourPlugin, {
          positionMode: 'manual',
          renderMode: '2d',
          nodes: buildNodes(),
          startNodeId: config.initialScene,
          preload: true,
          // fade: cross-fade in place. slide: first turn toward the door, then
          // fade, which reads as walking through it.
          transitionOptions: {
            showLoader: true,
            effect: 'fade',
            speed: 1200,
            rotation: config.transition === 'slide',
          },
          getLinkTooltip: (_c: string, link: VirtualTourLink) => link.data?.label ?? '',
          arrowStyle: { element: hotspotElement, size: { width: 56, height: 56 } },
        }],
      ],
    })

    plugin = viewer.getPlugin(VirtualTourPlugin) as VirtualTourPlugin
    plugin.addEventListener('node-changed', ({ node, data }) => {
      if (data.fromNode) {
        if (backTarget === node.id) history.pop()
        else history.push(data.fromNode.id)
      }
      backTarget = null
      currentId.value = node.id
      // Each room can say where the visitor looks first.
      const v = sceneById(node.id)?.initialView
      if (v && data.fromNode) viewer?.rotate({ yaw: deg(v.yaw), pitch: deg(v.pitch) })
    })
    viewer.addEventListener('ready', () => {
      ready = true
      loading.value = false
    }, { once: true })
    // Only the first panorama failing means the tour is unusable; a later room
    // failing shows the viewer's own error and the other rooms still work.
    viewer.addEventListener('panorama-error', () => {
      if (ready) return
      failed.value = true
      loading.value = false
    })
  }
  catch (err) {
    console.error('[PanoramaTour]', err)
    failed.value = true
    loading.value = false
  }
})

onBeforeUnmount(() => {
  viewer?.destroy()
  viewer = null
  plugin = null
})
</script>

<template>
  <div class="pt" :class="{ 'is-fill': fill }">
    <div
      class="pt-stage"
      tabindex="0"
      role="application"
      :aria-label="`${en ? 'Virtual 360° tour' : 'Tour virtual 360°'}${title ? ` · ${title}` : ''}. ${multiRoom ? (en ? 'Drag to look around; arrow up enters the door ahead, arrow down goes back.' : 'Arrastra para mirar alrededor; flecha arriba entra por la puerta de enfrente, flecha abajo regresa.') : (en ? 'Drag or use the left and right arrows to look around.' : 'Arrastra o usa las flechas izquierda y derecha para mirar alrededor.')}`"
      @keydown="onKeydown"
    >
      <!-- Owned by Photo Sphere Viewer; Vue never renders inside it. -->
      <div ref="el" class="pt-viewer" />
      <div v-if="loading && !failed" class="pt-placeholder">{{ en ? 'Loading tour…' : 'Cargando tour…' }}</div>
      <div v-if="failed" class="pt-placeholder">{{ en ? 'The tour could not be loaded.' : 'No se pudo cargar el tour.' }}</div>
      <p v-if="!loading && !failed" class="pt-hint">
        <template v-if="multiRoom">{{ en ? 'Drag to look around · tap the dots to change room' : 'Arrastra para mirar · toca los puntos para cambiar de habitación' }}</template>
        <template v-else>{{ en ? 'Drag to look around' : 'Arrastra para mirar alrededor' }}</template>
      </p>
    </div>

    <nav v-if="multiRoom" class="pt-rooms" :aria-label="en ? 'Rooms' : 'Habitaciones'">
      <button
        v-for="s in tour.scenes"
        :key="s.id"
        type="button"
        class="pt-room"
        :class="{ on: s.id === currentId }"
        :aria-current="s.id === currentId ? 'true' : undefined"
        @click="goTo(s.id)"
      >
        <img v-if="s.preview" :src="s.preview" alt="" loading="lazy" width="96" height="48">
        <span>{{ s.name }}</span>
      </button>
    </nav>
    <p class="pt-sr" aria-live="polite">{{ current?.name }}</p>
  </div>
</template>

<style scoped>
.pt { display: grid; gap: 12px; }
.pt-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.pt-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  min-height: 320px;
  border-radius: 20px;
  overflow: hidden;
  background: #1f1a14;
  outline: none;
}
.pt-stage:focus-visible { box-shadow: 0 0 0 3px var(--kc, #b8864b); }
.pt-viewer { position: absolute; inset: 0; }
.pt-placeholder {
  position: absolute; inset: 0; display: grid; place-items: center;
  color: #f3eadb; font-size: 15px; z-index: 1; background: #1f1a14;
}
.pt-hint {
  position: absolute; left: 50%; bottom: 58px; transform: translateX(-50%);
  z-index: 90; margin: 0; padding: 6px 14px; border-radius: 999px;
  background: rgba(20, 16, 12, .6); color: #fff; font-size: 13px; white-space: nowrap;
  pointer-events: none;
  animation: pt-hint-out .6s ease 5s forwards;
}
@keyframes pt-hint-out { to { opacity: 0; } }

.pt-rooms { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; }
.pt-room {
  flex: none; display: flex; align-items: center; gap: 8px;
  padding: 6px 12px 6px 6px; border-radius: 999px; cursor: pointer;
  border: 1px solid rgba(0, 0, 0, .12); background: #fff; color: var(--color-ink); font: inherit; font-size: 14px;
  transition: border-color .2s, background .2s;
}
.pt-room img { width: 48px; height: 24px; object-fit: cover; border-radius: 999px; }
.pt-room:hover { border-color: var(--kc, #b8864b); }
.pt-room.on { background: var(--kc, #b8864b); border-color: var(--kc, #b8864b); color: #fff; }

/* Hotspots are created by the viewer, outside this component's scope. */
:global(.pt-hotspot) {
  position: relative; width: 56px; height: 56px; padding: 0; border: 0; background: none; cursor: pointer;
}
:global(.pt-hotspot-core) {
  position: absolute; inset: 16px; border-radius: 50%;
  background: #fff; box-shadow: 0 0 0 4px rgba(255, 255, 255, .35), 0 0 18px rgba(255, 255, 255, .9);
  transition: transform .2s;
}
:global(.pt-hotspot-ring) {
  position: absolute; inset: 6px; border-radius: 50%; border: 2px solid rgba(255, 255, 255, .85);
  animation: pt-pulse 1.8s ease-out infinite;
}
:global(.pt-hotspot:hover .pt-hotspot-core) { transform: scale(1.2); }
@keyframes pt-pulse { from { transform: scale(.6); opacity: 1; } to { transform: scale(1.3); opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  :global(.pt-hotspot-ring) { animation: none; }
}
@media (max-width: 640px) {
  .pt-stage { aspect-ratio: 4 / 5; border-radius: 14px; }
  .pt-hint { white-space: normal; width: max-content; max-width: calc(100% - 32px); text-align: center; }
}
.pt.is-fill { height: 100%; gap: 0; grid-template-rows: minmax(0, 1fr) auto; }
.pt.is-fill .pt-stage { aspect-ratio: auto; height: 100%; min-height: 0; border-radius: 0; }
.pt.is-fill .pt-rooms { padding: 10px 16px; min-width: 0; }
</style>
