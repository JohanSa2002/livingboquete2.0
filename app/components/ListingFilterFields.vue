<script setup lang="ts">
import { AMEN_LABELS, BOQUETE_ZONES } from '#shared/utils/constants'

// The controls of one group of filters. The same ones go in the popovers of the
// filter bar and, all together, in the phone dialog.
const props = defineProps<{ group: 'zones' | 'types' | 'price' | 'beds' | 'more' }>()
const { state, countWith, typeOptions, amenOptions, priceMode, priceSteps, hasRooms, setOperation, toggleType, toggleZone, toggleAmen, typeLabel } = inject(LISTING_FILTERS)!
const { lang } = useLocale()
const en = computed(() => lang.value === 'en')
const id = useId()

// Typed amounts wait for a pause, so the list doesn't jump at every digit.
let timer: ReturnType<typeof setTimeout> | undefined
let pending: Partial<Record<'minPrice' | 'maxPrice' | 'minSqm', number>> = {}
function flush() {
  clearTimeout(timer)
  Object.assign(state, pending)
  pending = {}
}
function typed(key: 'minPrice' | 'maxPrice' | 'minSqm', e: Event) {
  pending[key] = Number((e.target as HTMLInputElement).value.replace(/\D/g, '')) || 0
  clearTimeout(timer)
  timer = setTimeout(flush, 350)
}
onBeforeUnmount(flush)
const shown = (v: number) => (v ? v.toLocaleString('en-US') : '')
const swapped = computed(() => state.minPrice > 0 && state.maxPrice > 0 && state.minPrice > state.maxPrice)

const steps = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
function setBeds(key: 'minBeds' | 'maxBeds', v: number) {
  state[key] = v
  // The other end follows instead of leaving an impossible range.
  if (state.maxBeds && state.minBeds > state.maxBeds) state[key === 'minBeds' ? 'maxBeds' : 'minBeds'] = v
}
const rows = computed(() => (props.group === 'beds'
  ? [
      { key: 'minBeds' as const, label: en.value ? 'At least' : 'Mínimo', max: 5, plus: true },
      { key: 'maxBeds' as const, label: en.value ? 'At most' : 'Máximo', max: 5, plus: false },
    ]
  : [
      { key: 'minBaths' as const, label: en.value ? 'Bathrooms' : 'Baños', max: 4, plus: true },
      { key: 'minParking' as const, label: en.value ? 'Parking spaces' : 'Estacionamientos', max: 3, plus: true },
    ]))
const set = (key: 'minBeds' | 'maxBeds' | 'minBaths' | 'minParking', v: number) => (key === 'minBeds' || key === 'maxBeds' ? setBeds(key, v) : (state[key] = v))
</script>

<template>
  <div class="ff">
    <ul v-if="group === 'zones'" class="ff-list">
      <li v-for="z in BOQUETE_ZONES" :key="z.id">
        <label class="ff-check">
          <input type="checkbox" :checked="state.zones.includes(z.id)" @change="toggleZone(z.id)">
          <span>{{ z.name }}</span><small class="num">{{ countWith({ zones: [z.id] }) }}</small>
        </label>
      </li>
    </ul>

    <ul v-else-if="group === 'types'" class="ff-list">
      <li v-for="x in typeOptions" :key="x">
        <label class="ff-check">
          <input type="checkbox" :checked="state.types.includes(x)" @change="toggleType(x)">
          <span>{{ typeLabel(x) }}</span><small class="num">{{ countWith({ types: [x] }) }}</small>
        </label>
      </li>
    </ul>

    <template v-else-if="group === 'price'">
      <template v-if="!priceMode">
        <p class="ff-note">{{ en ? 'Rent is monthly and a sale is a total. Which one are you after?' : 'El alquiler es mensual y la venta es un total. ¿Cuál buscas?' }}</p>
        <div class="ff-pills">
          <button type="button" class="ff-pill" @click="setOperation('rent')">{{ en ? 'Rent' : 'Alquiler' }}</button>
          <button type="button" class="ff-pill" @click="setOperation('sale')">{{ en ? 'Sale' : 'Venta' }}</button>
        </div>
      </template>
      <template v-else>
        <p class="ff-note">{{ priceMode === 'rent' ? (en ? 'Dollars per month' : 'Dólares al mes') : (en ? 'Total price in dollars' : 'Precio total en dólares') }}</p>
        <div class="ff-range">
          <label :for="`${id}-min`">{{ en ? 'Minimum' : 'Mínimo' }}
            <span class="ff-money"><input :id="`${id}-min`" type="text" inputmode="numeric" autocomplete="off" :value="shown(state.minPrice)" placeholder="0" @input="typed('minPrice', $event)"></span>
          </label>
          <label :for="`${id}-max`">{{ en ? 'Maximum' : 'Máximo' }}
            <span class="ff-money"><input :id="`${id}-max`" type="text" inputmode="numeric" autocomplete="off" :value="shown(state.maxPrice)" :placeholder="en ? 'No limit' : 'Sin límite'" @input="typed('maxPrice', $event)"></span>
          </label>
        </div>
        <p v-if="swapped" class="ff-error" role="alert">{{ en ? 'The minimum is above the maximum.' : 'El mínimo es mayor que el máximo.' }}</p>
        <div class="ff-pills" role="group" :aria-label="en ? 'Maximum price' : 'Precio máximo'">
          <button v-for="p in priceSteps" :key="p" type="button" class="ff-pill" :aria-pressed="state.maxPrice === p" @click="state.maxPrice = state.maxPrice === p ? 0 : p">
            {{ en ? 'Up to' : 'Hasta' }} ${{ p.toLocaleString('en-US') }}
          </button>
        </div>
      </template>
    </template>

    <template v-else>
      <template v-if="hasRooms">
        <fieldset v-for="r in rows" :key="r.key">
          <legend>{{ r.label }}</legend>
          <div class="ff-seg">
            <label><input type="radio" :name="`${id}-${r.key}`" :checked="!state[r.key]" @change="set(r.key, 0)"><span>{{ en ? 'Any' : 'Todos' }}</span></label>
            <label v-for="v in steps(r.max)" :key="v"><input type="radio" :name="`${id}-${r.key}`" :checked="state[r.key] === v" @change="set(r.key, v)"><span class="num">{{ v }}{{ r.plus ? '+' : '' }}</span></label>
          </div>
        </fieldset>
      </template>
      <p v-else class="ff-note">{{ en ? 'Land has no bedrooms.' : 'Los terrenos no tienen recámaras.' }}</p>

      <template v-if="group === 'more'">
        <label class="ff-field" :for="`${id}-sqm`">{{ en ? 'Minimum area (built, or plot for land)' : 'Superficie mínima (construida, o del lote en terrenos)' }}
          <span class="ff-sqm"><input :id="`${id}-sqm`" type="text" inputmode="numeric" autocomplete="off" :value="shown(state.minSqm)" placeholder="0" @input="typed('minSqm', $event)"></span>
        </label>
        <ul class="ff-list">
          <li><label class="ff-check"><input v-model="state.verified" type="checkbox"><span>{{ en ? 'Verified in person' : 'Verificadas en persona' }}</span><small class="num">{{ countWith({ verified: true }) }}</small></label></li>
          <li v-if="state.operation !== 'rent'"><label class="ff-check"><input v-model="state.titled" type="checkbox"><span>{{ en ? 'With registered title' : 'Con título de propiedad' }}</span><small class="num">{{ countWith({ titled: true }) }}</small></label></li>
        </ul>
        <fieldset v-if="amenOptions.length">
          <legend>{{ en ? 'Features' : 'Características' }}</legend>
          <div class="ff-pills">
            <button v-for="a in amenOptions" :key="a" type="button" class="ff-pill" :aria-pressed="state.amen.includes(a)" @click="toggleAmen(a)">{{ AMEN_LABELS[a]![lang] }}</button>
          </div>
        </fieldset>
      </template>
    </template>
  </div>
