<script setup lang="ts">
import { AMEN_LABELS } from '#shared/utils/constants'
import { getTour } from '#shared/tours'
import { getProject } from '#shared/projects'
import type { LandListing, Listing, ListingSummary, Rental, RentListing, SaleListing } from '#shared/types/content'
import type { IconName } from '~/components/Icon.vue'

const route = useRoute()
const { lang, localePath, t } = useLocale()

const id = computed(() => String(route.params.id))
const project = computed(() => getProject(id.value))
const tour = computed(() => getTour(id.value))

// One URL for every listing. Rentals keep the layout they were built for, fed
// an adapted shape (`contact` → `host`); homes for sale and land render
// <ListingDetail>, which is organised around buying rather than renting.
function asRental(l: Listing | ListingSummary | null | undefined): Rental | null {
  if (!l || l.kind !== 'rent') return null
  const r = l as RentListing
  return { ...r, host: { ...r.contact, email: r.contact?.email ?? '' } } as unknown as Rental
}

const { data: listing } = await useContentItem('listings', id)
if (!listing.value) {
  await navigateTo(localePath('/propiedades'))
}
const stay = computed(() => asRental(listing.value))
const purchase = computed(() =>
  listing.value && listing.value.kind !== 'rent' ? listing.value as SaleListing | LandListing : null,
)

// Similar listings: same zone first, then overlapping amenities/type — best
// effort with the catalog we actually have, not a real recommendation engine.
const { data: otherListings } = await useContentList('listings', { exclude: id })
// Same kind, same zone first, newest catalogue order otherwise.
const purchaseSimilar = computed(() => {
  const cur = purchase.value
  if (!cur) return []
  return (otherListings.value ?? [])
    .filter(o => o.kind === cur.kind)
    .sort((a, b) => Number(b.zone === cur.zone) - Number(a.zone === cur.zone))
    .slice(0, 3)
})

const SIMILAR = computed(() => {
  const s = stay.value
  if (!s) return []
  const rentals = (otherListings.value ?? []).filter(o => o.kind === 'rent')
  const score = (other: typeof rentals[number]) => {
    let n = 0
    if (other.loc?.es === s.loc?.es) n += 3
    if (other.type === s.type) n += 1
    n += (other.amen ?? []).filter(a => s.amen.includes(a)).length
    return n
  }
  return rentals.sort((a, b) => score(b) - score(a)).slice(0, 4)
})

// Same stroke-icon set used on the explorer's cards.
const AMEN_ICON: Record<string, IconName> = {
  wifi: 'wifi', kitchen: 'kitchen', view: 'mountain', parking: 'car',
  fireplace: 'flame', pool: 'waves', pets: 'paw', furnished: 'sofa',
}

// "Campo vacío = sección oculta": the breakdown only renders when the admin
// actually filled these in — never a fabricated $0.
const hasCostBreakdown = computed(() => (stay.value?.deposit ?? 0) > 0 || (stay.value?.utilitiesMin ?? 0) > 0)
const firstMonthTotal = computed(() => (stay.value?.price ?? 0) + (stay.value?.deposit ?? 0))

const verifiedDateFmt = computed(() => {
  const d = stay.value?.verifiedDate
  if (!d) return null
  return {
    es: new Date(`${d}T00:00:00`).toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric' }),
    en: new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }),
  }
})

// Only render photos that belong to this listing. `images` is optional so
// existing listings that only have `img` continue to work, while future
// listings can supply additional real photos.
const galleryImages = computed(() => {
  const s = stay.value
  if (!s) return []
  return [s.img, ...((listing.value as RentListing).images ?? [])]
    .filter((image): image is string => typeof image === 'string' && image.length > 0)
    .filter((image, index, images) => images.indexOf(image) === index)
})

const whatsappUrl = computed(() => {
  const s = stay.value
  if (!s) return '#'
  const phone = s.host.phone.replace(/\D/g, '')
  const message = `Hola, vi tu anuncio de ${s.name.es} en MIKA Homes y quiero obtener más información sobre la propiedad.`
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
})

