<script setup lang="ts">
// Extra photos of a listing: upload several at once, reorder, remove, or make
// one the main photo (`main`, the listing's `img`).
const photos = defineModel<string[]>({ required: true })
const main = defineModel<string>('main', { required: true })
const emit = defineEmits<{ busy: [on: boolean] }>()

const status = ref('')
const errors = ref<string[]>([])
const uploading = ref(false)
const dragging = ref(false)

// One by one: the photos keep the order they were picked in, and the server
// only ever resizes one at a time.
async function add(files: File[]) {
  if (uploading.value || !files.length) return
  uploading.value = true
  emit('busy', true)
  errors.value = []
  let done = 0
  for (const [i, file] of files.entries()) {
    status.value = `Subiendo foto ${i + 1} de ${files.length}…`
    try {
      const url = await uploadAdminImage(file)
      if (main.value) photos.value = [...photos.value, url]
      else main.value = url
      await nextTick()
      done++
    }
    catch (err: any) {
      errors.value.push(`${file.name}: ${err.message}`)
    }
  }
  status.value = done ? `${done === 1 ? '1 foto subida' : `${done} fotos subidas`}. Pulsa Guardar para publicar.` : ''
  uploading.value = false
  emit('busy', false)
}
onBeforeUnmount(() => { if (uploading.value) emit('busy', false) })

function onPick(e: Event) {
  const input = e.target as HTMLInputElement
  add([...(input.files ?? [])])
  // Lets the same file be picked again after removing it.
  input.value = ''
}
function onDrop(e: DragEvent) {
  dragging.value = false
  add([...(e.dataTransfer?.files ?? [])])
}

function move(i: number, by: number) {
  const list = [...photos.value]
  const [src] = list.splice(i, 1)
  list.splice(i + by, 0, src!)
  photos.value = list
}
const remove = (i: number) => { photos.value = photos.value.filter((_, n) => n !== i) }
// Swaps places with the current main photo, so none is lost.
function makeMain(i: number) {
  const old = main.value
  main.value = photos.value[i]!
  photos.value = old ? photos.value.map((src, n) => (n === i ? old : src)) : photos.value.filter((_, n) => n !== i)
}
</script>

<template>
  <div>
    <ul v-if="photos.length" class="ai-grid">
      <li v-for="(src, i) in photos" :key="src" class="ai-item">
        <img :src="src" :alt="`Foto ${i + 1}`" loading="lazy">
        <div class="ai-tools">
          <button type="button" :disabled="i === 0" :aria-label="`Mover antes la foto ${i + 1}`" title="Mover antes" @click="move(i, -1)"><Icon name="arrow-left" :size="16" /></button>
          <button type="button" :disabled="i === photos.length - 1" :aria-label="`Mover después la foto ${i + 1}`" title="Mover después" @click="move(i, 1)"><Icon name="arrow-right" :size="16" /></button>
          <button type="button" class="ai-del" :aria-label="`Quitar la foto ${i + 1}`" title="Quitar" @click="remove(i)"><Icon name="close" :size="16" /></button>
        </div>
        <button type="button" class="ai-main" :aria-label="`Usar la foto ${i + 1} como principal`" @click="makeMain(i)">Usar como principal</button>
      </li>
    </ul>
    <label
      class="ai-drop"
      :class="{ 'is-dragover': dragging, 'is-busy': uploading }"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <input type="file" accept="image/*" multiple :disabled="uploading" @change="onPick">
      <span>{{ uploading ? status : 'Arrastra varias fotos o haz clic para elegirlas' }}</span>
    </label>
    <p class="ai-status" role="status">{{ uploading ? '' : status }}</p>
    <ul v-if="errors.length" class="ai-errors" role="alert"><li v-for="e in errors" :key="e">{{ e }}</li></ul>
  </div>
</template>

<style scoped>
.ai-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(120px, 100%), 1fr)); gap: 10px; margin: 0 0 10px; padding: 0; list-style: none; }
.ai-item { overflow: hidden; border: 1px solid #dddcdb; border-radius: 12px; background: #fff; }
.ai-item img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; }
.ai-tools { display: flex; }
.ai-tools button { flex: 1; display: grid; place-items: center; height: 36px; border: 0; background: none; color: #3d3d39; cursor: pointer; }
.ai-tools button:disabled { opacity: .3; cursor: default; }
.ai-tools .ai-del { color: #b42318; }
.ai-main { width: 100%; min-height: 34px; border: 0; border-top: 1px solid #f0f0ef; background: none; font: inherit; font-size: 12px; font-weight: 600; color: #3d3d39; cursor: pointer; }
.ai-tools button:not(:disabled):hover, .ai-main:hover { background: #f5f5f4; }
.ai-tools button:focus-visible, .ai-main:focus-visible { outline: 2px solid #C8964A; outline-offset: -2px; }
.ai-drop {
  position: relative; display: grid; place-items: center; min-height: 72px; padding: 12px;
  border: 1.5px dashed #c9c8c6; border-radius: 12px; background: #fafaf9;
  font-size: 13px; text-align: center; color: #6e6e69; cursor: pointer;
}
.ai-drop input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.ai-drop:hover, .ai-drop.is-dragover { border-color: #C8964A; background: #fdf6ec; }
.ai-drop:focus-within { border-color: #C8964A; box-shadow: 0 0 0 3px rgba(200, 150, 74, .25); }
.ai-drop.is-busy, .ai-drop.is-busy input { cursor: progress; }
.ai-status { min-height: 18px; margin: 6px 0 0; font-size: 12px; color: #6e6e69; }
.ai-errors { margin: 4px 0 0; padding-left: 18px; font-size: 12px; color: #b42318; }
</style>