</template>

<style scoped>
.ff { display: grid; gap: 14px; min-width: 0; color: var(--color-ink); }
.ff-list { display: grid; margin: 0; padding: 0; list-style: none; }
.ff-check { display: flex; align-items: center; gap: 12px; min-height: 44px; font-size: 15px; font-weight: 500; cursor: pointer; }
.ff-check input { flex: none; width: 20px; height: 20px; margin: 0; accent-color: var(--color-forest); cursor: pointer; }
.ff-check span { flex: 1; }
.ff-check small { font-size: 13px; color: var(--color-ink-soft); }
.ff-note { margin: 0; font-size: 14px; line-height: 1.45; color: var(--color-ink-soft); }
.ff-error { margin: 0; font-size: 13.5px; font-weight: 600; color: #8C2A1E; }
.ff-range { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.ff-range label, .ff-field { display: grid; gap: 6px; font-size: 13.5px; font-weight: 600; }
.ff-money, .ff-sqm { position: relative; display: block; }
.ff-money::before, .ff-sqm::after { position: absolute; top: 0; line-height: 46px; font-size: 15px; font-weight: 500; color: var(--color-ink-soft); }
.ff-money::before { content: '$'; left: 13px; }
.ff-sqm::after { content: 'm²'; right: 14px; }
.ff input[type='text'] {
  width: 100%; height: 46px; padding: 0 12px 0 26px; border: 1px solid var(--color-border); border-radius: 14px;
  background: var(--color-white); color: var(--color-ink); font-size: 16px; font-variant-numeric: tabular-nums;
}
.ff .ff-sqm input { padding: 0 42px 0 14px; }
.ff input[type='text']::placeholder { color: var(--color-muted); }
.ff input[type='text']:focus-visible { border-color: var(--color-forest); border-radius: 14px; }
.ff-pills { display: flex; flex-wrap: wrap; gap: 8px; }
.ff-pill {
  min-height: 40px; padding: 0 14px; border: 1px solid var(--color-border); border-radius: 999px;
  background: var(--color-white); color: var(--color-ink); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
  transition: background-color .15s ease, color .15s ease, transform .15s var(--ease-out);
}
.ff-pill:active { transform: scale(.97); }
.ff-pill[aria-pressed='true'] { background: var(--color-forest); border-color: var(--color-forest); color: var(--color-white); }
.ff-pill:focus-visible { border-radius: 999px; }
fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
legend { margin-bottom: 8px; padding: 0; font-size: 14px; font-weight: 600; }
.ff-seg { display: flex; padding: 4px; border-radius: 14px; background: var(--color-sand); }
.ff-seg label { position: relative; flex: 1; }
.ff-seg input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.ff-seg span { display: grid; place-items: center; min-height: 40px; border-radius: 11px; font-size: 14px; font-weight: 600; transition: background-color .15s ease; }
.ff-seg input:checked + span { background: var(--color-white); color: var(--color-forest); box-shadow: 0 1px 4px rgba(41, 40, 32, .14); }
.ff-seg input:focus-visible + span { box-shadow: var(--shadow-focus); }
@media (pointer: coarse) { .ff-pill { min-height: 44px; } .ff-seg span { min-height: 44px; } }
@media (prefers-reduced-motion: reduce) { .ff-pill, .ff-seg span { transition: none; } }
</style>