// Availability text: no move-in date means available right now.
const availabilityInfo = computed(() => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const from = stay.value?.availableFrom ? new Date(stay.value.availableFrom) : null
  const isNow = !from || from <= today
  if (isNow) return { isNow, text: { es: 'Disponible ahora', en: 'Available now' } }

  const diffDays = Math.ceil((from.getTime() - today.getTime()) / 86400000)
  if (diffDays < 30) {
    return {
      isNow,
      text: {
        es: `Disponible en ${diffDays} día${diffDays === 1 ? '' : 's'}`,
        en: `Available in ${diffDays} day${diffDays === 1 ? '' : 's'}`,
      },
    }
  }
  const diffMonths = Math.round(diffDays / 30)
  return {
    isNow,
    text: {
      es: `Disponible en ${diffMonths} mes${diffMonths === 1 ? '' : 'es'}`,
      en: `Available in ${diffMonths} month${diffMonths === 1 ? '' : 's'}`,
    },
  }
})

usePageSeo(() => ({
  title: `${listing.value?.name.es ?? ''} · MIKA Homes`,
  titleEn: `${listing.value?.name.en ?? ''} · MIKA Homes`,
  description: listing.value?.short?.es || listing.value?.desc?.es,
  descriptionEn: listing.value?.short?.en || listing.value?.desc?.en,
  image: hasPhoto(listing.value?.img) ? listing.value?.img : undefined,
}))

useHead(() => {
  const s = stay.value
  if (!s) return {}
  return {
    script: [{
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Accommodation',
        'name': s.name.es,
        'description': s.desc.es,
        'image': galleryImages.value,
        'address': {
          '@type': 'PostalAddress',
          'addressLocality': s.loc.es,
          'addressRegion': 'Chiriquí',
          'addressCountry': 'PA',
        },
        ...(s.approxLocation ? {} : { geo: { '@type': 'GeoCoordinates', 'latitude': s.lat, 'longitude': s.lng } }),
        'numberOfRooms': s.beds,
        'numberOfBathroomsTotal': s.baths,
        'occupancy': { '@type': 'QuantitativeValue', 'maxValue': s.guests },
        'aggregateRating': s.reviews > 0
          ? { '@type': 'AggregateRating', 'ratingValue': s.rating, 'reviewCount': s.reviews }
          : undefined,
        'offers': { '@type': 'Offer', 'price': s.price, 'priceCurrency': 'USD', 'availability': 'https://schema.org/InStock' },
      }),
    }],
  }
})

const usd = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`
const en = computed(() => lang.value === 'en')
const figures = computed(() => {
  const s = stay.value
  if (!s) return []
  return [
    { label: en.value ? 'Monthly rent' : 'Renta mensual', value: usd(s.price) },
    { label: en.value ? 'Bedrooms' : 'Recámaras', value: String(s.beds) },
    { label: en.value ? 'Bathrooms' : 'Baños', value: String(s.baths) },
    ...(s.sqmBuilt > 0 ? [{ label: en.value ? 'Built' : 'Construcción', value: `${s.sqmBuilt} m²` }] : []),
    { label: en.value ? 'Minimum stay' : 'Estadía mínima', value: en.value ? `${s.minMonths} ${s.minMonths === 1 ? 'month' : 'months'}` : `${s.minMonths} ${s.minMonths === 1 ? 'mes' : 'meses'}` },
  ]
})
const card = ref<HTMLElement | null>(null)

// --- Request modal ---------------------------------------------------------
const requestModal = ref<{ openModal: () => void } | null>(null)

// --- Fixed background ------------------------------------------------------
// Keeps the house background pinned to the viewport while scrolling, fading it
// out before the footer so it never overlaps it.
const FADE_ZONE_PX = 220
const bgWrap = ref<HTMLElement | null>(null)
const bgCanvas = ref<HTMLElement | null>(null)

function updateRentalBgVisibility() {
  if (!bgWrap.value || !bgCanvas.value) return
  const distanceToFooter = bgWrap.value.getBoundingClientRect().bottom - window.innerHeight
  bgCanvas.value.style.opacity = String(Math.max(0, Math.min(1, distanceToFooter / FADE_ZONE_PX)))
}

onMounted(() => {
  window.addEventListener('scroll', updateRentalBgVisibility, { passive: true })
  window.addEventListener('resize', updateRentalBgVisibility)
  updateRentalBgVisibility()
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateRentalBgVisibility)
  window.removeEventListener('resize', updateRentalBgVisibility)
})
</script>

<template>
  <ListingDetail v-if="purchase" :listing="purchase" :similar="purchaseSimilar" />
  <!-- data-no-reveal: the scroll-reveal plugin hid this page's text after
       hydration and re-showed it, pushing LCP back by seconds. -->
  <div v-else-if="stay" ref="bgWrap" class="rental-bg" data-no-reveal>
    <div ref="bgCanvas" class="rental-bg-canvas" aria-hidden="true" />

    <div class="rental-bg-content">
      <!-- GALLERY HERO -->
      <section class="pad-sec" style="max-width:1100px;margin:0 auto;padding:54px 26px 0">
        <BackButton :to="`${localePath('/propiedades')}?tipo=alquiler`" />
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
          <h1 style="font-family:var(--font-display);font-weight:800;font-size:clamp(32px,4.6vw,52px);line-height:1.02;letter-spacing:-.02em;margin:0;color:var(--color-ink)">
            {{ t(stay.name) }}
          </h1>
          <span
            v-if="stay.verified"
            class="verified-badge"
            tabindex="0"
            style="position:relative;display:inline-flex;align-items:center;gap:5px;background:var(--color-moss);color:var(--color-gold-light);font-size:13px;font-weight:700;padding:6px 12px;border-radius:999px;flex:none;cursor:default"
          >
            <Icon name="check" :size="13" />
            {{ lang === 'en' ? 'Verified' : 'Verificada' }}
            <!-- Without a verification date loaded, the tooltip says "verified"
                 plainly instead of inventing one. -->
            <span class="verified-tooltip" role="tooltip">
              <template v-if="verifiedDateFmt">
                {{ lang === 'en'
                  ? `MIKA Homes team visited and confirmed this property on ${verifiedDateFmt.en}.`
                  : `Equipo MIKA Homes visitó y confirmó esta propiedad el ${verifiedDateFmt.es}.` }}
              </template>
              <template v-else>
                {{ lang === 'en'
                  ? 'MIKA Homes team visited and confirmed this property in person.'
                  : 'Equipo MIKA Homes visitó y confirmó esta propiedad en persona.' }}
              </template>
            </span>
          </span>
        </div>
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px 16px;margin-bottom:14px;font-size:15px;color:var(--color-ink-soft)">
          <!-- No reviews yet: say nothing rather than a misleading "★ 0.0". -->
          <template v-if="stay.reviews > 0">
            <span style="display:flex;align-items:center;gap:5px;font-weight:700;color:var(--color-ink)"><span style="color:var(--color-gold)">★</span>{{ stay.rating.toFixed(1) }}</span>
            <span>·</span>
            <span>{{ stay.reviews }} {{ lang === 'en' ? 'reviews' : 'reseñas' }}</span>
            <span>·</span>
          </template>
          <span>{{ t(stay.loc) }}</span>
        </div>
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:10px 18px;margin-bottom:24px;font-size:15px;color:var(--color-ink-soft)">
          <span style="display:flex;align-items:center;gap:6px"><Icon name="users" :size="16" />{{ stay.guests }} {{ lang === 'en' ? (stay.guests === 1 ? 'guest' : 'guests') : (stay.guests === 1 ? 'huésped' : 'huéspedes') }}</span>
          <span v-if="stay.parking > 0" style="display:flex;align-items:center;gap:6px"><Icon name="car" :size="16" />{{ stay.parking }} {{ lang === 'en' ? 'parking' : (stay.parking === 1 ? 'parqueo' : 'parqueos') }}</span>
          <!-- Measured on the verification visit — shown only when the host/team recorded it. -->
          <span v-if="stay.wifiMbps" style="display:flex;align-items:center;gap:6px;color:var(--color-forest);font-weight:700"><Icon name="wifi" :size="16" />{{ stay.wifiMbps }} Mbps {{ lang === 'en' ? 'measured' : 'medidos' }}</span>
          <span v-if="stay.workspace" style="display:flex;align-items:center;gap:6px;color:var(--color-forest);font-weight:700"><Icon name="laptop" :size="16" />{{ lang === 'en' ? 'Real workspace' : 'Espacio de trabajo real' }}</span>
        </div>

        <ListingGallery :images="galleryImages" :name="t(stay.name)" :seed="stay.id" color="#2F5233" :video="stay.video" />
        <ListingFigures :items="figures" style="margin-bottom:40px" />
      </section>

      <!-- 360° TOUR -->
      <section v-if="project || tour" class="pad-sec" style="max-width:1100px;margin:0 auto;padding:0 26px 40px" aria-labelledby="tour-title">
        <h2 id="tour-title" style="font-family:var(--font-display);font-weight:800;font-size:26px;margin:0 0 14px;color:var(--color-ink)">
          {{ project?.type === 'multi' ? (lang === 'en' ? 'Choose your home' : 'Elige tu casa') : (lang === 'en' ? 'Virtual 360° tour' : 'Tour virtual 360°') }}
        </h2>
        <ProjectViewer v-if="project" :project="project" />
        <PanoramaTour v-else-if="tour" :tour="tour" :title="t(stay.name)" />
      </section>

      <!-- CONTENT -->
      <section class="pad-sec" style="max-width:1100px;margin:0 auto;padding:0 26px 40px">
        <div class="split-2" style="display:grid;grid-template-columns:1.5fr 1fr;gap:48px;align-items:start">
          <!-- Left: description + amenities + reviews -->
          <div style="background:var(--color-cream);border:1px solid rgba(37,29,20,.09);border-radius:20px;padding:32px;box-shadow:0 12px 30px -22px rgba(37,29,20,.35)">
            <p style="font-size:17px;line-height:1.72;color:var(--color-ink-mid);margin:0 0 30px">{{ t(stay.desc) }}</p>

            <!-- Amenities -->
            <div style="border-top:1px solid rgba(37,29,20,.12);padding-top:24px;margin-bottom:30px">
              <h2 style="font-family:var(--font-display);font-weight:700;font-size:21px;margin:0 0 16px;color:var(--color-ink)">
                {{ lang === 'en' ? 'What\'s included' : 'Lo que incluye' }}
              </h2>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
                <div v-for="key in stay.amen" :key="key" style="display:flex;align-items:center;gap:10px;font-size:15px;color:var(--color-ink-mid)">
                  <span style="display:flex;align-items:center;justify-content:center;color:var(--color-moss)">
                    <Icon :name="AMEN_ICON[key] ?? 'sofa'" :size="19" />
                  </span>
                  <span>{{ lang === 'en' ? AMEN_LABELS[key]?.en : AMEN_LABELS[key]?.es }}</span>
                </div>
              </div>
            </div>

            <!-- House rules: only what we actually have real data for — no
                 fabricated smoking/visitor policy the property hasn't set. -->
            <div style="border-top:1px solid rgba(37,29,20,.12);padding-top:24px;margin-bottom:30px">
              <h2 style="font-family:var(--font-display);font-weight:700;font-size:21px;margin:0 0 16px;color:var(--color-ink)">
                {{ lang === 'en' ? 'House rules' : 'Reglas de la casa' }}
              </h2>
              <div style="display:flex;flex-direction:column;gap:10px;font-size:15px;color:var(--color-ink-mid)">
                <div style="display:flex;align-items:center;gap:10px">
                  <Icon name="paw" :size="17" />
                  <span v-if="stay.amen.includes('pets')">{{ lang === 'en' ? 'Pets allowed' : 'Acepta mascotas' }}</span>
                  <span v-else>{{ lang === 'en' ? 'No pets' : 'No acepta mascotas' }}</span>
                </div>
                <div style="display:flex;align-items:center;gap:10px">
                  <Icon name="bed" :size="17" />
                  <span>
                    {{ lang === 'en'
                      ? `Minimum stay: ${stay.minMonths} ${stay.minMonths === 1 ? 'month' : 'months'}`
                      : `Estadía mínima: ${stay.minMonths} ${stay.minMonths === 1 ? 'mes' : 'meses'}` }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Host -->
            <div style="border-top:1px solid rgba(37,29,20,.12);padding-top:24px;margin-bottom:30px;display:flex;align-items:center;gap:16px">
              <div style="width:54px;height:54px;border-radius:50%;background:var(--color-moss);color:var(--color-gold-light);display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:800;font-size:22px;flex:none">{{ stay.host.name[0] }}</div>
              <div>
                <div style="display:flex;align-items:center;gap:8px">
                  <span style="font-family:var(--font-display);font-weight:700;font-size:18px;color:var(--color-ink)">{{ stay.host.name }}</span>
                  <span v-if="stay.verified" style="display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700;color:#2F7A3D" title="Identidad y propiedad verificadas">
                    <Icon name="check" :size="13" />
                    {{ lang === 'en' ? 'Verified host' : 'Anfitrión verificado' }}
                  </span>
                </div>
                <div style="font-size:14px;color:var(--color-ink-faint)">{{ t(stay.host.line) }}</div>
              </div>
            </div>

            <!-- Map -->
            <div style="border-top:1px solid rgba(37,29,20,.12);padding-top:24px;margin-bottom:30px">
              <h2 style="font-family:var(--font-display);font-weight:700;font-size:21px;margin:0 0 16px;color:var(--color-ink)">
                {{ lang === 'en' ? 'Location' : 'Ubicación' }}
              </h2>
              <ClientOnly>
                <PropertyMap :lat="stay.lat" :lng="stay.lng" :name="stay.name.es" :approx="stay.approxLocation" />
              </ClientOnly>
              <p v-if="stay.approxLocation" style="margin:10px 0 0;font-size:13.5px;color:var(--color-ink-soft)">
                {{ lang === 'en'
                  ? 'Approximate location (~300 m). The exact address is shared when the visit is confirmed.'
                  : 'Ubicación aproximada (~300 m). La dirección exacta se comparte al confirmar la visita.' }}
              </p>
            </div>

            <!-- Reviews -->
            <div v-if="(stay.reviewsList ?? []).length" style="border-top:1px solid rgba(37,29,20,.12);padding-top:24px">
              <h2 style="font-family:var(--font-display);font-weight:700;font-size:21px;margin:0 0 18px;color:var(--color-ink)">
                {{ lang === 'en' ? 'Reviews' : 'Reseñas' }}
              </h2>
              <div style="display:flex;flex-direction:column;gap:18px">
                <div v-for="(rv, i) in (stay.reviewsList ?? [])" :key="i" style="background:#fff;border:1px solid rgba(37,29,20,.09);border-radius:16px;padding:20px">
                  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
                    <div style="display:flex;align-items:center;gap:10px">
                      <div style="width:38px;height:38px;border-radius:50%;background:var(--color-sand-deep);color:var(--color-terracotta);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px">{{ rv.name[0] }}</div>
                      <div>
                        <div style="font-weight:700;font-size:15px;color:var(--color-ink)">{{ rv.name }}</div>
                        <div style="font-size:12.5px;color:var(--color-ink-faint)">{{ t(rv.date) }}</div>
                      </div>
                    </div>
                    <span style="font-weight:700;color:var(--color-gold)">★ {{ rv.rating.toFixed(1) }}</span>
                  </div>
                  <p style="font-size:15px;line-height:1.6;color:var(--color-ink-mid);margin:0">{{ t(rv.text) }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Right: booking card -->
          <div ref="card" class="booking-col" style="position:sticky;top:92px">
            <div style="background:#fff;border:1px solid rgba(37,29,20,.1);border-radius:20px;padding:28px;box-shadow:0 12px 30px -22px rgba(37,29,20,.5)">
              <div style="display:flex;align-items:baseline;gap:6px;margin-bottom:10px">
                <span class="num" style="font-family:var(--font-display);font-weight:800;font-size:28px;color:var(--color-ink)">{{ usd(stay.price) }}</span>
                <span style="font-size:15px;color:var(--color-ink-faint)">/ {{ lang === 'en' ? 'month' : 'mes' }}</span>
              </div>

              <div :style="`display:flex;align-items:center;gap:7px;margin-bottom:8px;font-size:14px;font-weight:700;color:${availabilityInfo.isNow ? '#2F7A3D' : '#B9822E'}`">
                <span style="width:8px;height:8px;border-radius:50%;background:currentColor;flex:none" />
                {{ t(availabilityInfo.text) }}
              </div>

              <div style="margin:18px 0 6px">
                <button type="button" class="btn btn-primary" style="width:100%;margin-bottom:10px" @click="requestModal?.openModal()">
                  {{ lang === 'en' ? 'Request information' : 'Solicitar información' }}
                </button>
                <a
                  :href="whatsappUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="whatsapp-contact"
                  :aria-label="`Escribir por WhatsApp a ${stay.host.name} sobre ${stay.name.es}`"
                >
                  <Icon name="chat" :size="18" />
                  {{ lang === 'en' ? 'Ask on WhatsApp' : 'Consultar por WhatsApp' }}
                </a>
                <p style="text-align:center;font-size:13px;color:var(--color-ink-faint);margin:0 0 14px">
                  {{ lang === 'en' ? 'Nothing charged now. No commission.' : 'No se cobra nada ahora. Sin comisión.' }}
                </p>
              </div>

              <NuxtLink :to="localePath('/como-funciona')" style="display:inline-block;margin-bottom:20px;font-size:13px;font-weight:600;color:var(--color-ink-faint);text-decoration:underline;text-underline-offset:2px">
                {{ lang === 'en' ? 'How do the contract and deposit work?' : '¿Cómo funciona el contrato y el depósito?' }}
              </NuxtLink>

              <div v-if="hasCostBreakdown" style="border-top:1px solid rgba(37,29,20,.12);padding-top:18px;margin-bottom:6px">
                <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--color-ink-faint);margin-bottom:12px">
                  {{ lang === 'en' ? 'Move-in costs' : 'Costos al mudarte' }}
                </div>
                <div style="display:flex;flex-direction:column;gap:9px;font-size:14px;color:var(--color-ink-soft)">
                  <div style="display:flex;justify-content:space-between">
                    <span>{{ lang === 'en' ? 'Monthly rent' : 'Renta mensual' }}</span>
                    <span style="font-weight:700;color:var(--color-ink)">{{ usd(stay.price) }}</span>
                  </div>
                  <div v-if="(stay.deposit ?? 0) > 0" style="display:flex;justify-content:space-between">
                    <span>{{ lang === 'en' ? 'Deposit (refundable)' : 'Depósito (reembolsable)' }}</span>
                    <span style="font-weight:700;color:var(--color-ink)">{{ usd(stay.deposit ?? 0) }}</span>
                  </div>
                  <div v-if="(stay.utilitiesMin ?? 0) > 0" style="display:flex;justify-content:space-between">
                    <span>{{ lang === 'en' ? 'Estimated utilities' : 'Servicios estimados' }}</span>
                    <span style="font-weight:700;color:var(--color-ink)">
                      ${{ stay.utilitiesMin }}{{ (stay.utilitiesMax ?? 0) > (stay.utilitiesMin ?? 0) ? `–$${stay.utilitiesMax}` : '' }}
                    </span>
                  </div>
                </div>
                <div v-if="(stay.deposit ?? 0) > 0" style="display:flex;justify-content:space-between;border-top:1px dashed rgba(37,29,20,.18);margin-top:12px;padding-top:12px;font-size:14.5px">
                  <span style="font-weight:700;color:var(--color-ink)">{{ lang === 'en' ? 'First payment' : 'Primer pago' }}</span>
                  <span style="font-weight:800;color:var(--color-ink)">{{ usd(firstMonthTotal) }}</span>
                </div>
                <p v-if="(stay.utilitiesMin ?? 0) > 0" style="font-size:12px;color:var(--color-ink-faint);margin:10px 0 0;line-height:1.5">
                  {{ lang === 'en'
                    ? 'Water and electricity estimate — may vary with usage.'
                    : 'Estimado de agua y luz — puede variar según consumo.' }}
                </p>
              </div>

              <div style="border-top:1px solid rgba(37,29,20,.12);padding-top:18px;display:flex;flex-direction:column;gap:12px;margin-bottom:20px">
                <div v-if="stay.verified" style="display:flex;align-items:center;justify-content:space-between;font-size:14px;color:var(--color-ink-soft)">
                  <span style="display:flex;align-items:center;gap:7px"><Icon name="check" :size="15" />{{ lang === 'en' ? 'Verified property' : 'Propiedad verificada' }}</span>
                </div>
                <div v-if="stay.minMonths > 1" style="display:flex;align-items:center;justify-content:space-between;font-size:14px;color:var(--color-ink-soft)">
                  <span>{{ lang === 'en' ? 'Minimum stay' : 'Estadía mínima' }}</span>
                  <span style="font-weight:700;color:var(--color-ink)">{{ stay.minMonths }} {{ lang === 'en' ? 'months' : 'meses' }}</span>
                </div>
                <div v-if="stay.sqmBuilt > 0" style="display:flex;align-items:center;justify-content:space-between;font-size:14px;color:var(--color-ink-soft)">
                  <span style="display:flex;align-items:center;gap:7px"><Icon name="ruler" :size="15" />{{ lang === 'en' ? 'Built area' : 'Construcción' }}</span>
                  <span style="font-weight:700;color:var(--color-ink)">{{ stay.sqmBuilt }} m²</span>
                </div>
                <div v-if="stay.sqmLot > 0" style="display:flex;align-items:center;justify-content:space-between;font-size:14px;color:var(--color-ink-soft)">
                  <span>{{ lang === 'en' ? 'Lot size' : 'Terreno' }}</span>
                  <span style="font-weight:700;color:var(--color-ink)">{{ stay.sqmLot }} m²</span>
                </div>
              </div>

              <div style="border-top:1px solid rgba(37,29,20,.12);padding-top:18px">
                <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--color-ink-faint);margin-bottom:10px">
                  {{ lang === 'en' ? 'Contact' : 'Contacto' }}
                </div>
                <div style="font-weight:700;font-size:15px;color:var(--color-ink);margin-bottom:10px">{{ stay.host.name }}</div>
                <div style="display:flex;flex-direction:column;gap:8px">
                  <a :href="`tel:${stay.host.phone.replace(/[^+\d]/g, '')}`" style="display:flex;align-items:center;gap:9px;padding:8px 0;color:var(--color-ink-mid);text-decoration:none;font-size:14.5px;font-weight:600">
                    <Icon name="phone" :size="16" />{{ stay.host.phone }}
                  </a>
                  <a v-if="stay.host.email" :href="`mailto:${stay.host.email}`" style="display:flex;align-items:center;gap:9px;padding:8px 0;color:var(--color-ink-mid);text-decoration:none;font-size:14.5px;font-weight:600">
                    <Icon name="mail" :size="16" />{{ stay.host.email }}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <RequestModal ref="requestModal" :stay="stay" />
      <ListingActionBar
        :price="`${usd(stay.price)}${en ? '/mo' : '/mes'}`"
        :note="t(availabilityInfo.text)"
        :cta="en ? 'Request info' : 'Solicitar info'"
        :wa-href="whatsappUrl"
        :target="card"
        @cta="requestModal?.openModal()"
      />

      <!-- SIMILAR LISTINGS -->
      <section v-if="SIMILAR.length > 0" class="pad-sec" style="max-width:1100px;margin:0 auto;padding:0 26px 64px">
        <h2 style="font-family:var(--font-display);font-weight:800;font-size:26px;margin:0 0 20px;color:var(--color-ink)">
          {{ lang === 'en' ? 'Similar properties' : 'Propiedades similares' }}
        </h2>
        <div class="similar-grid">
          <ListingCard v-for="p in SIMILAR" :key="p.id" :listing="p" />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.rental-bg { position: relative; }
.rental-bg-canvas {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  /* Flat wash, not a gradient: this layer is position:fixed, so it's anchored
     to the viewport rather than the scrolling title block — a gradient would
     drift in and out of strength as the page scrolls. */
  background-image:
    linear-gradient(rgba(245,240,232,.68), rgba(245,240,232,.68)),
    url('/fondoalquiler.webp');
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.rental-bg-content { position: relative; z-index: 1; }

.whatsapp-contact {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  width: 100%;
  box-sizing: border-box;
  margin: 0 0 10px;
  min-height: 46px;
  padding: 0 16px;
  border-radius: 999px;
  background: #25D366;
  color: #12341f;
  font-size: 14px;
  font-weight: 800;
  line-height: 1.2;
  text-decoration: none;
  transition: transform .18s ease, background-color .18s ease, box-shadow .18s ease;
}
.whatsapp-contact:hover {
  background: #20c65c;
  box-shadow: 0 8px 16px -10px rgba(20, 120, 55, .8);
  transform: translateY(-1px);
}
.whatsapp-contact:focus-visible {
  outline: 3px solid rgba(37, 211, 102, .42);
  outline-offset: 3px;
}

.verified-tooltip {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  z-index: 20;
  width: 240px;
  background: var(--color-ink);
  color: var(--color-cream);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.5;
  padding: 10px 13px;
  border-radius: 10px;
  box-shadow: 0 12px 24px -10px rgba(0,0,0,.45);
  opacity: 0;
  transform: translateY(-4px);
  pointer-events: none;
  transition: opacity .15s ease, transform .15s ease;
}
.verified-badge:hover .verified-tooltip,
.verified-badge:focus-visible .verified-tooltip,
.verified-badge:focus-within .verified-tooltip {
  opacity: 1;
  transform: translateY(0);
}
@media (prefers-reduced-motion: reduce) {
  .verified-tooltip { transition: none; }
}

.similar-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(380px, 100%), 1fr)); gap: 12px; }

@media (max-width: 960px) {
  .split-2 { grid-template-columns: minmax(0, 1fr) !important; }
  .booking-col { position: static !important; top: auto !important; }
}
</style>
